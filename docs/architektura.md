# Architektúra

```mermaid
flowchart LR
  U[Ügyfél böngészője] --> F[frontend<br/>nginx + Angular]
  F -->|/api| B[backend<br/>Spring Boot]
  B --> DB[(PostgreSQL)]
  B -->|ütemezve, 30 percenként| R[Árfolyam-szolgáltató<br/>a laborban helyettesítő]
  M[Mentés<br/>CronJob] --> DB
  M --> V[(Mentéskötet)]
  P[Prometheus] -->|8081| B
  A[Alloy] -->|naplók| L[Loki]
  G[Grafana] --> P & L
```

A felület és az API egy címen van: az nginx a `/api` kéréseket továbbítja a backendnek. Így nem kell CORS, és a
backend kívülről közvetlenül nem érhető el. Az alkalmazás funkciói és végpontjai: [alkalmazas.md](alkalmazas.md).

## Egy utalás útja

```mermaid
sequenceDiagram
  participant K as Felület
  participant B as Backend
  participant DB as PostgreSQL
  K->>B: utalás + Idempotency-Key
  B->>DB: mindkét számla zárolása, számlaszám szerinti sorrendben
  B->>DB: volt már ilyen kulcs?
  alt már végrehajtva
    B-->>K: 200, az eredeti utalás
  else devizaváltás kell, de nincs friss árfolyam
    B-->>K: 503, pénz nem mozdul
  else rendben
    B->>DB: terhelés, jóváírás és tranzakciósor egy tranzakcióban
    B-->>K: 200
  end
```

Öt szabály védi a pénzt:

1. **Zárolás.** A két számla sorát `SELECT … FOR UPDATE` zárolja, ezért két egyidejű utalás nem írja felül egymás
   egyenlegét. A rögzített sorrend miatt két ellentétes irányú utalás nem várhat egymásra örökké.
2. **Egy tranzakció.** A terhelés, a jóváírás és a naplósor együtt érvényesül, vagy egyik sem.
3. **Ismétlési kulcs.** A felület minden utaláshoz kulcsot küld. Ha a válasz elveszett, ugyanazzal a kulccsal
   ismétel, és nem terhel kétszer. Más tartalom ugyanazzal a kulccsal 409-es hiba.
4. **Friss árfolyam vagy semmi.** Az utalás csak az adatbázisban tárolt árfolyamot használja, külső szolgáltatóra
   nem vár. Ha a tárolt árfolyam túl régi, a rendszer elutasítja az átváltást. Az azonos devizájú utalás közben is megy.
5. **Adatbázis-korlát.** Az egyenleg negatív értékét az adatbázis is elutasítja, ha a kód hibázna.

## Környezetek

| | staging | production |
|---|---|---|
| névtér | `netbank-staging` | `netbank-production` |
| backend / frontend példány | 1 / 1 | 2 / 2 |
| árfolyam frissítése / legnagyobb kora | 10 mp / 60 mp, hogy a kiesés percek alatt kipróbálható legyen | 30 perc / 12 óra |
| ütemezett mentés | 6 óránként | 30 percenként |
| adatbázis, kötetek, titkok | saját | saját |

Az elkülönítést névtér, erőforráskvóta, NetworkPolicy (alapból minden tiltott), `restricted` Pod-biztonsági szint és
külön véletlen titkok adják. Ugyanaz a fürt futtatja mindkettőt. Éles üzemben a productionnek külön fürt kellene.

## Kiadás

```mermaid
flowchart LR
  C[Commit] --> T[Ellenőrzések és tesztek] --> I[Két image] --> S{Sérülékenységi<br/>kapu, SBOM} --> R[(Registry<br/>digest)]
  R --> GS[Git: staging<br/>release.yaml] --> AS[Argo CD] --> E[e2e a stagingen]
  E -->|előléptetés, ugyanazok a digestek| GP[Git: production<br/>release.yaml] --> AP[Argo CD]
```

A backend és a frontend egy verzióként, együtt kerül ki. Egy környezet szinkronja hullámokban halad, és egy hullám
csak az előző sikere után indul: adatbázis → mentés → backend (induláskor migrál) → frontend.

A folyamat két helyen fut, azonos charttal:

- **Labor** (`sh dev`): helyi registry, és a klaszter melletti Git-szerver. Nem kell hozzá GitHub-fiók vagy token,
  így bárki reprodukálhatja.
- **GitHub**: a `main` ágon a CI a GHCR-be tölt, és a `deploy/envs/staging/release.yaml` fájlt commitolja. Argo CD-t
  ehhez így lehet kötni: `GITOPS_REPO_URL=https://github.com/<tulajdonos>/<repo>.git sh dev up`. Ehhez nyilvános
  repository és package kell, és már kiadott verzió mindkét környezetben. Ezt az összekötést nem próbáltam ki.
