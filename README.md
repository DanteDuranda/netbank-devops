# Netbank

Többszerepkörös netbank DevOps-környezettel. Az ügyfél regisztrál, jóváhagyás után számlát nyit, utal és devizát
vált; az admin kezeli az ügyfeleket és a számlacsomagokat. Angular felület, Spring Boot backend és PostgreSQL két
elkülönített Kubernetes-környezetben (staging és production). A kívánt állapotot Git tárolja, az Argo CD tartja fenn.

Az alkalmazás a korábbi, Programrendszerek fejlesztése kurzusra készült projektem. Ebben a projektmunkában került
köré a teljes DevOps-rész, és közben a pénzmozgás hibái is javítva lettek
([mi változott](docs/dontesek.md#meglévő-alkalmazás-továbbfejlesztése)).

![Az ügyfél számlái](evidence/img/felulet.png)

## Indítás tiszta gépen

Kell: **Docker** (Compose v2) és egy POSIX shell (Linux, macOS, WSL2 vagy Git Bash). Minden más eszköz rögzített
verzióval egy konténerben fut. A laborhoz kb. 6 GB szabad memória és 10 GB lemez kell.

**Csak az alkalmazás, pár perc:**

```sh
sh dev env                          # .env véletlen jelszavakkal
docker compose up --build --wait
```

Felület: <http://127.0.0.1:8000>. Belépés kitalált ügyfélként (`judit@demo.netbank.test`) vagy adminként
(`admin@netbank.test`), a jelszavak a `.env` fájlban vannak. Leállítás az adatokkal együtt: `docker compose down --volumes`.

**Teljes Kubernetes-labor, kb. 7 perc:**

```sh
sh dev up          # klaszter, OpenTofu, Argo CD, monitoring, első kiadás, e2e-próba
sh dev drill all   # hat helyreállítási és biztonsági próba
sh dev down        # minden törlése
```

| Cím | Mi ez |
|---|---|
| <http://127.0.0.1:8280> | staging |
| <http://127.0.0.1:8281> | production |
| <http://127.0.0.1:8282> | Grafana (olvasás bejelentkezés nélkül) |
| <http://127.0.0.1:8283> | Argo CD |
| <http://127.0.0.1:8284> | Prometheus |

A labor jelszavai: [üzemeltetés](docs/uzemeltetes.md#hozzaferes). A `sh dev` paraméter nélkül kiírja az összes
parancsot. A CI ezek közül
a `check`, `test`, `compose`, `scan`, `up` és `drill all` parancsot futtatja.

## Felhasználói folyamatok

Az 1–3. folyamatot automatikus próba igazolja a Compose-, a staging- és a production-környezetben is
([e2e/test_flows.py](e2e/test_flows.py)). A próbák az API-t hívják a felület nginxén át, böngészőt nem vezérelnek.

1. **Regisztrációtól a számláig.** Regisztráció → admin jóváhagyja → belépés → számlanyitás → az első jóváírás
   megjelenik a számlatörténetben.
2. **Utalás biztonságos ismétléssel.** Ha a válasz elvész, az ügyfél újra elküldi: a rendszer felismeri az ismétlést,
   és nem terhel kétszer. A díj a számlacsomag szerint számolódik.
3. **Devizaváltás saját számlák között,** tárolt árfolyammal.
4. **Hiba és helyreállás: kiesik az árfolyam-szolgáltató.** Amíg a tárolt árfolyam friss, az ügyfél semmit nem vesz
   észre. Utána az átváltás érthető hibaüzenettel áll, pénz nem mozdul, a forintutalás tovább működik. A szolgáltató
   visszatérte után magától helyreáll. Próba: `sh dev compose` és `sh dev drill rates`.

## Hol található, ami az értékeléshez kell

| Terület | Megvalósítás | Bizonyíték |
|---|---|---|
| Rendszer, architektúra | [architektúra](docs/architektura.md), [döntések](docs/dontesek.md), [funkciók és API](docs/alkalmazas.md) | [párhuzamossági tesztek](backend/src/test/java/com/danteduranda/backend/TransferTests.java) |
| Helyi környezet | `compose.yaml`, `dev`, `tooling/` | [tiszta klónból indítás](evidence/up.txt) |
| Tesztek, CI | `backend/src/test`, `frontend/**/*.spec.ts`, `e2e/`, [ci.yml](.github/workflows/ci.yml) | [test.txt](evidence/test.txt), [compose.txt](evidence/compose.txt) |
| Artifact, biztonság, SBOM, titkok | `*/Dockerfile`, `sh dev scan`, [döntések](docs/dontesek.md#titkok) | [scan.txt](evidence/scan.txt), SBOM: [backend](evidence/backend.sbom.cdx.json), [frontend](evidence/frontend.sbom.cdx.json), [isolation](evidence/drill-isolation.txt) |
| Telepítés, környezetek, rollback | `deploy/chart`, `deploy/envs` | [badrelease](evidence/drill-badrelease.txt), [release](evidence/release.txt), [promote](evidence/promote.txt), [rollback](evidence/rollback.txt) |
| CD/GitOps | `deploy/argocd`, [promote.yml](.github/workflows/promote.yml) | [drift](evidence/drill-drift.txt), [állapot-történet](evidence/gitops-log.txt) |
| IaC, konfigurációkezelés | `infra/`, [döntések](docs/dontesek.md#iac) | [up.txt](evidence/up.txt) |
| Megfigyelhetőség | `deploy/monitoring`, [SLI/SLO](docs/megfigyelhetoseg.md) | [rates](evidence/drill-rates.txt), [load](evidence/load.txt) |
| Helyreállítás | [üzemeltetés](docs/uzemeltetes.md) | [restore](evidence/drill-restore.txt), [crash](evidence/drill-crash.txt) |
| AI-használat | [docs/ai-hasznalat.md](docs/ai-hasznalat.md) | a hivatkozott próbák |

## Könyvtárak

```text
backend/           Spring Boot: API, üzleti szabályok, Flyway-migrációk, tesztek
frontend/          Angular-felület és az azt kiszolgáló nginx beállítása
e2e/               kívülről, HTTP-n végzett próbák bármelyik futó környezethez
deploy/chart       egy környezet teljes leírása (Helm)
deploy/envs        környezeti eltérések (values.yaml) és a kiadott verzió (release.yaml)
deploy/argocd      Argo CD-projekt és Applicationök
deploy/monitoring  Prometheus, Loki, Alloy, Grafana, SLO-szabályok és tesztjeik
infra/             OpenTofu: névterek, kvóták, titkok, Argo CD
tooling/           eszközkonténer, laborvezérlő (lab.py), kind-konfiguráció
docs/, evidence/   dokumentáció és mért eredmények
```

## Ismert korlátok

- Egycsomópontos helyi klaszter: a csomópont kiesését nem éli túl, és a mentés is ugyanazon a gépen van. Éles üzemben
  a mentésnek másik helyre kellene kerülnie.
- HTTPS nincs, a portok ezért csak a `127.0.0.1` címen érhetők el. Nyilvános eléréshez TLS-végpont és a belépési
  próbálkozások korlátozása is kellene.
- A próbákhoz kitalált ügyfelek a „production” környezetben is szerepelnek. Valódi üzemben ez kikapcsolt beállítás
  lenne (`demoData: false`).
- Az SLO-k célértékek. A mért adatok rövid, mesterséges terhelésből származnak, nem 30 napos üzemből.
- A riasztások a Prometheusban és a Grafanában láthatók. Értesítést (Alertmanager) nem küldenek.
- Ez oktatási projekt: valódi pénzhez és személyes adathoz nem használható.
