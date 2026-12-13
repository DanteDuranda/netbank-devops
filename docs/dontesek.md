# Döntések

Minden pont: mit választottam, mi volt az alternatíva, és mi az ára.

## Meglévő alkalmazás továbbfejlesztése

Az alap a korábbi, Programrendszerek fejlesztése kurzusra készült netbankom. Egy valódi, több szerepkörös rendszeren
több üzemeltetési kérdés merül fel, mint egy erre a célra írt mintaalkalmazáson.
**Ára:** előbb a hibáit kellett megtalálni és javítani. Mi változott:

| Az eredeti állapot (mérve) | Javítás |
|---|---|
| 100 párhuzamos, egyenként 10 Ft-os utalás mind 200-as választ adott, de 1000 Ft helyett csak 110 Ft érkezett meg | zárolás rögzített sorrendben; `TransferTests` |
| Bármely ügyfél lekérhette más számlájának egyenlegét | tulajdonos-ellenőrzés; `AccessTests` |
| 10 párhuzamos számlanyitásból 9 hibára futott | számlaszám adatbázis-szekvenciából |
| API-kulcs és két JWT-aláíró kulcs a forráskódban | kötelező környezeti változók, alapérték nélkül |
| Valódi e-mail-címek és közös jelszó a mintaadatokban | kitalált ügyfelek, generált jelszó |
| A séma Hibernate `ddl-auto` és SQL-dump keveréke | Flyway-migrációk |
| Minden devizás utalás a külső szolgáltatót hívta | ütemezett frissítés, tárolt árfolyam, korlátozott kor |
| A frontend generált tesztjei le sem fordultak | viselkedést ellenőrző tesztek |

## Monolit backend, külön frontend-image

**Alternatíva:** az Angular-fájlokat is a Spring Boot szolgálja ki. A külön nginx-image miatt a két rész külön
skálázható, és a backend nem érhető el közvetlenül. Mikroszolgáltatásokra bontani nem érdemes: az utalásnak egyetlen
adatbázis-tranzakcióban kell maradnia. **Ára:** két image-et kell együtt kiadni, ezért a `release.yaml` mindkettőt rögzíti.
A felület csak a kész backend után frissül, így hibás backendhez nem kerül ki új felület.

## Árfolyam: tárolt érték, helyettesítő szolgáltató

Az eredeti ExchangeRate-API kulcsot igényel, ezért tiszta gépen titok nélkül nem lenne reprodukálható a rendszer. A
labor és a Compose ezért ugyanazt a válaszformátumot adó, rögzített árfolyamú nginx-et használ, amely le is állítható.
A valódi szolgáltatóra a chartban `rates.stub: false` és egy `rates` nevű Secret vált át.
**Ára:** a valódi szolgáltatóval a teljes lánc itt nincs kipróbálva, csak a kliens formátumkezelése.

## Migráció induláskor

**Alternatíva:** külön migrációs Job. A Flyway adatbázis-zárral gondoskodik róla, hogy egyszerre induló példányokból
csak egy migráljon, így nem kell külön image-belépési pont. A migráció csak bővíthet, ezért az előző verzió az új
sémán is fut, és a visszaállításhoz nem kell sémát visszavonni. A lefuttatott migráció módosítását a Flyway
ellenőrzőösszege tiltja. **Ára:** hosszú migráció meghosszabbítaná az indulást.

## Rögzített verziók, digest a telepítésben

Az alapképek, az eszközök és a kiadott image-ek digesttel, a csomagok `package-lock.json` fájllal és rögzített
Maven-verziókkal vannak megadva. A chart el is utasítja a digest nélküli image-et. Egy tag később mást jelenthet, a
digest nem. **Ára:** a frissítés nem automatikus, ezt a Dependabot PR-jai kezelik.

## Sérülékenységi kapu

