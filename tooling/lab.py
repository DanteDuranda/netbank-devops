"""A projekt egyetlen belépési pontja helyben és CI-ban. Az eszközkonténerben fut: sh dev <parancs>.

Ellenőrzések
  env                  .env fájl készítése véletlen jelszavakkal a Compose-környezethez
  check                lint, titokkeresés, manifestek, riasztási szabályok, IaC, workflow-k
  test                 backend-tesztek valódi PostgreSQL-lel és frontend-tesztek
  compose              Compose-környezet indítása, felhasználói folyamatok és árfolyam-kiesés próbája
  scan                 image-ek építése, sérülékenységi kapu, SBOM

Kubernetes-labor
  up                   klaszter, OpenTofu, Argo CD, első kiadás stagingre és productionre
  release [verzió]     a HEAD commit kiadása stagingre
  promote              a stagingen ellenőrzött image-ek előléptetése productionre
  rollback <környezet> az utolsó kiadás visszavonása (git revert)
  publish              a HEAD commit deploy/ könyvtárának közzététele a labor Git-szerverén
  status               állapot, futó image-ek, címek
  backup <környezet>   soron kívüli mentés
  restore <környezet>  visszaállítás a legfrissebb mentésből
  rotate               jelszócsere az infra/variables.tf secret_revision növelése után
  load <környezet>     mesterséges terhelés, majd a mért SLI-k
  drill <név|all>      próbák: isolation, crash, drift, badrelease, restore, rates
  k <...>              kubectl a labor klaszterén
  down                 a labor teljes törlése (klaszter, registry, Git-szerver, state)
"""

import base64
import http.client
import json
import os
import secrets
import shutil
import subprocess
import sys
import tarfile
import tempfile
import threading
import time
import urllib.parse
import urllib.request
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from decimal import Decimal
from io import BytesIO
from pathlib import Path

import yaml

sys.path.insert(0, "/work/e2e")
from bank import DONOR, Bank, Customer

ROOT = Path("/work")
LOCAL = ROOT / ".local"
CLUSTER = "netbank"
NODE = f"{CLUSTER}-control-plane"
REGISTRY = "localhost:5006"
COMPONENTS = ("backend", "frontend")
REGISTRY_IMAGE = "registry:3@sha256:478f5cb50b0be69cec368703677c25cfc92f69b47dc35ad0d79f797f461f00d2"
STATE_REPO = Path("/srv/git/state.git")
STATE_URL = "git://netbank-git/state.git"
ENVIRONMENTS = {"staging": 30080, "production": 30081}
PROMETHEUS = f"http://{NODE}:30084"
DUMMY_IMAGES = ["--set", ",".join(f"image.{c}=x@sha256:{'0' * 64}" for c in COMPONENTS)]
E2E_IMAGE = "netbank-e2e:test"
TRANSFER_SLI = "netbank:transfer_good_ratio:rate1h"

evidence_file = None


# --- segédek ---------------------------------------------------------------------------------


class LabError(RuntimeError):
    pass


def log(message: str) -> None:
    line = f"[{datetime.now(UTC):%H:%M:%S}Z] {message}"
    print(line, flush=True)
    if evidence_file:
        evidence_file.write(line + "\n")
        evidence_file.flush()


def run(*command: str, check: bool = True, quiet: bool = False, **options) -> str:
    """Parancsot futtat. A kimenet a képernyőre és a bizonyítékfájlba is kerül."""
    merged = {"text": True, "stdout": subprocess.PIPE, "stderr": subprocess.STDOUT} | options
    with subprocess.Popen([str(c) for c in command], **merged) as process:
        lines = []
        for line in process.stdout:
            lines.append(line)
            if not quiet:
                print(line, end="", flush=True)
                if evidence_file:
                    evidence_file.write(line)
    output = "".join(lines)
    if check and process.returncode:
        if quiet:
            print(output[-4000:])
        raise LabError(f"sikertelen ({process.returncode}): {' '.join(map(str, command))[:300]}")
    return output.strip()


def out(*command: str, **options) -> str:
    return run(*command, quiet=True, stderr=subprocess.DEVNULL, **options)


def kubectl(*arguments: str, **options) -> str:
    return run("kubectl", *arguments, **options)


def get(kind: str, name: str = "", namespace: str = "", *extra: str) -> dict:
    command = ["kubectl", "get", kind, *([name] if name else []), "-o", "json", *extra]
    return json.loads(out(*command, *(["-n", namespace] if namespace else [])))


def wait(what: str, condition, seconds: int = 300, step: float = 2):
    """Addig próbálkozik, amíg a feltétel igaz nem lesz; visszaadja az értékét."""
    deadline = time.monotonic() + seconds
    last = None
    while time.monotonic() < deadline:
        try:
            if result := condition():
                return result
        except (LabError, OSError, http.client.HTTPException, KeyError, ValueError) as error:
            last = error
        time.sleep(step)
    raise LabError(f"időtúllépés ({seconds} mp): {what}" + (f"; utolsó hiba: {last}" if last else ""))


def http_json(url: str, data: bytes | None = None, headers: dict | None = None, timeout: int = 10):
    request = urllib.request.Request(url, data=data, headers=headers or {})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)


def base_url(env: str) -> str:
    return f"http://{NODE}:{ENVIRONMENTS[env]}"


def namespace(env: str) -> str:
    return f"netbank-{env}"


def bank(env: str) -> Bank:
    """Kliens a környezethez; a jelszavakat a klaszter Secretjéből olvassa, és nem írja ki."""
    data = get("secret", "app", namespace(env))["data"]
    demo, admin = (base64.b64decode(data[key]).decode() for key in ("demo-password", "admin-password"))
    return Bank(base_url(env), demo, admin)


# --- ellenőrzések ----------------------------------------------------------------------------


def compose_test(*arguments: str) -> None:
    run("docker", "compose", "--progress", "quiet", "-f", "compose.test.yaml", *arguments, cwd=ROOT)


def build_e2e() -> None:
    run(
        "docker",
        "build",
        "--quiet",
        "--tag",
        E2E_IMAGE,
        "--file",
        "e2e/Dockerfile",
        ".",
        cwd=ROOT,
        quiet=True,
    )


