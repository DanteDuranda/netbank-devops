package com.danteduranda.backend;

import com.danteduranda.backend.controller.TransactionController;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class TransferMetricsTest {

    /** Enélkül az első árfolyamhiba nem látszana sem a dashboardon, sem az SLI-ben. */
    @Test
    void everyResultIsVisibleBeforeTheFirstTransfer() {
        var registry = new SimpleMeterRegistry();
        new TransactionController(null, registry);

        for (String result : new String[]{"ok", "rejected", "rate_unavailable"}) {
            assertThat(registry.get("netbank.transfers").tag("result", result).counter().count()).isZero();
        }
    }
}
