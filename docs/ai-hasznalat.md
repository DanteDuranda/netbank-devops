# AI-használat

**Eszköz:** Claude Code (Claude Opus 5.5).

## Ki mit csinált

**Az én részem:**

- **Az alkalmazás.** A netbank a saját, korábbi kurzusprojektem; erre épül minden, ami itt van.
- **Az irány.** Először egy másik, az AI által készített mintarendszerre épült a megoldás. Én kértem, hogy helyette a
  saját projektem kapja meg a DevOps-környezetet, külön repositoryban.
- **A jóváhagyások.** A repository nyilvánossá tételéről és a gépemet érintő beavatkozásokról (a Docker és a WSL
  újraindítása) én döntöttem.
- **A számonkérés.** Beadás előtt rákérdeztem, hogy a megoldás lefedi-e a követelményeket. Az AI emiatt újra összevetette
  a kiírással, és egy túlzó állítást talált a README-ben; ez javítva lett.

**Az AI része:** a hibajavítások, a tesztek, a DevOps-konfiguráció és a dokumentáció szövege. Az ellenőrzéseket is az AI
futtatta, a saját gépemen és GitHubon. A commitok `Co-Authored-By` sora is jelzi a részvételét.

**Titkok:** az eredeti projekt forrásában volt egy árfolyam-API-kulcs és két JWT-aláíró kulcs, és az AI a forrást
olvasta, tehát ezeket láthatta. Emiatt ezek nem kerültek át ide, a repository új történettel indult, és a régi kulcsok
lecserélendők. A mostani rendszer titkait a labor helyben generálja.

**Elv:** egy javaslat attól még nem elfogadott, hogy lefut vagy zöld. Az alábbi esetekben a konkrét ellenőrzés döntött.

## Hibák, amelyeket ellenőrzés mutatott meg

| Első változat | Mi mutatta meg a hibát | Javítás |
|---|---|---|
| Az eredeti utalás: beolvas, számol, ment. Egyesével próbálva hibátlan. | 100 párhuzamos, 10 Ft-os utalás: mind 200-as válasz, de 1000 Ft helyett 110 Ft érkezett meg. | Zárolás, ismétlési kulcs, és párhuzamos tesztek. |
| A párhuzamossági tesztek elsőre zöldek lettek. | Kérdés: biztosan a zárolást mérik? A zárolás sorát kivéve négy teszt elbukott. | A tesztek maradtak, mert bizonyítottan ezt a hibát fogják meg. |
| Mentőszkript a végén paraméter nélküli `sync` paranccsal. Több futáson át működött. | Az árfolyam-próba közben a kiadás előtti mentés 5 percig állt: a `sync` a gép egy másik, beragadt fájlrendszerére várt. | Csak a saját fájlt írja ki, az átnevezés előtt. |
| A labor törlése „OK”-t írt ki. | A folyamatlistában a klaszter még futott: a parancs elnyelte a Docker hibáját. | A `sh dev down` hibával áll meg. |
| Izolációs próba: az `nc` sikertelensége „tiltásnak” számítana. | A kiírt válasz üres volt, így egy elgépelt gépnév is tiltásnak látszott volna. | Részletes kimenet; csak az időtúllépés fogadható el, és egy engedélyezett út a kontroll. |
| Utalási SLI a dashboardon: minden próba zöld, a mutató 100%. | A képen 100% állt, pedig a próba épp elutasított egy devizás utalást. A számláló az első hibánál 1-gyel jött létre, ezért a Prometheus nem látott növekedést. | A számlálók 0-val indulnak (`TransferMetricsTest`), a próba pedig ellenőrzi a mutatót. |
| Visszaállítás `git revert` után, az Argo CD-re várva. A próba átment. | A kiírt idő 199 mp volt: a szinkron a hibás példány türelmi idejét várta ki. | A rollback megszakítja az elakadt szinkront: 19–22 mp. |
| A `sh dev rotate` kész, a leírás is megvan hozzá. | Az első valódi futtatás elbukott: a még leálló, régi JWT-kulcsú példány 403-mal elutasította az új tokent. | A parancs megvárja, amíg a régi példányok eltűnnek; utána mindkét környezetben átment. |
| A GitHub CI Maven-hibájára háromszori újrapróbálás. | A hiba visszatért. A naplóban, miután láthatóvá vált, 429 állt: a Maven Central a GitHub közös gépeit korlátozta. | Letöltési hibánál a Google Maven Central-tükrére vált ([maven.sh](../backend/maven.sh)); letiltott Maven Central mellett kipróbálva. |
| Generált Angular-tesztek az eredeti projektben. | Futtatáskor kiderült, hogy le sem fordulnak. | Viselkedést ellenőrző tesztek (lejárt belépés, ismétlési kulcs). |
| Feltételeztem, hogy a magyar és az angol szövegek teljesek. | Az új kulcs-összevető teszt hiányzó angol, egy külön összevetés pedig nem létező hibaüzenet-kulcsokat talált. | Pótolva; a két nyelv egyezését teszt őrzi. |

## Elvetett megoldások

- **A lefedettségi küszöb csökkentése.** Az első futás 48%-ot mért a 60%-os cél helyett. A küszöb maradt, és új
  tesztek készültek az admin-, tartozáskérés- és számlafolyamatokra.
- **Az eredeti Git-történet átvétele.** Megőrizte volna a fejlesztés menetét, de a benne lévő hozzáférési adatokkal
  együtt.
- **A valódi árfolyam-szolgáltató a próbákban.** Kulcs kellene hozzá, és a kiesését nem lehetne előállítani.

## Tanulság

A legsúlyosabb hibát nem kódolvasás és nem zöld teszt mutatta meg, hanem egy kérdés: mennyi pénz ment el, és mennyi
érkezett meg? Ezért a próbák a mért összeget is kiírják, nem csak azt, hogy PASS.
