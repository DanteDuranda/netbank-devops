package com.danteduranda.backend.rates;

/** Nincs megbízható árfolyam. Átmeneti hiba: a hívó később ugyanazzal a kéréssel újrapróbálhatja. */
public class RateUnavailableException extends RuntimeException {
    public RateUnavailableException(String message) {
        super(message);
    }
}