def dotenv() -> None:
    target = ROOT / ".env"
    if target.exists():
        log(".env már létezik, nem írom felül")
        return
    lines = (ROOT / ".env.example").read_text(encoding="utf-8").splitlines()
    filled = [line + secrets.token_hex(24) if line.endswith("=") else line for line in lines[1:]]
    target.write_text("\n".join(filled) + "\n", encoding="utf-8")
    if owner := os.environ.get("HOST_OWNER"):
        run("chown", owner, target, check=False, quiet=True)
    target.chmod(0o600)
    log("elkészült a .env; indítás: docker compose up --build --wait, majd http://127.0.0.1:8000")


def check() -> None:
    log("Python: formázás és lint")
    build_e2e()
    run("docker", "run", "--rm", E2E_IMAGE, "ruff", "format", "--no-cache", "--check", ".")
    run("docker", "run", "--rm", E2E_IMAGE, "ruff", "check", "--no-cache", ".")

    log("Titokkeresés a teljes Git-történetben")
    run("gitleaks", "git", "--no-banner", "--redact", str(ROOT))

    log("Helm: renderelés, séma és biztonsági beállítások")
    with tempfile.TemporaryDirectory() as temp:
        charts = {
            env: ["deploy/chart", "-f", f"deploy/envs/{env}/values.yaml", *DUMMY_IMAGES]
            for env in ENVIRONMENTS
        }
        charts["monitoring"] = ["deploy/monitoring"]
        charts["argocd"] = ["deploy/argocd", "--set", "repoURL=git://example/state.git"]
        for name, arguments in charts.items():
            run("helm", "lint", "--quiet", *arguments, cwd=ROOT)
            target = Path(temp) / f"{name}.yaml"
            target.write_text(out("helm", "template", name, *arguments, cwd=ROOT) + "\n")
            # Az Argo CD saját típusaihoz nincs beépített séma.
            skip = ["-skip", "Application,AppProject"] if name == "argocd" else []
            run("kubeconform", "-strict", "-summary", "-kubernetes-version", "1.36.0", *skip, target)
        run(
            "trivy",
            "config",
            "--quiet",
            "--severity",
            "HIGH,CRITICAL",
            "--exit-code",
            "1",
            "--ignorefile",
            ROOT / ".trivyignore.yaml",
            temp,
        )
    gate = ["--quiet", "--severity", "HIGH,CRITICAL", "--exit-code", "1", "--ignorefile", ".trivyignore.yaml"]
    for component in COMPONENTS:
        run("trivy", "config", *gate, f"{component}/Dockerfile", cwd=ROOT)

    log("Prometheus-szabályok és tesztjeik")
    files = ROOT / "deploy/monitoring/files"
    run("promtool", "check", "config", "--syntax-only", "prometheus.yml", cwd=files)
    run("promtool", "test", "rules", "rules.test.yml", cwd=files)

    log("OpenTofu és GitHub Actions")
    with tempfile.TemporaryDirectory() as temp:
        environment = os.environ | {"TF_DATA_DIR": temp}
        run("tofu", "fmt", "-check", "-diff", cwd=ROOT / "infra")
        run(
            "tofu",
            "init",
            "-backend=false",
            "-input=false",
            "-lockfile=readonly",
            "-no-color",
            cwd=ROOT / "infra",
            env=environment,
            quiet=True,
        )
        run("tofu", "validate", "-no-color", cwd=ROOT / "infra", env=environment)
    run("actionlint", "-color=false", cwd=ROOT)
    log("CHECK OK")


def test() -> None:
    compose_test("build", "backend-tests", "frontend-tests")
    try:
        log("Frontend")
        compose_test("run", "--rm", "frontend-tests")
        log("Backend valódi PostgreSQL-lel")
        compose_test("run", "--rm", "backend-tests")
    finally:
        compose_test("down", "--volumes")
    log("TEST OK")


def e2e(target: Bank, network: str, *arguments: str, **variables: str) -> None:
    """A próbák külön konténerből, a hálózaton át futnak. A jelszó környezeti változóban megy, így
    sem a naplóba, sem a parancssorba nem kerül."""
    environment = {
        "BASE_URL": target.url,
        "DEMO_PASSWORD": target.demo_password,
        "ADMIN_PASSWORD": target.admin_password,
    } | variables
    names = [part for name in environment for part in ("-e", name)]
    command = ["docker", "run", "--rm", "--network", network, *names, E2E_IMAGE, "pytest"]
    run(*command, *(arguments or ("e2e", "-m", "not outage")), env=os.environ | environment)


