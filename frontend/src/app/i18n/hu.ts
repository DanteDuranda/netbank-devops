export const hu = {
  UNKNOWN_ERROR: 'Hiba a szerverrel való kommunikáció során.',
  REGISTER: {
    TITLE: 'Regisztráció',
    USERNAME: 'Felhasználónév',
    FORENAME: 'Keresztnév',
    SURNAME: 'Vezetéknév',
    PHONE: 'Telefonszám',
    EMAIL: 'Email',
    PASSWORD: 'Jelszó',
    BUTTON: 'Küldés',
    PENDING_INFO:
      'A regisztrációt megkaptuk. Egy adminisztrátornak jóvá kell hagynia a fiókodat a bejelentkezés előtt.',
    ERROR: {
      EMAIL_TAKEN: 'Ez az email cím már foglalt.',
      USERNAME_TAKEN: 'Ez a felhasználónév már foglalt.',
      GENERIC: 'Sikertelen regisztráció.',
      PASSWORD_MISMATCH: 'A jelszavak nem egyeznek.',
      PASSWORD_UPPERCASE: 'A jelszónak tartalmaznia kell legalább egy nagybetűt.',
      PASSWORD_LOWERCASE: 'A jelszónak tartalmaznia kell legalább egy kisbetűt.',
      PASSWORD_NUMBER: 'A jelszónak tartalmaznia kell legalább egy számot.',
      PASSWORD_LENGTH: 'A jelszónak legalább 8 karakter hosszúnak kell lennie.'
    }
  },
  LOGIN: {
    TITLE: 'Bejelentkezés',
    EMAIL: 'Email',
    PASSWORD: 'Jelszó',
    BUTTON: 'Bejelentkezés',
    ERROR: {
      NOT_REGISTERED_EMAIL: 'Nincs felhasználó ezzel az email címmel!',
      WRONG_PASSWORD: 'Hibás jelszó! Új jelszó igényléséhez fáradjon be egyik fiókunkba!',
      PENDING_APPROVAL: 'A regisztrációd még adminisztrátori jóváhagyásra vár.',
      ACCOUNT_SUSPENDED: 'Ez a fiók fel van függesztve. Lépj kapcsolatba az ügyfélszolgálattal.'
    }
  },
  AUTH: {
    ERROR: {
      PENDING_APPROVAL: 'A regisztrációd még adminisztrátori jóváhagyásra vár.',
      ACCOUNT_SUSPENDED: 'Ez a fiók fel van függesztve.'
    }
  },
  NAVBAR: {
    TITLE: 'Irányítópult',
    LOGOUT: 'Kijelentkezés',
    PROFILE: 'Profilom',
    ADMIN: 'Adminisztráció'
  },
  USER: {
    ERROR: {
      ACCOUNT_RESTRICTED:
        'A fiókod korlátozva van: nem nyithatsz új számlát, nem indíthatsz utalást, nem igényelhetsz kártyát, nem használhatod a tartozás kéréseket és nem foglalhatsz időpontot, amíg egy adminisztrátor nem állítja vissza a teljes hozzáférést.'
    },
    RESTRICTED_BANNER:
      'A fiókod korlátozva van. Megnézheted az adatokat, de a banki műveletek csak akkor érhetők el újra, ha egy adminisztrátor visszaállítja a teljes hozzáférést.'
  },
  PROFILE: {
    TITLE: 'Profil',
    DESCRIPTION: 'Profiladataid, profilképed és a mentett kontaktok kezelése.',
    PICTURE: 'Profilkép',
    CHANGE_PICTURE: 'Kép módosítása',
    REMOVE_PICTURE: 'Kép törlése',
    NAME: 'Név',
    EMAIL: 'Email',
    PHONE: 'Telefonszám',
    LANGUAGE: 'Nyelv',
    LANGUAGE_HU: 'Magyar',
    LANGUAGE_EN: 'Angol',
    SAVE: 'Profil mentése',
    SAVE_SUCCESS: 'Profil sikeresen mentve.',
    SAVE_ERROR: 'A profil mentése nem sikerült. Próbáld újra.',
    SEARCH_TITLE: 'Felhasználók keresése',
    SEARCH_DESCRIPTION: 'Más felhasználók keresése email vagy telefonszám alapján, majd mentés kontaktként.',
    SEARCH_EMAIL: 'Email',
    SEARCH_PHONE: 'Telefon',
    SEARCH: 'Keresés',
    ADD_CONTACT: 'Kontakt mentése',
    CONTACTS_TITLE: 'Mentett kontaktok',
    NO_CONTACTS: 'Még nincs mentett kontaktod.'
  },
  DASHBOARD_CARD: {
    ACCOUNT_TITLE: 'Számláim',
    ACCOUNT_DESCRIPTION: 'Saját számláim kezelése, egyenlegek megtekintése',
    TRANSFER_TITLE: 'Utalás',
    TRANSFER_DESCRIPTION: 'Utalás kezdeményezése',
    DEBT_REQUEST_TITLE: 'Tartozás kérések',
    DEBT_REQUEST_DESCRIPTION: 'Mentett kontaktoktól pénz kérés és státuszkövetés',
    SAVINGS_TITLE: 'Kimutatások',
    SAVINGS_DESCRIPTION: 'Tranzakciós statisztikák megtekintése grafikonon',
    CARDS_TITLE: 'Időpont foglalás',
    CARDS_DESCRIPTION: 'Személyes ügyintézés bankfiókjainkban'
  },
  DEBT_REQUEST: {
    TITLE: 'Tartozás kérések',
    DESCRIPTION: 'Küldj tartozás kérést mentett kontaktjaidnak, és kezeld a bejövő kéréseket.',
    CONTACT: 'Mentett kontakt',
    CONTACT_PLACEHOLDER: 'Válassz mentett kontaktot',
    RECEIVE_ACCOUNT: 'Fogadó számla',
    RECEIVE_ACCOUNT_PLACEHOLDER: 'Válaszd ki, melyik számlára érkezzen az összeg',
    REQUESTER: 'Kérő',
    RECIPIENT: 'Címzett',
    AMOUNT: 'Összeg',
    CURRENCY: 'Pénznem',
    DESCRIPTION_LABEL: 'Leírás',
    DESCRIPTION_PLACEHOLDER: 'Mire szól a kérés?',
    SEND: 'Kérés küldése',
    SENDING: 'Küldés...',
    APPLY: 'Elfogadás',
    DECLINE: 'Elutasítás',
    ACTIONS: 'Műveletek',
    STATUS: 'Státusz',
    STATUS_PENDING: 'Függőben',
    STATUS_ACCEPTED: 'Elfogadva',
    STATUS_DECLINED: 'Elutasítva',
    INCOMING_TITLE: 'Bejövő kérések',
    OUTGOING_TITLE: 'Kimenő kérések',
    EMPTY_INCOMING: 'Nincs bejövő kérés.',
    EMPTY_OUTGOING: 'Nincs kimenő kérés.',
    SUCCESS: {
      CREATED: 'Tartozás kérés elküldve.',
      ACCEPTED: 'Tartozás kérés elfogadva, utalás teljesítve.',
      DECLINED: 'Tartozás kérés elutasítva.'
    },
    ERROR: {
      INVALID_REQUEST: 'Érvénytelen tartozás kérés adatok.',
      INVALID_CURRENCY: 'Csak HUF, EUR vagy USD kérhető.',
      NOT_FOUND: 'A tartozás kérés nem található.',
      NOT_PENDING: 'A tartozás kérés már nem függőben van.',
      FORBIDDEN: 'Ehhez a tartozás kéréshez nincs jogosultságod.',
      CONTACT_REQUIRED: 'Csak mentett kontaktoknak küldhető tartozás kérés.',
      MISSING_REQUESTER_ACCOUNT: 'Nincs számlád a kiválasztott pénznemben.'
    }
  },
  STATISTICS: {
    TITLE: 'Tranzakciós statisztikák',
    DESCRIPTION: 'Válaszd ki, melyik számla tranzakcióit szeretnéd látni, és nézd meg heti, havi vagy éves bontásban.',
    ACCOUNT: 'Számla',
    ACCOUNT_PLACEHOLDER: 'Minden számla',
    PERIOD: 'Időszak',
    WEEKLY: 'Heti',
    MONTHLY: 'Havi',
    YEARLY: 'Éves',
    INCOMING: 'Bejövő',
    OUTGOING: 'Kimenő',
    NO_DATA: 'Nincs megjeleníthető tranzakció az adott szűrőkkel.',
    LOADING: 'Statisztikák betöltése....',
    TOTAL_INCOMING: 'Összes bejövő',
    TOTAL_OUTGOING: 'Összes kimenő',
    NET: 'Nettó (bejövő − kimenő)',
    NET_TOOLTIP:
      'A kiválasztott időszakban és szűrők szerint: bejövő tranzakciók összege mínusz a kimenőké. Ez az időszakra vonatkozó nettó forgalom, nem a számla teljes egyenlege.',
    AGGREGATES_TITLE: 'Összesítések',
    DATE: 'Dátum',
    NET_COLUMN: 'Nettó',
    AXIS_DATE: 'Dátum',
    AXIS_AMOUNT: 'Összeg'
  },
  ACCOUNTS: {
    ALL_BALANCE: 'Összes vagyonom',
    CREATE: 'Számla létrehozása'
  },
  ACCOUNT_CREATE: {
    TITLE: 'Új számla nyitása',
    SUBTITLE: 'Válaszd ki a számla típusát, majd a csomagot és a számla nevét.',
    ACCOUNT_TYPE: 'Számla típusa',
    ACCOUNT_TYPE_PLACEHOLDER: 'Válassz számlatípust',
    ACCOUNT_TYPE_CURRENT: 'Folyószámla',
    ACCOUNT_TYPE_SAVINGS: 'Megtakarítási számla',
    ACCOUNT_TYPE_SECURITIES: 'Értékpapír számla',
    LOADING_PACKAGES: 'Csomagok betöltése...',
    CURRENCY: 'Pénznem',
    CURRENCY_PLACEHOLDER: 'Válassz pénznemet',
    MONTHLY_PRICE: 'Havidíj',
    TRANSACTION_FEE: 'Tranzakciós díj',
    EXCHANGE_FEE: 'Átváltási díj',
    ACCOUNT_NAME: 'Számla neve',
    ACCOUNT_NAME_PLACEHOLDER: 'pl. Napi költések',
    SUBMIT: 'Számla létrehozása',
    SUBMITTING: 'Számla létrehozása folyamatban...',
    ERROR: {
      SELECT_PACKAGE: 'Válassz egy számlacsomagot.',
      INVALID_CURRENCY: 'Válassz egy érvényes pénznemet.',
      INVALID_NAME: 'Adj meg 3 és 48 karakter közötti számlanevet.',
      LOAD_PACKAGES: 'Nem sikerült betölteni a számlacsomagokat.',
      GENERIC: 'A számla létrehozása nem sikerült.'
    }
  },
  ACCOUNT_CARD: {
    NUMBER: 'Számlaszám',
    BALANCE: 'Egyenleg',
    CURRENCY: 'Pénznem',
    PACKAGE: 'Csomag',
    MONTHLY_FEE: 'Havidíj',
    TRANSACTION_FEE: 'Tranzakciós díj',
    EXCHANGE_FEE: 'Átváltási díj',
    TYPE_CURRENT: 'Folyószámla',
    TYPE_SAVINGS: 'Megtakarítási számla',
    TYPE_FOREIGN: 'Devizaszámla',
    TYPE_SECURITIES: 'Értékpapírszámla',
    STATUS_ACTIVE: 'Aktív',
    STATUS_BLOCKED: 'Zárolt',
    STATUS_INACTIVE: 'Inaktív',

    OPEN: 'Részletek',
    CREATE: 'Kártya igénylése',
    TYPE: 'Típus',
    BRAND: 'Márka',
    CREATE_TITLE: 'Kártya igénylés',
    NAME: 'A kártya neve',
    CREATED_SUCCESS: 'Kártya sikeresen létrehozva.',
    CARD_NUMBER: 'Kártyaszám',
    EXPIRATION_DATE: 'Lejárat',
    SECURITY_CODE: 'Biztonsági kód',
    OK: 'Rendben',
    CREATING: 'Kártya készítése...',
    NO_CARDS: 'Még nincs kártyád ehhez a számlához.',
    NAME_PLACEHOLDER: 'Adj valami fancy nevet a kártyádnak...',
    MAX_CARDS_REACHED: 'Elérted a maximálisan létrehozható kártyák számát ehhez a számlához!',
    CARDS: 'Kártyáim',
    ERROR: {
      INVALID_REQUEST: 'Minden mezőt tölts ki.',
      INVALID_BRAND: 'Ismeretlen kártyamárka.',
      INVALID_TYPE: 'Ismeretlen kártyatípus.',
      MAX_CARDS_REACHED: 'Elérted a maximálisan létrehozható kártyák számát ehhez a számlához!'
    }
  },
  ACCOUNT_DETAILS: {
    DELETE: 'Számla megszüntetése',
    MONEY_FLOW: 'Pénzforgalom',
    TRANSFER: "Utalás erről a számláról",
    ERROR: {
      NON_ZERO_BALANCE: 'A számla egyenlege nem nulla, ezért nem szüntethető meg.'
    },
    WARNING: {
      NO_TRANCASTIONC_FOUND: 'Nincs tranzakció bejegyezve az aktuális számlához.'
    },
    SUCCESS: {
      DEACTIVATION: 'Számlád mostantól inaktív.'
    },
    CREATED_AT: 'Létrehozva'
  },
  TRANSACTION: {
    CREATE_TRANSFER: 'Utalás',
    LOADING_ACCOUNTS: 'Számlák betöltése...',
    FROM: 'Utalás errol a számláról',
    FROM_ACCOUNT_PLACEHOLDER: 'Válassz forrásszámlát',
    TO: 'Címzett számlaszáma',
    RECIPIENT_NAME: 'Címzett neve',
    RECIPIENT_NAME_PLACEHOLDER: 'Add meg a címzett nevét',
    SAVE_CONTACT: 'Kontakt mentése',
    AMOUNT: 'Összeg',
    TX_FEE: 'Utalási díj',
    CONV_FEE: 'Átváltási díj',
    DESCRIPTION: 'Közlemény (nem kötelező)',
    DESCRIPTION_PLACEHOLDER: 'Pl. "Albérlet", "Közös költség", "Ajándék"...',
    SUBMIT: 'Utalás indítása',
    AFTER_SUBMIT: 'Utalás folyamatban...',
    SAVINGS_OWN_ACCOUNTS_HINT:
      'Megtakarítási számláról csak a saját számláidra utalhatsz, díjmentesen.',
    SAVINGS_DEFAULT_REFERENCE: 'pénz kivétel',
    TO_ACCOUNT_DROPDOWN_PLACEHOLDER: 'Válassz célszámlát',
    WARNING: {
      ACCOUNT_NOT_OWNED: 'Ez a számla nem a tiéd.',
      ACCOUNT_STATUS: 'A számla állapota nem teszi lehetővé az utalást.',
      EXCHANGE_RATE_UNAVAILABLE: 'Nincs friss árfolyam, ezért most nem tudunk átváltani. A számládról nem vontunk le pénzt, próbáld újra később.',
      IDEMPOTENCY_KEY_REUSED: 'Ezzel az azonosítóval már készült egy másik utalás.',
      ACCOUNT_NOT_FOUND: 'Nincs ilyen számlaszám.',
      INVALID_ACCOUNT_NUMBER: 'Adj meg egy érvényes számlaszámot.',
      SAME_ACCOUNT: 'A forrás és a kezdeményezett számlának különbözőnek kell lennie.',
      INVALID_AMOUNT: 'Az összegnek pozitív számnak kell lennie.',
      INSUFFICIENT_FUNDS: 'Nincs elegendő fedezet a számlán.',
      ACCOUNT_STATUS_INVALID: 'A kezdeményezett számla státusza nem teszi lehetővé az utalást.',
      CURRENCY_MISMATCH: 'A forrás és a cél számla pénznemének egyeznie kell.',
      SAVINGS_TRANSFER_FORBIDDEN:
        'Megtakarítási számláról nem utalhatsz más felhasználó számlájára. Használj másik számlát, vagy csak saját számlák között utalj.'
    },
    SUCCESS: 'Sikeres utalás.'
  },
  ADMIN: {
    TITLE: 'Adminisztráció',
    DESCRIPTION:
      'Új regisztrációk jóváhagyása, felhasználói fiókok korlátozása vagy felfüggesztése, rendszerszintű áttekintés.',
    TAB_PENDING: 'Függő regisztrációk',
    TAB_USERS: 'Felhasználók',
    TAB_TRANSACTIONS: 'Tranzakciók',
    TAB_APPOINTMENTS: 'Időpontfoglalások',
    TAB_PACKAGES: 'Számlacsomagok',
    SEARCH_PLACEHOLDER: 'Keresés email, felhasználónév vagy név szerint',
    SEARCH: 'Keresés',
    COL_EMAIL: 'Email',
    COL_NAME: 'Név',
    COL_STATUS: 'Státusz',
    COL_ROLE: 'Szerepkör',
    COL_CREATED: 'Regisztráció',
    APPROVE: 'Jóváhagyás',
    REJECT: 'Elutasítás',
    STATUS_ACTIVE: 'Aktív',
    STATUS_RESTRICTED: 'Korlátozott',
    STATUS_SUSPENDED: 'Felfüggesztett',
    STATUS_PENDING: 'Jóváhagyásra vár',
    SET_ACTIVE: 'Aktívvá tesz',
    SET_RESTRICTED: 'Korlátoz',
    SET_SUSPENDED: 'Felfüggeszt',
    USER_DETAIL: 'Felhasználó részletei',
    ACCOUNTS: 'Számlák',
    RECENT_TX: 'Legutóbbi tranzakciók',
    APPTS: 'Időpont foglalások',
    NO_PENDING: 'Nincs függő regisztráció.',
    NO_USERS: 'Nincs találat.',
    NO_TX: 'Nincs tranzakció.',
    NO_APPTS: 'Nincs aktív foglalás.',
    NO_USER_APPOINTMENTS: 'Ennek a felhasználónak nincs időpontfoglalása.',
    NO_USER_RECENT_TX: 'Nincs legutóbbi tranzakció ehhez a felhasználóhoz.',
    DEBT_REQUESTS_SECTION: 'Fizetési kérelmek',
    NO_USER_DEBT_REQUESTS: 'Nincs fizetési kérelem ehhez a felhasználóhoz.',
    COL_DEBT_DIRECTION: 'Irány',
    COL_COUNTERPARTY: 'Másik fél',
    DEBT_DIRECTION: {
      OUTGOING: 'Kimenő (ő kért pénzt)',
      INCOMING: 'Bejövő (tőle kértek pénzt)'
    },
    SUCCESS_APPROVED: 'Felhasználó jóváhagyva.',
    SUCCESS_REJECTED: 'Regisztráció elutasítva.',
    SUCCESS_STATUS: 'Felhasználói státusz frissítve.',
    COL_USER: 'Felhasználó',
    COL_WHEN: 'Időpont',
    COL_TYPE: 'Típus',
    COL_BRANCH: 'Fiók',
    COL_FROM: 'Forrás',
    COL_TO: 'Cél',
    COL_AMOUNT: 'Összeg',
    COL_DATE: 'Dátum',
    PAGE: 'Oldal',
    OF: '/',
    PREV: 'Előző',
    NEXT: 'Következő',
    ACCOUNT_STATUS: {
      PENDING_APPROVAL: 'Jóváhagyásra vár',
      ACTIVE: 'Aktív',
      RESTRICTED: 'Korlátozott',
      SUSPENDED: 'Felfüggesztett'
    },
    ROLE: {
      USER: 'Ügyfél',
      ADMIN: 'Adminisztrátor'
    },
    APPOINTMENT_STATUS: {
      BOOKED: 'Foglalt',
      CANCELLED: 'Lemondva'
    },
    CONSOLIDATE_HINT:
      'A teljes pozitív egyenleget mozgatja a felhasználó két azonos pénznemű számlája között (díjmentesen). A szerver ellenőrzi a tulajdonjogot és a szabályokat.',
    CONSOLIDATE_FROM: 'Forrás számla (teljes egyenleg)',
    CONSOLIDATE_TO: 'Cél számla',
    CONSOLIDATE_RUN: 'Teljes egyenleg áthelyezése',
    CONSOLIDATE_PICK: 'Válassz…',
    CONSOLIDATE_NO_DESTINATION:
      'Nincs másik számla ugyanebben a pénznemben ennél a felhasználónál.',
    SUCCESS_CONSOLIDATE: 'A teljes egyenleg áthelyezve.',
    COL_BANK_STATUS: 'Bankszámla státusz',
    COL_ACCOUNT_NUMBER: 'Számlaszám',
    SAVE_BANK_STATUS: 'Státusz mentése',
    SUCCESS_BANK_STATUS: 'Bankszámla státusz frissítve.',
    PACKAGES_HINT:
      'Új csomagokat hozhatsz létre, amelyeket az ügyfelek számlanyitáskor választhatnak. Csomagazonosító: betűk, számok, alávonás vagy kötőjel (max 48). Új csomagok csak HUF pénznemben.',
    PACKAGES_CURRENCY_HUF: 'Pénznem: HUF (rögzített)',
    COL_PACKAGE_ID: 'Csomagazonosító',
    PACKAGE_NAME: 'Megjelenített név',
    PACKAGE_CREATE: 'Csomag létrehozása',
    PACKAGE_CREATING: 'Mentés…',
    NO_PACKAGES: 'Még nincs számlacsomag.',
    SUCCESS_PACKAGE_CREATED: 'Számlacsomag létrehozva.',
    SUCCESS_PACKAGE_ACTIVE: 'Csomag elérhetősége frissítve.',
    COL_PACKAGE_ACTIVE: 'Új számlák',
    PACKAGE_STATUS_ACTIVE: 'Elérhető',
    PACKAGE_STATUS_INACTIVE: 'Kikapcsolva',
    PACKAGE_DEACTIVATE: 'Kikapcsolás',
    PACKAGE_ACTIVATE: 'Bekapcsolás',
    PACKAGES_VALIDATION: 'Ellenőrizd a mezőket: érvényes csomagazonosító, név és nem negatív díjak.',
    BANK_STATUS: {
      ACTIVE: 'Aktív',
      BLOCKED: 'Zárolt',
      INACTIVE: 'Inaktív'
    },
    ERROR: {
      USER_NOT_FOUND: 'A felhasználó nem található.',
      INVALID_STATUS: 'Érvénytelen felhasználói státusz.',
      CANNOT_MODIFY_ADMIN: 'Adminisztrátori fiók nem módosítható.',
      INVALID_TARGET: 'Érvénytelen cél ehhez a művelethez.',
      ACCOUNTS_OWNER_MISMATCH: 'A számlák nem ehhez a felhasználóhoz tartoznak.',
      NOTHING_TO_TRANSFER: 'A forrás számlán nincs áthelyezhető egyenleg.',
      INVALID_BANK_ACCOUNT_STATUS:
        'Érvénytelen bankszámla státusz. Használd: Aktív, Zárolt vagy Inaktív.',
      ACCOUNT_PACKAGE_INVALID:
        'Érvénytelen csomagadat. Egyedi azonosító (a–z, 0–9, _ vagy -), csak folyó- vagy megtakarítási típus, HUF, nem negatív összegek.',
      ACCOUNT_PACKAGE_ID_EXISTS: 'Ilyen azonosítójú csomag már létezik.',
      ACCOUNT_PACKAGE_NOT_FOUND: 'A számlacsomag nem található.'
    }
  },
  APPOINTMENTS: {
    TITLE: 'Időpontfoglalás',
    DESCRIPTION: 'Válassz egy bankfiókot a térképen, és foglalj személyes időpontot.',
    MAP_HINT: 'Fiktív demo bankfiók',
    BRANCH: 'Bankfiók',
    BRANCH_PLACEHOLDER: 'Válassz bankfiókot',
    DATETIME: 'Dátum és idő',
    HOURLY_HINT: 'Időpontot csak egész órára tudsz foglalni (pl. 10:00, 11:00).',
    TYPE_LABEL: 'Ügyintézés típusa',
    TYPE_PLACEHOLDER: 'Válassz típust',
    BOOK: 'Időpont foglalása',
    MY_APPOINTMENTS: 'Időpontjaim',
    EMPTY: 'Még nincs foglalt időpontod.',
    CANCEL: 'Lemondás',
    SUCCESS: {
      BOOKED: 'Időpont lefoglalva.',
      CANCELLED: 'Időpont lemondva.'
    },
    ERROR: {
      INVALID_REQUEST: 'Válassz bankfiókot és egy egész órás időpontot.',
      ALREADY_EXISTS: 'Már van aktív időpontod. Új foglaláshoz előbb mondd le.',
      BRANCH_NOT_FOUND: 'A kiválasztott bankfiók nem található.',
      APPOINTMENT_NOT_FOUND: 'Az időpont nem található.'
    },
    TYPE: {
      ACCOUNT_OPENING: 'Számlanyitás',
      CASH_WITHDRAWAL: 'Készpénzfelvétel',
      LOAN_CONSULTATION: 'Hitel tanácsadás',
      GENERAL_SUPPORT: 'Általános ügyintézés'
    }
  },
  GLOBAL: {
    CANCEL: 'Mégse',
    WARNING: {
      UNKNOWN_ERROR: 'Ismeretlen hiba történt.'
    }
  }
};
