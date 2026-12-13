# Megfigyelhetőség

## SLI és SLO

| SLI | Mérés | SLO (30 nap) | Miért ennyi |
|---|---|---|---|
| Elérhetőség | az `/api/*` kérések nem 5xx aránya | 99,5% | havi kb. 3,6 óra kiesésnek felel meg; egycsomópontos rendszertől több nem ígérhető |
| Késleltetés | 300 ms-on belüli `/api/*` válaszok aránya | 95% | e fölött a felület már érezhetően akad |
| Utalás | nem árfolyamhiány miatt elutasított utalások aránya | 99% | az árfolyam külső függés, ezt külön kell látni |

Amit szándékosan így számolunk:

- Az **ügyfél hibájából elutasított utalás jó esemény** (például nincs fedezet): pontos választ kapott.
- A **4xx nem hiba** a szolgáltatás szempontjából, a health végpontok pedig nem számítanak forgalomnak.
- **Forgalom nélkül nincs érték**, nem pedig 100%. A szabályok ilyenkor `NaN`-t adnak, a dashboard „nincs forgalom”
  feliratot mutat.
- A példányok kéréseit összegezzük, nem az arányaikat átlagoljuk.
- Az **utalási számlálók induláskor 0-val jelennek meg**. Enélkül a Prometheus az első hibát nem látta növekedésnek, és
  a mutató 100%-ot írt. Az általános HTTP-számlálónál ez nem oldható meg, ezért ott egy új példány legelső 5xx válasza
  kimaradhat az arányból.

A számolási szabályokat teszt rögzíti: [rules.test.yml](../deploy/monitoring/files/rules.test.yml).

## Mért eredmények

150 mp mesterséges terhelés a productionön, 4 párhuzamos klienssel, minden tizedik kérés utalás. Az aktuális számok:
[evidence/load.txt](../evidence/load.txt).

![Production terhelés alatt](../evidence/img/dashboard-production.png)

A staging képén a próbák nyoma látszik: az árfolyam kora a leállított szolgáltató miatt átlépi a megengedett határt,
és megjelennek az elutasított utalások.

![Staging a próbák alatt](../evidence/img/dashboard-staging.png)

## Riasztások

| Riasztás | Feltétel | Miért kell |
|---|---|---|
| `ApiErrorBudgetFastBurn` | 5 perces és 1 órás hibaarány is > 7,2% | 14,4× ütem: 1 óra alatt a havi hibakeret 2%-a fogy el |
| `ApiErrorBudgetSlowBurn` | 30 perces és 6 órás hibaarány is > 3% | lassabb, de tartós romlás |
| `ServiceUnavailable` | nincs kész backend- vagy frontend-példány | ha a kérés el sem jut a backendig, az SLI vak |
| `DatabaseDown` | egyik backend-példány sem éri el | a közös ok, nem a következmény |
| `ExchangeRatesAging` | az árfolyam kora a megengedett felénél tart | figyelmeztet, amíg az ügyfél még semmit nem vesz észre |
| `ExchangeRatesStale` | az árfolyam túl régi, vagy nincs | a devizás utalás áll; a healthcheck ezt nem mutatja |
| `TelemetryMissing` | kevesebb mért példány, mint amennyi kellene | a felderítésből eltűnt példányról nem lenne `up=0` |
| `BackupTooOld` | 8 órája nincs sikeres ütemezett mentés | a rossz mentés csak visszaállításkor derülne ki |

A két időablak azt adja, hogy egy rövid tüske nem riaszt, a megszűnt hiba pedig gyorsan elnémul. A teendők
riasztásonként: [üzemeltetés](uzemeltetes.md).

## Metrikák és naplók

- Az árfolyam kora az adatbázisból számolódik, ezért minden példány ugyanazt mutatja.
- A metrikacímkékben útvonalsablon van (`/api/accounts/detailed/{accountNumber}`), nem nyers URL, így a sorozatok
  száma korlátos, és számlaszám sem kerül a metrikákba.
- A metrikák a belső 8081-es porton érhetők el. A Service nem teszi ki őket, és a NetworkPolicy csak a monitoring
  névtérből engedi a lekérésüket.
- A backend minden naplósora egysoros JSON. A `request_id`-t az nginx adja, a válasz `X-Request-ID` fejléce is
  tartalmazza, és a kérés minden sorában benne van:

  ```logql
  {namespace="netbank-production", app="backend"} | json | request_id="<azonosító>"
  ```
- Jelszó, token, API-kulcs, számlaszám és összeg szándékosan nem kerül a saját naplósorokba.
- Megőrzés: metrika 15 nap, napló 72 óra.

Elosztott nyomkövetés nincs. Egyetlen backend van, a `request_id` elég az összekötéshez.