def compose() -> None:
    """Saját projektnévvel és porttal fut, hogy ne zavarja a fejlesztő nyitott környezetét."""
    command = ["docker", "compose", "--progress", "quiet", "--env-file", "/dev/null", "-p", "netbank-e2e"]
    names = ("DB_PASSWORD", "JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "ADMIN_PASSWORD", "DEMO_PASSWORD")
    generated = {name: secrets.token_hex(24) for name in names}
    # Rövid türelmi idő, hogy az árfolyam-kiesés gyorsan lejátszható legyen.
    rates = {"RATES_REFRESH_INTERVAL": "3s", "RATES_MAX_AGE": "15s"}
    options = {"cwd": ROOT, "env": os.environ | generated | rates | {"WEB_PORT": "0"}}
    target = Bank("http://frontend:8080", generated["DEMO_PASSWORD"], generated["ADMIN_PASSWORD"])
    network = "netbank-e2e_default"
    build_e2e()
    try:
        # Külön lépés, hogy építési hibánál a napló vége is látszódjon.
        run("docker", "compose", "--progress", "plain", *command[4:], "build", **options, quiet=True)
        run(*command, "up", "--detach", "--wait", **options)
        e2e(target, network)
        log("Az árfolyam-szolgáltató leáll")
        run(*command, "stop", "rates", **options)
        e2e(target, network, "e2e", "-m", "outage", PHASE="down")
        log("Az árfolyam-szolgáltató visszatér")
        run(*command, "start", "rates", **options)
        e2e(target, network, "e2e", "-m", "outage", PHASE="up")
    except LabError:
        run(*command, "logs", "--no-color", "--tail", "100", **options, check=False)
        raise
    finally:
        run(*command, "down", "--volumes", **options)
    log("COMPOSE OK")


def head_source(target: Path) -> str:
    """A HEAD commit tartalmát bontja ki: kiadás csak verziókövetett állapotból készülhet."""
    if out("git", "status", "--porcelain", cwd=ROOT):
        log("FIGYELEM: vannak nem commitolt módosítások, ezek kimaradnak a kiadásból")
    archive = subprocess.run(["git", "archive", "HEAD"], cwd=ROOT, check=True, capture_output=True)
    with tarfile.open(fileobj=BytesIO(archive.stdout)) as tar:
        tar.extractall(target, filter="data")
    return out("git", "rev-parse", "HEAD", cwd=ROOT)


def build(version: str | None = None) -> str:
    """A HEAD commitból épít; visszaadja a verziót. Helyi név: netbank-<komponens>:<verzió>."""
    with tempfile.TemporaryDirectory() as temp:
        commit = head_source(Path(temp))
        number = (Path(temp) / "VERSION").read_text().strip()
        version = version or f"{number}-{commit[:7]}"
        for component in COMPONENTS:
            log(f"image építése: netbank-{component}:{version}")
            arguments = ["--build-arg", f"APP_VERSION={version}", "--build-arg", f"VCS_REF={commit}"]
            tag = f"netbank-{component}:{version}"
            command = ["docker", "build", "--progress", "plain", "--target", "runtime", *arguments, "-t", tag]
            # Siker esetén nem ír ki semmit, hibánál viszont az építési napló vége látszik.
            run(*command, f"{temp}/{component}", quiet=True)
    return version


def scan_image(image: str, name: str) -> None:
    reports = LOCAL / "reports"
    reports.mkdir(parents=True, exist_ok=True)
    log(f"{image}: SBOM (CycloneDX) és teljes sérülékenységi lista")
    sbom = reports / f"{name}.sbom.cdx.json"
    run("trivy", "image", "--quiet", "--format", "cyclonedx", "--output", sbom, image)
    run("trivy", "image", "--quiet", "--output", reports / f"{name}.vulnerabilities.txt", image)
    log(f"SBOM-komponensek száma: {len(json.loads(sbom.read_text())['components'])}")
    log("Kapu: javítható HIGH/CRITICAL sérülékenység nem mehet tovább")
    gate = ["--severity", "HIGH,CRITICAL", "--ignore-unfixed", "--exit-code", "1"]
    run("trivy", "image", "--quiet", *gate, "--ignorefile", ROOT / ".trivyignore.yaml", image)


def scan_all(version: str) -> None:
    for component in COMPONENTS:
        scan_image(f"netbank-{component}:{version}", f"{component}-{version}")


def scan(version: str | None = None) -> None:
    scan_all(version or build())
    log("SCAN OK")


# --- a kívánt állapot Git-repositoryja -------------------------------------------------------


class State:
    """A labor környezeteinek repositoryja: csak a deploy/ könyvtárat és a kiadásokat tartalmazza.

    A klaszterben futó Argo CD ezt figyeli. GitHubon ugyanezt a szerepet a main ág tölti be.
    """

    def __init__(self) -> None:
        self.path = Path(tempfile.mkdtemp())
        if not STATE_REPO.exists():
            run("git", "init", "--quiet", "--bare", "--initial-branch=main", STATE_REPO)
        run("git", "clone", "--quiet", STATE_REPO, self.path, quiet=True)
        self.git("config", "user.name", "netbank-release")
        self.git("config", "user.email", "release@netbank.invalid")

    def git(self, *arguments: str) -> str:
        return run("git", *arguments, cwd=self.path, quiet=True)

    def release_path(self, env: str) -> Path:
        return self.path / f"deploy/envs/{env}/release.yaml"

    def release(self, env: str) -> dict:
        return yaml.safe_load(self.release_path(env).read_text())["image"]

    def write_release(self, env: str, image: dict) -> None:
        path = self.release_path(env)
        comments = [line for line in path.read_text().splitlines() if line.startswith("#")]
        body = yaml.safe_dump({"image": image}, sort_keys=False)
        path.write_text("\n".join([*comments, body]))

    def sync_source(self) -> None:
        """Átveszi a HEAD deploy/ könyvtárát, de a labor saját kiadásait megtartja."""
        with tempfile.TemporaryDirectory() as temp:
            commit = head_source(Path(temp))
            kept = {
                env: self.release_path(env).read_text()
                for env in ENVIRONMENTS
                if self.release_path(env).exists()
            }
            shutil.rmtree(self.path / "deploy", ignore_errors=True)
            shutil.copytree(Path(temp) / "deploy", self.path / "deploy")
            for env, content in kept.items():
                self.release_path(env).write_text(content)
        self.commit(f"sync: deploy/ a(z) {commit[:7]} commitból")

    def commit(self, message: str) -> str:
        self.git("add", "--all")
        if self.git("status", "--porcelain"):
            self.git("commit", "--quiet", "--message", message)
            self.git("push", "--quiet", "origin", "HEAD:main")
            log(f"állapot-commit {self.git('rev-parse', '--short', 'HEAD')}: {message}")
        return self.git("rev-parse", "HEAD")


def argocd_refresh(*applications: str) -> None:
    for application in applications:
        kubectl(
            "annotate",
            "application",
            application,
            "-n",
            "argocd",
            "--overwrite",
            "argocd.argoproj.io/refresh=normal",
            quiet=True,
            check=False,
        )


def application_state(name: str) -> tuple[str, str, str]:
    status = get("application", name, "argocd").get("status", {})
    return (
        status.get("sync", {}).get("status", "?"),
        status.get("health", {}).get("status", "?"),
        status.get("sync", {}).get("revision", ""),
    )


def wait_application(name: str, revision: str, seconds: int = 420) -> None:
    def ready() -> bool:
        application = get("application", name, "argocd")
        operation = application["status"].get("operationState", {}).get("phase")
        return application_state(name) == ("Synced", "Healthy", revision) and operation == "Succeeded"

    argocd_refresh(name)
    wait(f"{name} Synced és Healthy a(z) {revision[:7]} commiton", ready, seconds)


def running_images(env: str) -> set[str]:
    pods = get("pods", "", namespace(env), "-l", "app in (backend,frontend)")["items"]
    return {
        container["image"]
        for pod in pods
        if "deletionTimestamp" not in pod["metadata"]
        for container in pod["spec"]["containers"]
    }


def expected_images(image: dict) -> set[str]:
    return {image[component] for component in COMPONENTS}


def wait_release(env: str, revision: str, image: dict) -> None:
    """Akkor kész, ha az Argo CD a várt committal egészséges, és csak a várt digestek futnak."""
    started = time.monotonic()
    wait_application(env, revision)
    wait(
        f"{env}: minden példány a kiadott image-eket futtatja",
        lambda: running_images(env) == expected_images(image),
    )
    log(f"{env}: fut a(z) {image['version']} ({time.monotonic() - started:.0f} mp)")
    e2e(bank(env), "kind", EXPECTED_VERSION=image["version"])


def push_images(version: str) -> dict:
    """Feltölti az image-eket a labor registryjébe; a kiadás a kapott digestekre hivatkozik."""
    image = {"version": version}
    for component in COMPONENTS:
        repository = f"{REGISTRY}/netbank-{component}"
        remote = f"{repository}:{version}"
        run("docker", "tag", f"netbank-{component}:{version}", remote)
        run("docker", "push", "--quiet", remote)
        digests = json.loads(out("docker", "image", "inspect", remote, "--format", "{{json .RepoDigests}}"))
        image[component] = next(d for d in digests if d.startswith(f"{repository}@"))
    return image


def deploy_images(image: dict) -> tuple[State, str]:
    state = State()
    state.sync_source()
    state.write_release("staging", image)
    return state, state.commit(f"release(staging): {image['version']}")


def release(version: str | None = None) -> None:
    version = build(version)
    scan_all(version)
    build_e2e()
    image = push_images(version)
    _, revision = deploy_images(image)
    wait_release("staging", revision, image)
    log(f"RELEASE OK: staging = {version}")


def promote() -> None:
    state = State()
    image = state.release("staging")
    log(f"előléptetés: {image['version']}; előbb staging ellenőrzése")
    if application_state("staging")[:2] != ("Synced", "Healthy"):
        raise LabError("a staging nem egészséges, az előléptetés elutasítva")
    if running_images("staging") != expected_images(image):
        raise LabError("a stagingen nem az előléptetendő image-ek futnak, az előléptetés elutasítva")
    build_e2e()
    e2e(bank("staging"), "kind", EXPECTED_VERSION=image["version"])
    state.write_release("production", image)
    revision = state.commit(f"promote(production): {image['version']}")
    wait_release("production", revision, image)
    log(f"PROMOTE OK: production = {image['version']}")


def stop_stuck_sync(env: str) -> None:
    """A hibás backendre váró szinkron feltartaná a revertet. Ugyanaz, mint az `argocd app terminate-op`."""
    if get("application", env, "argocd")["status"].get("operationState", {}).get("phase") == "Running":
        patch = '{"status": {"operationState": {"phase": "Terminating"}}}'
        kubectl("patch", "application", env, "-n", "argocd", "--type=merge", "-p", patch, quiet=True)
        log("a hibás kiadásra váró szinkron megszakítva")


def rollback(env: str) -> None:
    state = State()
    path = f"deploy/envs/{env}/release.yaml"
    last = state.git("log", "-1", "--format=%H", "--", path)
    before = state.git("show", f"{last}^:{path}")
    if not yaml.safe_load(before)["image"]["backend"]:
        raise LabError("az első kiadásnak nincs előzménye, nincs mire visszaállni")
    log(f"visszavonás: {state.git('log', '-1', '--format=%h %s', last)}")
    state.git("revert", "--no-edit", last)
    state.git("push", "--quiet", "origin", "HEAD:main")
    stop_stuck_sync(env)
    image = state.release(env)
    wait_release(env, state.git("rev-parse", "HEAD"), image)
    log(f"ROLLBACK OK: {env} = {image['version']}")


def publish() -> None:
    state = State()
    state.sync_source()
    revision = state.git("rev-parse", "HEAD")
    for name in ("root", *ENVIRONMENTS, "monitoring"):
        wait_application(name, revision)
        log(f"{name}: szinkronban")


# --- klaszter --------------------------------------------------------------------------------


def container_running(name: str) -> bool:
    return out("docker", "inspect", "-f", "{{.State.Running}}", name, check=False) == "true"


def cluster_exists() -> bool:
    return CLUSTER in out("kind", "get", "clusters", check=False).split()


def connect() -> None:
    """Az eszközkonténert a klaszter hálózatára köti, így nem kell host networking."""
    if cluster_exists():
        run("docker", "network", "connect", "kind", os.uname().nodename, check=False, quiet=True)


def start_service(name: str, *arguments: str) -> None:
    if not container_running(name):
        run("docker", "rm", "-f", name, check=False, quiet=True)
        run(
            "docker",
            "run",
            "-d",
            "--name",
            name,
            "--network",
            "kind",
            "--restart=unless-stopped",
            *arguments,
            quiet=True,
        )
        log(f"elindítva: {name}")


def tofu(*arguments: str) -> None:
    environment = os.environ | {
        "TF_DATA_DIR": "/tmp/tofu",
        "TF_VAR_kubeconfig": os.environ["KUBECONFIG"],
        "TF_VAR_gitops_repo_url": os.environ.get("GITOPS_REPO_URL", STATE_URL),
    }
    (LOCAL / "tofu").mkdir(parents=True, exist_ok=True)
    run(
        "tofu",
        "init",
        "-input=false",
        "-lockfile=readonly",
        "-no-color",
        cwd=ROOT / "infra",
        env=environment,
        quiet=True,
    )
    run("tofu", *arguments, "-no-color", cwd=ROOT / "infra", env=environment)


def up() -> None:
    LOCAL.mkdir(exist_ok=True)
    if not cluster_exists():
        log("kind-klaszter létrehozása")
        run(
            "kind",
            "create",
            "cluster",
            "--name",
            CLUSTER,
            "--config",
            ROOT / "tooling/kind.yaml",
            "--kubeconfig",
            "/tmp/kubeconfig",
            "--wait",
            "180s",
        )
    kubeconfig = Path(os.environ["KUBECONFIG"])
    kubeconfig.write_text(out("kind", "get", "kubeconfig", "--internal", "--name", CLUSTER) + "\n")
    kubeconfig.chmod(0o600)
    connect()

    start_service(
        "netbank-registry",
        "-p",
        "127.0.0.1:5006:5000",
        "-v",
        "netbank-registry:/var/lib/registry",
        REGISTRY_IMAGE,
    )
    run(
        "docker",
        "build",
        "--quiet",
        "-t",
        "netbank-git",
        "-f",
        ROOT / "tooling/git.Dockerfile",
        ROOT / "tooling",
        quiet=True,
    )
    start_service("netbank-git", "-v", "netbank-git:/srv/git:ro", "netbank-git")
    certs = f"/etc/containerd/certs.d/{REGISTRY}"
    run(
        "docker",
        "exec",
        NODE,
        "sh",
        "-c",
        f"mkdir -p {certs} && echo '[host.\"http://netbank-registry:5000\"]' > {certs}/hosts.toml",
    )

    version = build()
    scan_all(version)
    image = push_images(version)
    state, _ = deploy_images(image)
    if not state.release("production")["backend"]:
        # Az első telepítéskor még nincs mit léptetni: mindkét környezet ugyanazt kapja.
        state.write_release("production", image)
        state.commit(f"release(production): első telepítés, {version}")
    revision = state.git("rev-parse", "HEAD")

    log("OpenTofu: névterek, kvóták, titkok, Argo CD")
    tofu("apply", "-auto-approve", "-input=false")
    build_e2e()
    for name in ("root", "monitoring"):
        wait(f"{name} Application", lambda n=name: get("application", n, "argocd"), 180)
        wait_application(name, revision, 600)
        log(f"{name}: szinkronban")
    for env in ENVIRONMENTS:
        wait_release(env, revision, state.release(env))
    status()
    log("UP OK")


def down() -> None:
    run("kind", "delete", "cluster", "--name", CLUSTER)
    run("docker", "rm", "-f", "netbank-registry", "netbank-git", check=False, quiet=True)
    run("docker", "volume", "rm", "netbank-registry", check=False, quiet=True)
    # A Git-kötetet ez a konténer is használja, ezért nem törölhető, csak kiüríthető.
    shutil.rmtree(STATE_REPO, ignore_errors=True)
    shutil.rmtree(LOCAL / "tofu", ignore_errors=True)
    Path(os.environ["KUBECONFIG"]).unlink(missing_ok=True)
    log("DOWN OK")


def status() -> None:
    kubectl("get", "applications", "-n", "argocd")
    for env in ENVIRONMENTS:
        version = http_json(f"{base_url(env)}/api/version")
        log(f"{env}: {version['version']}, séma {version['schema']}")
        for image in running_images(env):
            log(f"  {image}")
    log("Staging http://127.0.0.1:8280  Production http://127.0.0.1:8281")
    log("Grafana http://127.0.0.1:8282  Argo CD http://127.0.0.1:8283  Prometheus http://127.0.0.1:8284")


# --- mentés, visszaállítás, terhelés ---------------------------------------------------------


def run_job(env: str, cronjob: str) -> str:
    name = f"{cronjob}-kezi-{int(time.time())}"
    ns = namespace(env)
    kubectl("create", "job", name, f"--from=cronjob/{cronjob}", "-n", ns, quiet=True)

    def ended():
        conditions = get("job", name, ns)["status"].get("conditions", [])
        return next((c["type"] for c in conditions if c["type"] in ("Complete", "Failed")), None)

    result = wait(f"{name} lefutása", ended, 600, 1)
    logs = kubectl("logs", f"job/{name}", "-n", ns, quiet=True)
    for line in logs.splitlines():
        log(f"  {cronjob}: {line}")
    if result != "Complete":
        raise LabError(f"{name} sikertelen")
    return logs


def is_ready(env: str, timeout: int = 10) -> bool:
    return http_json(f"{base_url(env)}/readyz", timeout=timeout)["status"] == "UP"


def backup(env: str) -> None:
    run_job(env, "backup")
    log("BACKUP OK")


def restore(env: str) -> None:
    run_job(env, "restore")
    wait("az alkalmazás kész", lambda: is_ready(env), 120)
    log("RESTORE OK")


def rotate() -> None:
    """Új jelszavakat állít be. A Secret cseréje önmagában elszakítaná az alkalmazást a régi
    jelszavú adatbázistól, ezért a szerepkör jelszavát és a példányokat is frissíteni kell."""
    build_e2e()
    tofu("apply", "-auto-approve", "-input=false")
    for env in ENVIRONMENTS:
        ns = namespace(env)
        encoded = get("secret", "database", ns)["data"]["password"]
        # Szabványos bemeneten megy, hogy a jelszó ne látsszon a folyamatlistában vagy naplóban.
        sql = f"ALTER ROLE netbank PASSWORD '{base64.b64decode(encoded).decode()}';"
        kubectl(
            "exec",
            "-i",
            "db-0",
            "-n",
            ns,
            "--",
            "psql",
            "-q",
            "-v",
            "ON_ERROR_STOP=1",
            "-U",
            "netbank",
            stdin=_pipe(sql),
        )
        # Az induló példány beállítja az admin és a kitalált ügyfelek új jelszavát is.
        old = out("kubectl", "get", "pods", "-n", ns, "-l", "app=backend", "-o", "name").split()
        kubectl("rollout", "restart", "deployment/backend", "-n", ns)
        kubectl("rollout", "status", "deployment/backend", "-n", ns, "--timeout=240s")
        # A leálló példány még pár másodpercig kiszolgál, de az új kulccsal aláírt tokent elutasítja.
        kubectl("wait", "--for=delete", *old, "-n", ns, "--timeout=90s")
        e2e(bank(env), "kind")
    kubectl("rollout", "restart", "deployment/grafana", "-n", "monitoring")
    log("ROTATE OK")


def query(expression: str) -> dict[str, float]:
    url = f"{PROMETHEUS}/api/v1/query?" + urllib.parse.urlencode({"query": expression})
    result = http_json(url)["data"]["result"]
    return {r["metric"].get("namespace", ""): float(r["value"][1]) for r in result}


def current_account(client: Bank, huf: str) -> tuple[Customer, int]:
    """Feltöltött folyószámla (Plus csomag, 1,5% díj) és egy másik ügyfél számlája célnak."""
    customer, receiver = client.customer(), client.customer()
    customer.open("HUF", "plus")
    client.fund(customer, huf=huf)
    return customer, receiver.open("HUF")


class Traffic:
    """Folyamatos forgalom a háttérben egy saját ügyféllel: lekérdezések, minden tizedik egy utalás."""

    def __init__(self, env: str, interval: float = 0.1) -> None:
        self.interval = interval
        self.codes: dict[str, int] = {}
        self.stop = threading.Event()
        self.thread = threading.Thread(target=self._loop, daemon=True)
        self.customer, self.target = current_account(bank(env), "1000")

    def _send(self, number: int) -> int:
        customer = self.customer
        if number % 10 == 0:
            return customer.transfer("HUF", self.target, "0.1", uuid.uuid4().hex)[0]
        return customer.bank.request("GET", "/api/accounts/me", token=customer.token)[0]

    def _loop(self) -> None:
        number = 0
        while not self.stop.wait(self.interval):
            number += 1
            try:
                code = f"{self._send(number) // 100}xx"
            except (OSError, http.client.HTTPException) as error:
                code = type(error).__name__
            self.codes[code] = self.codes.get(code, 0) + 1

    def __enter__(self) -> Traffic:
        self.thread.start()
        return self

    def __exit__(self, *_) -> None:
        self.stop.set()
        self.thread.join(20)

    def failures(self) -> int:
        return sum(count for code, count in self.codes.items() if code != "2xx")


def load(env: str, seconds: str = "120") -> None:
    log(f"terhelés: {env}, {seconds} mp, 4 szál")
    workers = [Traffic(env, 0.05) for _ in range(4)]
    for worker in workers:
        worker.__enter__()
    time.sleep(int(seconds))
    for worker in workers:
        worker.__exit__()
    totals: dict[str, int] = {}
    for worker in workers:
        for code, count in worker.codes.items():
            totals[code] = totals.get(code, 0) + count
    log(f"kliensoldali válaszok: {totals}")
    time.sleep(20)
    for name, expression in {
        "kérés/mp (5 perc)": "netbank:http_requests:rate5m",
        "hibaarány (5 perc), cél < 0,005": "netbank:http_error_ratio:rate5m",
        "300 ms alatti arány (5 perc), cél >= 0,95": "netbank:http_fast_ratio:rate5m",
        "p95 válaszidő mp (5 perc)": "netbank:http_latency_seconds:p95_5m",
        "árfolyamhiba nélküli utalások (1 óra), cél >= 0,99": TRANSFER_SLI,
    }.items():
        log(f"{name}: {query(expression).get(namespace(env))}")
    log("LOAD OK")


# --- helyreállítási próbák -------------------------------------------------------------------


def require(condition: bool, message: str) -> None:
    log(("PASS  " if condition else "FAIL  ") + message)
    if not condition:
        raise LabError(message)


def drill_crash() -> None:
    """A backend utalások közben SIGKILL-t kap; a kliens ugyanazzal a kulccsal ismétel, pénz nem vész el."""
    env, count, value = "staging", 80, Decimal("10")
    customer, target = current_account(bank(env), "1000")
    retries: list[int] = []

    def pay(number: int) -> int:
        """Addig ismétel, amíg a kérés sorsa nem egyértelmű; minden próbálkozás kulcsa azonos."""
        key = f"crash-{number}-{target}"
        for _ in range(180):
            try:
                status, body = customer.transfer("HUF", target, str(value), key)
                if status < 500:
                    if status != 200:
                        raise LabError(f"{number}. utalás: {status} {body}")
                    return body["id"]
            except OSError, http.client.HTTPException:
                pass
            retries.append(number)
            time.sleep(0.5)
        raise LabError(f"a(z) {number}. utalás 90 mp alatt sem fejeződött be")

    with ThreadPoolExecutor(4) as pool:
        futures = [pool.submit(pay, n) for n in range(count)]
        wait("az utalások negyede kész", lambda: sum(f.done() for f in futures) >= count // 4, 60, 0.01)
        kill_container(env, "backend")
        at_kill = sum(f.done() for f in futures)
        started = time.monotonic()
        log(f"backend SIGKILL {at_kill}/{count} kész utalásnál")
        wait("a backend újra kész", lambda: is_ready(env, 2), 180, 0.5)
        log(f"a Kubernetes újraindította, {time.monotonic() - started:.0f} mp után ismét kész")
        ids = {f.result() for f in futures}
    require(at_kill < count, "a leállás valóban utalások közben történt")
    require(bool(retries), f"a kliensnek ismételnie kellett ({len(set(retries))} utalást)")
    require(len(ids) == count, f"{count} kérésből pontosan {len(ids)} utalás lett")
    spent = Decimal("1000") - customer.balance("HUF")
    expected = count * value * Decimal("1.015")
    require(spent == expected, f"a küldőtől {spent} Ft ment le, a várt összeg {expected} Ft")
    history = customer.bank.ok("GET", "/api/transactions/meAll", token=customer.token)
    sent = [t for t in history if t["direction"] == "OUT"]
    require(len(sent) == count, f"a számlatörténetben {len(sent)} kimenő utalás van")


def kill_container(env: str, name: str) -> None:
    label = f"io.kubernetes.pod.namespace={namespace(env)}"
    command = ["docker", "exec", NODE, "crictl"]
    container = out(*command, "ps", "-q", "--name", f"^{name}$", "--label", label).split()[0]
    run(*command, "stop", "--timeout", "0", container, quiet=True)


def drill_drift() -> None:
    """Kézi beavatkozás a klaszterben: az Argo CD visszaállítja a Gitben rögzített állapotot."""
    ns = namespace("production")
    desired = get("deployment", "backend", ns)["spec"]["replicas"]
    kubectl("scale", "deployment/backend", "--replicas=1", "-n", ns)
    started = time.monotonic()
    wait(
        "példányszám helyreáll",
        lambda: get("deployment", "backend", ns)["spec"]["replicas"] == desired,
        120,
        0.5,
    )
    log(f"példányszám ismét {desired} ({time.monotonic() - started:.1f} mp)")
    old = get("service", "frontend", ns)["metadata"]["uid"]
    kubectl("delete", "service", "frontend", "-n", ns)
    started = time.monotonic()
    # A uid nélkül a még le nem bontott régi útvonal válasza hamis sikert mutatna.
    wait("új Service jön létre", lambda: get("service", "frontend", ns)["metadata"]["uid"] != old, 120, 0.2)
    wait("az új Service válaszol", lambda: is_ready("production", 2), 120, 0.2)
    log(f"a törölt Service visszaállt ({time.monotonic() - started:.1f} mp)")
    require(True, "mindkét eltérés emberi beavatkozás nélkül megszűnt")


def drill_badrelease() -> None:
    """Induláskor összeomló backend kerül ki: a forgalmat a régi szolgálja ki, majd git revert."""
    env, ns = "staging", namespace("staging")
    good = State().release(env)
    broken = f"{good['version']}-hibas"
    dockerfile = (
        f'FROM {good["backend"]}\nENTRYPOINT ["sh", "-c", "echo szandekosan hibas kiadas >&2; exit 1"]\n'
    )
    run("docker", "build", "--quiet", "-t", f"netbank-backend:{broken}", "-", stdin=_pipe(dockerfile))
    run("docker", "tag", good["frontend"], f"netbank-frontend:{broken}")
    build_e2e()
    with Traffic(env) as traffic:
        deploy_images(push_images(broken))
        argocd_refresh(env)

        def crashing():
            pods = get("pods", "", ns, "-l", "app=backend")["items"]
            return any(
                s.get("restartCount", 0) >= 2
                for p in pods
                for s in p["status"].get("containerStatuses", [])
                if good["backend"] != p["spec"]["containers"][0]["image"]
            )

        wait("az új backend-példány összeomlik", crashing, 240)
        log(f"a hibás kiadás állapota: {application_state(env)[:2]}")
        kubectl("get", "pods", "-n", ns, "-l", "app in (backend,frontend)")
        version = bank(env).version()["version"]
        require(version == good["version"], f"az ügyfeleket továbbra is a(z) {version} szolgálja ki")
        refused = False
        try:
            promote()
        except LabError as error:
            refused = True
            log(f"előléptetési kísérlet: {error}")
        require(refused, "a hibás verzió nem léptethető elő productionre")
        started = time.monotonic()
        rollback(env)
        log(f"visszaállás a reverttől a sikeres e2e-próbáig: {time.monotonic() - started:.0f} mp")
    log(f"kliensoldali válaszok a teljes próba alatt: {traffic.codes}")
    require(traffic.failures() == 0, "a hibás kiadás és a visszaállás alatt nem volt hibás válasz")


def _pipe(text: str):
    file = tempfile.TemporaryFile()  # noqa: SIM115 - a folyamat lezárásáig nyitva kell maradnia
    file.write(text.encode())
    file.seek(0)
    return file


def drill_restore() -> None:
    """Teljes adatbáziskötet-vesztés, majd visszaállítás a mentésből; RPO és RTO mérése."""
    env, ns = "staging", namespace("staging")
    client = bank(env)
    customer, target = current_account(client, "100")
    require(customer.transfer("HUF", target, "10")[0] == 200, "mentés előtti utalás: 10 Ft")
    saved = customer.balance("HUF")
    backup(env)
    require(customer.transfer("HUF", target, "20")[0] == 200, "mentés utáni utalás: 20 Ft")

    volume = get("pvc", "data-db-0", ns)["spec"]["volumeName"]
    kubectl("delete", "pvc", "data-db-0", "-n", ns, "--wait=false")
    kubectl("delete", "pod", "db-0", "-n", ns, "--grace-period=0", "--force", quiet=True)
    started = time.monotonic()

    def new_database() -> bool:
        claim = get("pvc", "data-db-0", ns)
        if claim["spec"].get("volumeName") in (None, volume) or claim["status"]["phase"] != "Bound":
            return False
        pod = get("pod", "db-0", ns)
        return any(c["type"] == "Ready" and c["status"] == "True" for c in pod["status"]["conditions"])

    wait("új, üres adatbázis", new_database, 240, 1)
    log(f"a kötet elveszett, üres adatbázis indult ({time.monotonic() - started:.0f} mp)")
    probe = "wget -q -O - http://127.0.0.1:8080/readyz 2>&1 || true"
    answer = kubectl("exec", "deploy/backend", "-n", ns, "--", "sh", "-c", probe, quiet=True)
    require("503" in answer, f"séma nélküli adatbázissal a backend nem kész ({answer})")
    restore(env)
    log(f"RTO (kötetvesztéstől a kész alkalmazásig): {time.monotonic() - started:.0f} mp")

    customer.token = client.login(customer.email, customer.password)
    balance = customer.balance("HUF")
    require(balance == saved, f"az egyenleg a mentéskori érték: {balance} Ft")
    history = client.ok("GET", "/api/transactions/meAll", token=customer.token)
    sent = [t["value"] for t in history if t["direction"] == "OUT"]
    require(sent == [10.0], "a mentés utáni utalás elveszett: az RPO a mentési időköz")
    require(customer.transfer("HUF", target, "20")[0] == 200, "az elveszett utalás megismételhető")
    build_e2e()
    e2e(client, "kind")


def drill_isolation() -> None:
    """A környezetek elkülönítése a hálózaton és a jogosultságokban."""

    def reach(host: str, port: str) -> str:
        probe = f"nc -v -z -w 4 {host} {port} 2>&1 || true"
        command = ["exec", "deploy/backend", "-n", namespace("staging"), "--", "sh", "-c", probe]
        result = kubectl(*command, quiet=True)
        log(f"  {host}:{port} → {result}")
        return result

    # Csak az időtúllépés bizonyít tiltást: a névfeloldási hiba más üzenetet ad.
    def blocked(answer: str) -> bool:
        return "timed out" in answer

    require(reach("db", "5432").endswith("open"), "staging backend → staging adatbázis: elérhető")
    other = f"db-0.db.{namespace('production')}.svc.cluster.local"
    require(blocked(reach(other, "5432")), "staging backend → production adatbázis: tiltva")
    require(blocked(reach("1.1.1.1", "443")), "staging backend → internet: tiltva")
    values = [
        value
        for env in ENVIRONMENTS
        for name in ("database", "app")
        for value in get("secret", name, namespace(env))["data"].values()
    ]
    require(len(set(values)) == 10, "a két környezet mind a tíz titka különböző")
    for env, other_env in (("staging", "production"), ("production", "staging")):
        token = bank(env).login(DONOR, bank(env).demo_password)
        status, _ = bank(other_env).request("GET", "/api/accounts/me", token=token)
        require(status in (401, 403), f"{env} belépési tokenje a(z) {other_env} környezetben: {status}")
    for name, uid in (("backend", 10001), ("frontend", 101)):
        identity = kubectl("exec", f"deploy/{name}", "-n", namespace("production"), "--", "id", quiet=True)
        own = f"uid={uid}" in identity and f"gid={uid}" in identity
        require(own, f"a {name} nem rootként fut ({identity})")
    denied = kubectl(
        *("run", "privileged", "-n", namespace("staging"), "--image=x", "--privileged", "--restart=Never"),
        check=False,
        quiet=True,
    )
    require("violates PodSecurity" in denied, "emelt jogú Podot a névtér elutasít")
    state_file = LOCAL / "tofu/terraform.tfstate"
    if state_file.exists():
        text = state_file.read_text()
        leaked = any(base64.b64decode(v).decode() in text or v in text for v in values)
        require(not leaked, "a titkok nem szerepelnek az OpenTofu state-ben")


def drill_rates() -> None:
    """Kiesik az árfolyam-szolgáltató: riasztás, korlátozott működés, majd javítás git reverttel."""
    env, ns = "staging", namespace("staging")

    def firing(name: str) -> bool:
        return ns in query(f'ALERTS{{alertname="{name}",alertstate="firing"}}')

    customer, target = current_account(bank(env), "100")
    customer.bank.fund(customer, eur="1")
    own = customer.accounts["HUF"]
    require(customer.transfer("EUR", own, "0.1")[0] == 200, "kiindulás: az átváltás működik")
    require(not firing("ExchangeRatesStale"), "kiindulás: nincs aktív riasztás")
    state = State()
    values = state.path / f"deploy/envs/{env}/values.yaml"
    values.write_text(values.read_text().replace("rates: {", "rates: {replicas: 0, "))
    revision = state.commit("config(staging): árfolyam-szolgáltató leállítása (szándékos hiba)")
    wait_application(env, revision)
    wait("nincs futó szolgáltató", lambda: not get("pods", "", ns, "-l", "app=rates")["items"], 90)
    started = time.monotonic()
    require(customer.transfer("EUR", own, "0.1")[0] == 200, "a tárolt, még friss árfolyammal tovább működik")
    wait("az előrejelző riasztás megszólal", lambda: firing("ExchangeRatesAging"), 180, 2)
    log(f"ExchangeRatesAging aktív {time.monotonic() - started:.0f} mp-cel a kiesés után")
    wait("az elavulás riasztása megszólal", lambda: firing("ExchangeRatesStale"), 180, 2)
    log(f"ExchangeRatesStale aktív {time.monotonic() - started:.0f} mp-cel a kiesés után")

    before = customer.balance("EUR")
    status, body = customer.transfer("EUR", own, "0.1")
    require(status == 503, f"a devizás utalás elutasítva ({status} {body['code']})")
    require(customer.balance("EUR") == before, "az elutasított utalás nem mozgatott pénzt")
    good = wait("az SLI követi", lambda: sli if (sli := query(TRANSFER_SLI).get(ns, 1)) < 1 else None, 60, 2)
    require(good < 1, f"az utalási SLI is mutatja az elutasítást ({good:.1%})")
    require(customer.transfer("HUF", target, "10")[0] == 200, "az azonos devizájú utalás közben is működik")
    require(
        is_ready(env), "a backend késznek látszik: ezt a hibát a healthcheck nem mutatja, a riasztás igen"
    )

    state.git("revert", "--no-edit", "HEAD")
    state.git("push", "--quiet", "origin", "HEAD:main")
    started = time.monotonic()
    log("javítás: git revert")
    wait_application(env, state.git("rev-parse", "HEAD"))
    wait("az átváltás ismét működik", lambda: customer.transfer("EUR", own, "0.1")[0] == 200, 90)
    log(f"az átváltás {time.monotonic() - started:.0f} mp-cel a javítás után ismét működik")
    wait("a riasztás megszűnik", lambda: not firing("ExchangeRatesStale"), 120, 2)
    require(True, "a riasztás megszűnt")


DRILLS = {
    "isolation": drill_isolation,
    "crash": drill_crash,
    "drift": drill_drift,
    "badrelease": drill_badrelease,
    "restore": drill_restore,
    "rates": drill_rates,
}


def drill(name: str) -> None:
    global evidence_file
    for selected in DRILLS if name == "all" else [name]:
        with recording(f"drill-{selected}"):
            log(f"=== {selected}: {DRILLS[selected].__doc__}")
            DRILLS[selected]()
            log(f"DRILL OK: {selected}")


# --- belépési pont ---------------------------------------------------------------------------


class recording:
    """A parancs teljes kimenetét a .local/evidence/ könyvtárba is menti."""

    def __init__(self, name: str) -> None:
        self.name = name

    def __enter__(self) -> None:
        global evidence_file
        folder = LOCAL / "evidence"
        folder.mkdir(parents=True, exist_ok=True)
        self.previous = evidence_file
        evidence_file = (folder / f"{self.name}.txt").open("w", encoding="utf-8")
        commit = out("git", "rev-parse", "--short", "HEAD", cwd=ROOT, check=False)
        evidence_file.write(f"# sh dev {' '.join(sys.argv[1:])}\n")
        evidence_file.write(f"# {datetime.now(UTC):%Y-%m-%d %H:%M} UTC, commit {commit}\n\n")

    def __exit__(self, *_) -> None:
        global evidence_file
        evidence_file.close()
        evidence_file = self.previous


COMMANDS = {
    f.__name__: f
    for f in (
        check,
        test,
        compose,
        scan,
        up,
        down,
        release,
        promote,
        rollback,
        publish,
        status,
        backup,
        restore,
        rotate,
        load,
        drill,
    )
}
COMMANDS["env"] = dotenv
CLUSTER_FREE = {"env", "check", "test", "compose", "scan", "up", "down"}


def main() -> int:
    name, *arguments = sys.argv[1:] or ["help"]
    if name == "k":
        connect()
        return subprocess.call(["kubectl", *arguments])
    if name not in COMMANDS:
        print(__doc__)
        return 0 if name in ("help", "--help") else 2
    if name not in CLUSTER_FREE:
        if not cluster_exists():
            print("Nincs futó labor. Indítás: sh dev up", file=sys.stderr)
            return 2
        connect()
    if name in ("rollback", "backup", "restore", "load") and arguments[:1] not in (
        ["staging"],
        ["production"],
    ):
        print(f"Használat: sh dev {name} staging|production", file=sys.stderr)
        return 2
    if name == "drill" and (not arguments or arguments[0] not in [*DRILLS, "all"]):
        print(f"Használat: sh dev drill {'|'.join([*DRILLS, 'all'])}", file=sys.stderr)
        return 2
    try:
        with recording(name):
            COMMANDS[name](*arguments)
    except LabError as error:
        print(f"\nHIBA: {error}", file=sys.stderr)
        return 1
    finally:
        # Linuxon a root tulajdonú kimenet ne zavarja a felhasználót.
        if owner := os.environ.get("HOST_OWNER"):
            subprocess.run(["chown", "-R", owner, LOCAL], check=False, stderr=subprocess.DEVNULL)
    return 0


if __name__ == "__main__":
    sys.exit(main())
