# Az alkalmazás: funkciók és API

Ez a leírás a korábbi, Programrendszerek fejlesztése kurzusra készült projekt saját dokumentációjából származik,
a projektmunkában történt változásokkal frissítve. A DevOps-részek leírása: [architektura.md](architektura.md).

## 1. Technológiai stack

### Backend

| Eszkoz | Indok                                                                       |
|----|----------------------------------------------------------------------------------------------|
| **Java 17** | LTS, tanulmányok során, egyéb projektekben sokat használtam és jól megy a Spring Boottal.    |
| **Spring Boot 4** | web, JPA, security egy csomagban és elég ismert a piacon.                                    |
| **Spring Data JPA + Hibernate** | Táblák <=> Java osztályok, egyszerűbb CRUD és tranzakciók, mint plain SQL-lel mindent.       |
| **Spring Security** | Bejelentkezés, jogosultságok - ezt nem érdemes nulláról megírni egy ilyen rovid projekthez   |
| **JWT (JJWT)** | A backend tokennel azonosítja a usert.                                                       |
| **PostgreSQL** | Megbízható, robosztus adatbázis rendszer. - Dockerben könnyen setupolható, relációs adatmodell. |
| **Maven** | Leggyakrabban használt, már ismert számomra.                                                 |
| **Lombok** | getter/setter nem kell megírni, ettol sok boilerplate-tol megszabadulunk.                    |
| **Springdoc (Swagger)** | Látszik, milyen végpontjaink vannak - Konnyu és gyors tesztelés.<br/>                             |
| **ExchangeRate-API** (`https://v6.exchangerate-api.com`) | Árfolyam lekérdezés deviza átváltás támogatásához (`rates` csomag); a labor és a tesztek helyettesítőt használnak. |

### Frontend

| Eszkoz         | Indok                                                            |
|----------------|------------------------------------------------------------------|
| **Angular 21** | Strukturált framework: komponensek, routing, guardok.            |
| **TypeScript** | Típusosság, Angulárnál alap.                                     |
| **Chart.js**   | Statisztika / diagram – vizuálisan is látszik valami az oldalon. |
| **Leaflet**    | Térkép a fiókokhoz / időpontfoglaláshoz.                         |

## 2. Miért ezeket választottam?

**Spring + PostgreSQL:** Robosztus, kiforrott rendszert alkot, ha valami hibás, az adatbázis is jelzi. A Spring Boottal ezt gyorsan össze lehet hozni úgy, hogy a kód még olvasható marad, kevés boilerplate van jelen.

**Angular:** Szerettem volna újrafelhasználható komponenseket, melyek a paramétereik alapján máshogy jelenhetnek meg. Például a dashboard-on látható kártyák nagymértékben variálhatók. Ezeket késobbi projekteknél is tervezem használni.

**IntelliJ IDEA:** A hozzám legkozelebb álló IDE-k egyike, a Spring Boot támogatás nagyon jó, a Docker integráció is megkönnyíti a dolgokat. Az Angular fejlesztéshez is van egy külön plugin, ami szintén hasznos. Beépített Git és DataGrip a db eléréséhez. Mindkét modul ebben lett fejlesztve.

---

## 3. Funkcionális követelmények – mit csinál a program?

- **Regisztráció, bejelentkezés**, JWT-vel. **Profil** szerkesztés.
- **Szerepkörök:** sima user és **admin** (külön admin felület, védett útvonalak).
- **Számlacsomagok**, **új számla nyitása**, **számlák listája**, **részletes számlanézet** (egyenleg, IBAN, díjak, státusz).
- **Átutalás** számlák között, **tranzakciólista** (bejövő / kimenő), díjak kezelése a számla csomagja alapján.
- **Statisztika** oldal: összesítések, oszlopdiagram.
- **Tartozáskérések** (debt requests) – felhasználók közötti kérések.
- **Bankfiókok** megtekintése és **időpontfoglalás**, térképpel.
- **Admin:** függő regisztrációk jóváhagyása / elutasítása, felhasználók keresése, részletes user nézet (számlák, tranzakciók, idopontok, kérések), számla és user státusz állítás, egyenleg átmozgatás két számla kozott, tranzakciók és idopontok áttekintése, **számlacsomagok** létrehozása és ki-/bekapcsolása (nem szuntetunk megcsomagot, mert korábban létrehozott számla használhatja).
- **Nyelv:** magyar és angol szövegek (i18n) a felületen. A user a profil oldalán képes nyelvet választani, mely a db-ben mentve is lesz.

