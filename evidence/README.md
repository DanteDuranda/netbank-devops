# Bizonyítékok

A szöveges fájlokat a `sh dev <parancs>` írta (`.local/evidence/`); csak a terminál színkódjait vettem ki belőlük. A
fejlécük tartalmazza a parancsot, az időpontot és a commitot. Az időpontok UTC-ben értendők. Kivétel a
`gitops-log.txt`, amely a labor Git-szerverének `git log` kimenete.

**Tiszta környezet:** a futás új könyvtárba készült friss klónból indult, a korábbi labor, a kötetek és az
eszköz-gyorsítótár törlése után. A Docker image-gyorsítótára megmaradt. Az árfolyam-próbát egy javítás után, az 1.0.2-es
verzióval megismételtem, ezért annak fejlécében későbbi commit áll. A
jelszócserét is később, már futó laboron próbáltam.

**GitHub Actions:** a `check`, `test`, `compose`, `scan`, `up` és `drill all` üres gépen is lefutott, utána a kiadás a
GHCR-be és a staging `release.yaml` fájlba:
[49157887095](https://github.com/DanteDuranda/netbank-devops/actions/runs/49157887095). Az első három futás ugyanazon a
Maven-letöltésen bukott el; a harmadik naplója mutatta meg az okot (429, korlátozás). A javítást az [AI-használat](../docs/ai-hasznalat.md) írja le.
A terhelést, a jelszócserét és a GitHubos előléptetést ott nem futtattam.

| Fájl | Mit igazol |
|---|---|
| [check.txt](check.txt) | lint, titokkeresés, manifestek, riasztási szabályok, OpenTofu, workflow-k |
| [test.txt](test.txt) | backend-tesztek valódi PostgreSQL-lel, lefedettségi küszöb, frontend-tesztek |
| [compose.txt](compose.txt) | felhasználói folyamatok és az árfolyam-szolgáltató kiesése a Compose-környezetben |
| [scan.txt](scan.txt), SBOM: [backend](backend.sbom.cdx.json), [frontend](frontend.sbom.cdx.json) | sérülékenységi kapu és CycloneDX SBOM |
| [up.txt](up.txt) | teljes telepítés a nulláról, e2e mindkét környezetben |
| [release.txt](release.txt), [promote.txt](promote.txt), [rollback.txt](rollback.txt) | verzióváltás, előléptetés és visszaállítás |
| [gitops-log.txt](gitops-log.txt) | a kívánt állapot Git-története a próbák után |
| [drill-isolation.txt](drill-isolation.txt) | környezetek elkülönítése, jogosultságok, titkok |
| [drill-crash.txt](drill-crash.txt) | a backend SIGKILL-je utalások közben: pénz nem vész el |
| [drill-drift.txt](drill-drift.txt) | kézi módosítás automatikus visszaállítása |
| [drill-badrelease.txt](drill-badrelease.txt) | összeomló kiadás folyamatos forgalom alatt, majd revert |
| [drill-restore.txt](drill-restore.txt) | teljes kötetvesztés és visszaállítás, RPO, RTO |
| [drill-rates.txt](drill-rates.txt) | árfolyam-kiesés, élő riasztás, korlátozott működés, helyreállás |
| [rotate.txt](rotate.txt) | minden titok cseréje, utána e2e mindkét környezetben |
| [load.txt](load.txt) | terhelés és a mért SLI-k |

## Képek

| Kép | Mit mutat |
|---|---|
| [felulet.png](img/felulet.png), [utalas.png](img/utalas.png) | a felület a Compose-környezetben, devizás utalás után |
| [dashboard-production.png](img/dashboard-production.png) | production a terhelés alatt |
| [dashboard-staging.png](img/dashboard-staging.png) | staging a próbák után |
