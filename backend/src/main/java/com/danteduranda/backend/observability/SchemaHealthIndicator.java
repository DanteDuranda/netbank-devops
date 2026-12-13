package com.danteduranda.backend.observability;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * A példány csak akkor kap forgalmat, ha a séma is elérhető. A puszta kapcsolatpróba egy adatvesztés
 * után üresen újrainduló adatbázist is késznek mutatna.
 */
@Component("schema")
public class SchemaHealthIndicator implements HealthIndicator {

    private final JdbcClient jdbc;
    private volatile double databaseUp = Double.NaN;

    public SchemaHealthIndicator(JdbcClient jdbc, MeterRegistry metrics) {
        this.jdbc = jdbc;
        Gauge.builder("netbank.database.up", () -> databaseUp)
                .description("1, ha a példány eléri az adatbázist és megvan a séma").register(metrics);
    }

    public String version() {
        return jdbc.sql("""
                SELECT version FROM flyway_schema_history
                WHERE success AND version IS NOT NULL ORDER BY installed_rank DESC LIMIT 1
                """).query(String.class).single();
    }

    @Override
    public Health health() {
        try {
            return Health.up().withDetail("version", version()).build();
        } catch (RuntimeException e) {
            return Health.down().build();
        }
    }

    @Scheduled(fixedDelay = 5000)
    void measure() {
        databaseUp = "UP".equals(health().getStatus().getCode()) ? 1 : 0;
    }
}