A javítható HIGH és CRITICAL találat megállítja a kiadást. A javítás nélkülieket nem blokkoljuk, mert nincs rájuk
teendő, de a teljes lista a CI artifactjai közt megmarad. Kivételt a `.trivyignore.yaml` fájlban, verziókövetve
lehetne felvenni; jelenleg nincs.

<a id="titkok"></a>
## Titkok

Gitben nincs titok. Az adatbázis-jelszót, a két JWT-kulcsot, az admin- és a próbaügyfél-jelszót az OpenTofu
`ephemeral` erőforrása generálja, és write-only mezőn át írja a Kubernetes Secretbe, ezért a tervben és a state-ben
sem szerepel. A `sh dev drill isolation` ezt ellenőrzi is.

**Alternatíva:** Sealed Secrets vagy SOPS. Ezekhez olyan visszafejtő kulcs kellene, amelyet minden új klaszternek át
kell adni, vagyis tiszta gépen egy titok átadása nélkül nem lehetne reprodukálni a rendszert. Itt a jelszavaknak
nincs külső jelentésük, ezért minden klaszter sajátot kap.

További rétegek: az Argo CD-projekt elutasítja a Gitből érkező Secretet, a gitleaks a teljes történetet vizsgálja, és
az alkalmazás hiányzó vagy rövid titokkal el sem indul. A repository új történettel indult, mert az eredeti projekt
történetében hozzáférési adat volt. **Ára:** a Secret az etcd-ben alapértelmezés szerint csak base64-kódolt; éles
fürtön titkosítani kellene.

<a id="iac"></a>
## OpenTofu és Argo CD határa

| Réteg | Eszköz | Mit kezel |
|---|---|---|
| gép | `tooling/kind.yaml` | klaszter, portok |
| alap | OpenTofu | névterek, kvóták, titkok, Argo CD, a gyökér-Application |
| tartalom | Argo CD | minden más |

Egy erőforrásnak egy gazdája van. Ha a Deploymentet az OpenTofu is kezelné, a két eszköz egymás módosításait írná
felül. Az OpenTofu azt hozza létre, aminek a GitOps előtt léteznie kell.

**Konfigurációkezelés Ansible nélkül.** Az Ansible tartósan élő, módosítható gépekhez való, ilyen itt nincs. Az
elvárt képességeket így teljesíti a rendszer:

| Képesség | Megoldás | Ellenőrzés |
|---|---|---|
| környezetenként eltérő, verziókövetett beállítás | `deploy/envs/*/values.yaml` | `sh dev check` rendereli mindkettőt |
| idempotens alkalmazás | szerveroldali apply | `sh dev up` ismételve |
| eltérés javítása | Argo CD self-heal | `sh dev drill drift` |
| hibás beállítás megállítása | séma-ellenőrzés, majd readiness | `sh dev drill badrelease` |

**State:** helyi fájl a `.local/` alatt, mert a klaszterrel együtt jön létre és törlődik. Csapatban zárolható távoli
backend kellene.

## Helm a telepítéshez

**Alternatíva:** Kustomize. A két környezet szerkezete azonos, csak néhány értékben tér el, és a kiadásnak egyetlen
kis fájlt (`release.yaml`) kell átírnia. Így a `git log` egy környezet kiadási története, a `git revert` pedig a
visszaállítás.

## Saját, kis monitoring-chart

**Alternatíva:** kube-prometheus-stack. Az több tucat szabályt, operátort és CRD-t hozna, amelyeknek itt nincs
szerepe. A naplógyűjtő a Kubernetes API-t használja, ezért nem kell neki hozzáférés a csomópont fájljaihoz.
**Ára:** a node-szintű metrikák hiányoznak.

## Automatikus szinkron productionön is

A production kapuja a Git-commit: az előléptetés (`sh dev promote`, GitHubon a kézzel indított *Előléptetés
productionre* workflow). Ha a szinkront is kézzel kellene indítani, a Git és a klaszter hosszan eltérhetne. A labor
előléptetése elutasítja a nem egészséges staginget, és ugyanazokat a digesteket viszi tovább, új image nem készül.
