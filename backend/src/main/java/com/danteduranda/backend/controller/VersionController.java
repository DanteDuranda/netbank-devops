package com.danteduranda.backend.controller;

import com.danteduranda.backend.observability.SchemaHealthIndicator;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Melyik verzió fut, melyik sémával: a kiadás és a visszaállítás ezt ellenőrzi kívülről. */
@RestController
public class VersionController {

    private final String version;
    private final SchemaHealthIndicator schema;

    public VersionController(@Value("${netbank.version}") String version, SchemaHealthIndicator schema,
                             MeterRegistry metrics) {
        this.version = version;
        this.schema = schema;
        Gauge.builder("netbank.version", () -> 1).tag("version", version).register(metrics);
    }

    @GetMapping("/api/version")
    public Map<String, String> version() {
        return Map.of("version", version, "schema", schema.version());
    }
}
