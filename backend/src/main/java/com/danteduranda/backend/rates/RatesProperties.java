package com.danteduranda.backend.rates;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

/** maxAge: ennél régebbi árfolyammal már nem váltunk, inkább elutasítjuk az utalást. */
@ConfigurationProperties(prefix = "netbank.rates")
public record RatesProperties(String url, String apiKey, Duration refreshInterval, Duration maxAge) {
}