---

## 4. Nem-funkcionális követelmények – mit próbáltunk tartani?

| Téma | Mit csináltunk                                                                                                                                            |
|------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Biztonság** | Jelszavak BCrypt hash-elve, védett API végpontok, JWT ellenőrzés, admin csak jogosultsággal. A felület és az API egy eredeten van, CORS nem kell.                                |
| **Adatok** | Tranzakciók, számlaműveletek a szolgáltatásrétegben.                                                                                                      |
| **Átlátható kód** | Controller -> service -> repository szétválasztás, DTO-k, hogy ne szerializált entitások menjenek a kliens részére.                                       |
| **Futtathatóság** | Docker Compose; minden környezetfüggő beállítás környezeti változó. |
| **Használhatóság** | SPA: egy helyen marad a felhasználó, vannak védett route-ok, visszajelzés a műveletekről eredményérol.                                                    |

---
## 5. REST API-k (lista)

**Alap URL:** a felület címe, például `http://127.0.0.1:8000`. Géppel olvasható leírás: `/v3/api-docs` a backend portján.

**Megjegyzés:** A legtöbb végpont **bejelentkezés után** érhető el (JWT `Authorization: Bearer …` header). Kivételek: `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/refresh`, `POST /api/auth/logout`, és a publikus `GET /api/packages`. Az **`/api/admin/**`** utak **admin** szerepkört igényelnek.

### Üzemeltetés

| Metódus | Útvonal | Röviden |
|---------|---------|---------|
| `GET` | `/api/version` | Futó verzió és sémaverzió |
| `GET` | `/readyz` | Kész-e a backend (adatbázis és séma) |

### Autentikáció – `/api/auth`

| Metódus | Útvonal | Röviden |
|---------|---------|---------|
| `POST` | `/api/auth/login` | Bejelentkezés, access token + refresh cookie |
| `POST` | `/api/auth/register` | Regisztráció (jóváhagyásra várhat) |
| `POST` | `/api/auth/refresh` | Access token frissítés (refresh cookie) |
| `POST` | `/api/auth/logout` | Refresh cookie törlése |

### Profil, kapcsolatok, user keresés – `/api`

| Metódus | Útvonal | Röviden |
|---------|---------|---------|
| `GET` | `/api/profile` | Saját profil |
| `PUT` | `/api/profile` | Profil frissítés |
| `PUT` | `/api/profile/picture` | Profilkép (base64) |
| `GET` | `/api/users/search` | Felhasználók keresése (`email`, `phone` query) |
| `POST` | `/api/contacts` | Kapcsolat mentése |
| `GET` | `/api/contacts` | Saját kapcsolatok listája |

### Számlák – `/api/accounts`

| Metódus | Útvonal | Röviden |
|---------|---------|---------|
| `GET` | `/api/accounts/me` | Saját számlák |
| `POST` | `/api/accounts` | Új számla |
| `GET` | `/api/accounts/detailed/{accountNumber}` | Számla részletei |
| `GET` | `/api/accounts/{accountNumber}/cards` | Kártyák listája |
| `POST` | `/api/accounts/{accountNumber}/cards` | Új bankkártya |
| `PATCH` | `/api/accounts/{accountNumber}/deactivate` | Számla inaktiválása |

### Publikus csomagok – `/api/packages`

