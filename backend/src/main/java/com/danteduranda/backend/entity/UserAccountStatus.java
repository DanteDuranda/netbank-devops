package com.danteduranda.backend.entity;

public enum UserAccountStatus {
    PENDING_APPROVAL, // meg az admin ul rajta
    ACTIVE, // full
    RESTRICTED, // betud lepni, szamla/kartya letrehozas, fizetesi kerelem off
    SUSPENDED // nem is tud belepni
}
