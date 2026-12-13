# Üzemeltetés

Minden parancs a repository gyökeréből fut. `sh dev k ...` a labor `kubectl`-je.

## Kiadás, előléptetés, visszaállítás

```sh
sh dev release              # a HEAD commit: építés, kapu, registry, Git, staging, e2e
sh dev promote              # a stagingen futó image-ek productionre
sh dev rollback production  # az utolsó kiadás git revertje, majd e2e
sh dev publish              # csak konfiguráció változott (deploy/)
sh dev status
```

A labor a nem commitolt módosításokat figyelmeztetéssel kihagyja.

**GitHubon:** a `main` ágra kerülő változás a teljes CI után automatikusan megjelenik a staging `release.yaml`
fájljában. Az előléptetés az *Actions → Előléptetés productionre* gombbal indul. A visszaállítás
`git revert <kiadási commit>` és push; a csak `release.yaml` fájlt érintő commit nem indít új kiadást.

**Mi történik hibás kiadáskor?** Az új backend nem lesz kész, ezért a régi marad forgalomban, az új felület ki sem
kerül, és az előléptetés is elutasítja. Az Argo CD legfeljebb 3 percig vár a hibás példányra; a `sh dev rollback` ezt a
várakozást megszakítja, hogy a revert azonnal érvényesüljön. Mérés: [drill-badrelease.txt](../evidence/drill-badrelease.txt).

<a id="mentes"></a>
## Mentés és visszaállítás

Mentés készül ütemezve, minden kiadás migrációja előtt, és kézzel (`sh dev backup <környezet>`). A mentés ideiglenes
névre íródik, a tartalomjegyzékét ellenőrizzük, és csak utána kapja meg a végleges nevét. Üres adatbázisról nem készül
mentés, hogy egy adatvesztés ne szoríthassa ki a jó mentéseket.

**Visszaállítás a legfrissebb mentésből:**

```sh
sh dev restore staging
```

1. A parancs a chartban lévő, felfüggesztett `restore` CronJobból indít Jobot.
2. A visszaállítás egyetlen tranzakció. Ha hibázik, minden marad, ahogy volt.
3. A séma is visszaáll, ezért a backend újraindítás nélkül kész állapotba kerül.
4. Ellenőrzés: a parancs kiírja az ügyfelek és tranzakciók számát, és megvárja a `/readyz` választ.

**Régebbi mentésből:**

```sh
sh dev k create job regi --from=cronjob/restore -n netbank-staging --dry-run=client -o yaml > .local/regi.yaml
# .local/regi.yaml: a BACKUP_FILE értéke legyen például /backup/netbank-20261213T124422Z.dump
sh dev k apply -f /work/.local/regi.yaml
```

A mentések neve a mentés naplójában látszik: `sh dev k logs job/<név> -n <névtér>`.

**Próba teljes kötetvesztéssel** (`sh dev drill restore`): a StatefulSet üres adatbázist indít, a backend helyesen nem
jelenti magát késznek, majd a visszaállítás után az egyenleg megegyezik a mentéskorival.

| | Cél | Mért |
|---|---|---|
| RPO (adatvesztés) | production: 30 perc, staging: 6 óra | a mentés utáni utalás elveszett, ahogy várható |
| RTO (helyreállás) | 15 perc | [drill-restore.txt](../evidence/drill-restore.txt); az emberi reakcióidő nincs benne |

Egy valódi banknál a 30 perces adatvesztés nem lenne elfogadható: ott folyamatos WAL-archiválás és replika kellene.

Ha nincs sikeres ütemezett mentés (`BackupTooOld`): `sh dev k get jobs -n <névtér>`, majd
`sh dev k logs job/<név> -n <névtér>`, végül kézi mentés.

## Riasztások

<a id="api-hibak"></a>
### API-hibák

1. Grafana: melyik állapotkód, mióta, és a *Futó verziók* táblában volt-e épp kiadás.
2. Ha a hiba kiadással kezdődött: `sh dev rollback <környezet>`, és csak utána elemzés.
3. Ha nem: *Figyelmeztetések és hibák* panel, majd `request_id` alapján a teljes kérés.
4. Nincs kész példány: `sh dev k describe pod -l app=backend -n <névtér>`.

Megszakadt utalás után az ügyfél nyugodtan megismételheti a küldést, amíg nem módosítja az űrlapot: ugyanaz a kérés
ugyanazzal a kulccsal megy, ezért nem terhel kétszer.

<a id="adatbazis"></a>
### Adatbázis

A backend ilyenkor nem kész, és nem indul újra feleslegesen.

1. `sh dev k get pod db-0 -n <névtér>` és `sh dev k logs db-0 -n <névtér>`.
2. Ha a Pod hiányzik, az Argo CD és a StatefulSet visszahozza.
3. Ha az adat sérült vagy elveszett: visszaállítás mentésből.

<a id="elavult-arfolyam"></a>
### Elavult árfolyam

Az azonos devizájú utalások mennek, az átváltással járók érthető hibaüzenetet kapnak, és nem mozdul pénz.

1. A naplóban az `exchange rate refresh failed` sor mutatja az okot.
2. A laborban: `sh dev k get pods -l app=rates -n <névtér>`. Ha nullára van állítva, a hiba a Gitben van: revert.
3. Valódi szolgáltatónál: lejárt kulcs vagy kimerült keret. Új kulcs a `rates` Secretbe, majd
   `sh dev k rollout restart deployment/backend -n <névtér>`.
4. Javítás után a következő ütemezett frissítés magától helyreállítja a működést.

Átmenetileg a `rates.maxAge` is növelhető, de ezzel a bank régi árfolyamon vált: üzleti döntés, nem üzemeltetési.

<a id="hianyzo-metrikak"></a>
### Hiányzó metrikák

Prometheus → *Status → Target health*. Ha a példány fut, de nem látszik, a NetworkPolicy vagy a `metrics` nevű port
hiányzik.

<a id="hozzaferes"></a>
## Hozzáférés és titokcsere

```sh
sh dev k get secret app -n netbank-staging -o jsonpath='{.data.admin-password}' | base64 -d   # admin@netbank.test
sh dev k get secret app -n netbank-staging -o jsonpath='{.data.demo-password}' | base64 -d    # kitalált ügyfelek
sh dev k get secret argocd-initial-admin-secret -n argocd -o jsonpath='{.data.password}' | base64 -d
sh dev k get secret grafana-admin -n monitoring -o jsonpath='{.data.password}' | base64 -d
```

Minden titok cseréje: az `infra/variables.tf` fájlban a `secret_revision` növelése, commit, majd `sh dev rotate`. A
parancs a Secretek után az adatbázis-szerepkör jelszavát is átírja, újraindítja a példányokat (ezek beállítják az új
admin- és próbajelszót), és lefuttatja az e2e-próbát. A JWT-kulcs cseréje miatt mindenkinek újra be kell lépnie.
Mérés: [rotate.txt](../evidence/rotate.txt).