| Metódus | Útvonal | Röviden |
|---------|---------|---------|
| `GET` | `/api/packages` | Aktív számlacsomagok (új számlanyitáshoz) |

### Tranzakciók – `/api/transactions`

| Metódus | Útvonal | Röviden |
|---------|---------|---------|
| `POST` | `/api/transactions` | Átutalás létrehozása. Az opcionális `Idempotency-Key` fejléccel biztonságosan ismételhető. |
| `GET` | `/api/transactions/meAll` | Összes releváns tranzakció (`accountNumber` query opcionális) |
| `GET` | `/api/transactions/meOut` | Kimenők |
| `GET` | `/api/transactions/meIn` | Bejövők |

### Tartozáskérések – `/api/debt-requests`

| Metódus | Útvonal | Röviden |
|---------|---------|---------|
| `POST` | `/api/debt-requests` | Új kérés |
| `GET` | `/api/debt-requests/incoming` | Bejövő kérések |
| `GET` | `/api/debt-requests/outgoing` | Kimenő kérések |
| `POST` | `/api/debt-requests/{id}/accept` | Elfogadás |
| `POST` | `/api/debt-requests/{id}/decline` | Elutasítás |

### Fiókok, időpontok – `/api`

| Metódus | Útvonal | Röviden |
|---------|---------|---------|
| `GET` | `/api/branches` | Bankfiókok listája |
| `GET` | `/api/appointments/me` | Saját foglalások |
| `POST` | `/api/appointments/me` | Új foglalás |
| `DELETE` | `/api/appointments/me/{appointmentId}` | Foglalás lemondása |

### Admin – `/api/admin`

| Metódus | Útvonal | ROviden                                                |
|---------|---------|--------------------------------------------------------|
| `GET` | `/api/admin/registrations/pending` | Jóváhagyásra váró regisztrációk                        |
| `POST` | `/api/admin/registrations/{userId}/approve` | Regisztráció jóváhagyása                               |
| `DELETE` | `/api/admin/registrations/{userId}` | Regisztráció elutasítása                               |
| `GET` | `/api/admin/users` | Felhasználók keresése lapozva (`q`, `page`, `size`)    |
| `GET` | `/api/admin/users/{userId}` | Felhasználó részletei                                  |
| `PATCH` | `/api/admin/users/{userId}/status` | Felhasználói fiók státusz                              |
| `GET` | `/api/admin/transactions` | Osszes tranzakció (admin, lapozva)                     |
| `GET` | `/api/admin/appointments` | Foglalások (admin)                                     |
| `POST` | `/api/admin/users/{userId}/accounts/consolidate` | Teljes egyenleg átmozgatása két számla között          |
| `PATCH` | `/api/admin/users/{userId}/accounts/{accountNumber}/bank-status` | Számla banki státusz (pl. ACTIVE / BLOCKED / INACTIVE) |
| `GET` | `/api/admin/account-packages` | Osszes csomag (admin lista)                            |
| `POST` | `/api/admin/account-packages` | Új csomag                                              |
| `PATCH` | `/api/admin/account-packages/{id}/active` | Csomag aktív / inaktív                                 |

---

## 6. Felhasználói fiók státuszok (`UserAccountStatus`)

| Státusz            | Bejelentkezés | Megjegyzés                                                                                                            |
|--------------------|---------------|-----------------------------------------------------------------------------------------------------------------------|
| `PENDING_APPROVAL` | Nem           | Admin jóváhagyás szükséges.                                                                                           |
| `ACTIVE`           | Igen          | Teljes (nem korlátozott) banki műveletek.                                                                             |
| `RESTRICTED`       | Igen          | Olvasás / böngészés lehetséges; **új számla, utalás, kártya, tartozás kérés, időpontfoglalás** blokkolva (backenden). |
| `SUSPENDED`        | Nem           | `LockedException` bejelentkezéskor; korábbi token lejártáig JWT szűrő.                                                |
