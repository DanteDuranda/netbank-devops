package com.danteduranda.backend.rates;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import lombok.extern.slf4j.Slf4j;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Árfolyamok: időzítve letölti és az adatbázisba menti őket, az utalás pedig csak az adatbázisból olvas.
 * Így a szolgáltató lassúsága nem tart nyitva tranzakciót, és a kiesése maxAge ideig észrevétlen marad.
 * Több példány is futtathatja egyszerre: az írás felülírás, a sorrend közömbös.
 */
@Service
@Slf4j
public class ExchangeRateService {

    static final List<String> CURRENCIES = List.of("EUR", "HUF", "USD");

    private final JdbcClient jdbc;
    private final RateClient client;
    private final RatesProperties properties;
    private final MeterRegistry metrics;
    private volatile double ageSeconds = Double.NaN;

    public ExchangeRateService(JdbcClient jdbc, RateClient client, RatesProperties properties, MeterRegistry metrics) {
        this.jdbc = jdbc;
        this.client = client;
        this.properties = properties;
        this.metrics = metrics;
        Gauge.builder("netbank.exchange.rate.age.seconds", () -> ageSeconds)
                .description("A legrégebben frissült árfolyam kora").register(metrics);
        Gauge.builder("netbank.exchange.rate.max.age.seconds", () -> properties.maxAge().toSeconds())
                .description("Ennél régebbi árfolyammal nincs átváltás").register(metrics);
        // Induláskor 0-val jelenjen meg, különben az első hiba nem látszana növekedésként.
        metrics.counter("netbank.exchange.rate.refresh", "result", "ok");
        metrics.counter("netbank.exchange.rate.refresh", "result", "failed");
    }

    public BigDecimal getConversionRate(String from, String to) {
        Instant oldest = Instant.now().minus(properties.maxAge());
        return jdbc.sql("SELECT rate FROM exchange_rates WHERE base = ? AND target = ? AND fetched_at >= ?")
                .params(from.trim().toUpperCase(Locale.ROOT), to.trim().toUpperCase(Locale.ROOT), Timestamp.from(oldest))
                .query(BigDecimal.class).optional()
                .orElseThrow(() -> new RateUnavailableException("exchange-rate-unavailable"));
    }

    @Scheduled(fixedDelayString = "${netbank.rates.refresh-interval}")
    public void refresh() {
        for (String base : CURRENCIES) {
            try {
                store(base, client.latest(base));
                metrics.counter("netbank.exchange.rate.refresh", "result", "ok").increment();
            } catch (RuntimeException e) {
                metrics.counter("netbank.exchange.rate.refresh", "result", "failed").increment();
                // Az üzenet nem kerülhet a naplóba: a kérés URL-je az API-kulcsot is tartalmazza.
                log.warn("exchange rate refresh failed: base={}, error={}", base, e.getClass().getSimpleName());
            }
        }
        updateAge();
    }

    @Scheduled(fixedDelay = 5000)
    void updateAge() {
        try {
            Timestamp oldest = jdbc.sql("SELECT min(fetched_at) FROM exchange_rates").query(Timestamp.class).optional().orElse(null);
            ageSeconds = oldest == null ? Double.POSITIVE_INFINITY
                    : Duration.between(oldest.toInstant(), Instant.now()).toMillis() / 1000.0;
        } catch (RuntimeException e) {
            ageSeconds = Double.NaN; // adatbázis nélkül nem tudjuk; azt a netbank_database_up jelzi
        }
    }

    private void store(String base, Map<String, BigDecimal> rates) {
        Timestamp now = Timestamp.from(Instant.now());
        for (String target : CURRENCIES) {
            if (target.equals(base)) {
                continue;
            }
            BigDecimal rate = rates.get(target);
            if (rate == null || rate.signum() <= 0) {
                throw new IllegalStateException("invalid-rate");
            }
            jdbc.sql("""
                    INSERT INTO exchange_rates (base, target, rate, fetched_at) VALUES (?, ?, ?, ?)
                    ON CONFLICT (base, target) DO UPDATE SET rate = EXCLUDED.rate, fetched_at = EXCLUDED.fetched_at
                    """).params(base, target, rate, now).update();
        }
    }
}
