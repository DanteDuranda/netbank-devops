package com.danteduranda.backend;

import com.danteduranda.backend.rates.ExchangeRateService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;

class TransferTests extends IntegrationTest {

    @Autowired
    ExchangeRateService rates;

    @BeforeEach
    void freshRates() {
        RATE_STATUS.set(200);
        rates.refresh();
    }

    private Answer transfer(Customer customer, long from, long to, String value, String... headers) {
        return call("POST", "/api/transactions", Map.of("fromAccountId", from, "toAccountId", to, "value", value),
                customer.token(), headers);
    }

    @Test
    void chargesTheFeeToTheSender() {
        Customer sender = customer();
        long from = account(sender, "HUF", "10000", "1.5", "0");
        long to = account(customer(), "HUF", "0", "0", "0");

        Answer answer = transfer(sender, from, to, "1000");

        assertThat(answer.status()).isEqualTo(200);
        assertThat(balance(from)).isEqualByComparingTo("8985.00");
        assertThat(balance(to)).isEqualByComparingTo("1000.00");
    }

    /** Az eredeti kód 100 párhuzamos 10 Ft-os utalásból csak 110 Ft-ot írt jóvá. */
    @Test
    void parallelTransfersLoseNoMoney() throws Exception {
        Customer sender = customer();
        long from = account(sender, "HUF", "10000", "0", "0");
        long to = account(customer(), "HUF", "0", "0", "0");

        List<Integer> codes = parallel(100, () -> transfer(sender, from, to, "10").status());

        assertThat(codes).containsOnly(200);
        assertThat(balance(from)).isEqualByComparingTo("9000");
        assertThat(balance(to)).isEqualByComparingTo("1000");
    }

    @Test
    void parallelTransfersCannotOverdraw() throws Exception {
        Customer sender = customer();
        long from = account(sender, "HUF", "100", "0", "0");
        long to = account(customer(), "HUF", "0", "0", "0");

        List<Integer> codes = parallel(20, () -> transfer(sender, from, to, "30").status());

        assertThat(codes.stream().filter(c -> c == 200)).hasSize(3);
        assertThat(balance(from)).isEqualByComparingTo("10");
        assertThat(balance(to)).isEqualByComparingTo("90");
    }

    @Test
    void oppositeTransfersDoNotDeadlock() throws Exception {
        Customer owner = customer();
        long a = account(owner, "HUF", "1000", "0", "0");
        long b = account(owner, "HUF", "1000", "0", "0");
        AtomicInteger number = new AtomicInteger();

        List<Integer> codes = parallel(60, () -> number.incrementAndGet() % 2 == 0
                ? transfer(owner, a, b, "1").status() : transfer(owner, b, a, "1").status());

        assertThat(codes).containsOnly(200);
        assertThat(balance(a)).isEqualByComparingTo("1000");
        assertThat(balance(b)).isEqualByComparingTo("1000");
    }

    @Test
    void repeatedRequestWithTheSameKeyPaysOnce() throws Exception {
        Customer sender = customer();
        long from = account(sender, "HUF", "1000", "0", "0");
        long to = account(customer(), "HUF", "0", "0", "0");
        String key = UUID.randomUUID().toString();

        List<Answer> answers = parallel(10, () -> transfer(sender, from, to, "100", "Idempotency-Key", key));

        assertThat(answers).allMatch(a -> a.status() == 200);
        assertThat(answers.stream().map(a -> a.body().get("id").asLong()).distinct()).hasSize(1);
        assertThat(balance(from)).isEqualByComparingTo("900");
        assertThat(balance(to)).isEqualByComparingTo("100");

        Answer different = transfer(sender, from, to, "200", "Idempotency-Key", key);
        assertThat(different.status()).isEqualTo(409);
        assertThat(different.code()).isEqualTo("IDEMPOTENCY_KEY_REUSED");
        assertThat(balance(from)).isEqualByComparingTo("900");
    }

    @Test
    void convertsWithTheStoredRateAndFee() {
        Customer owner = customer();
        long eur = account(owner, "EUR", "100", "0", "1");
        long huf = account(owner, "HUF", "0", "0", "0");

        assertThat(transfer(owner, eur, huf, "10").status()).isEqualTo(200);

        assertThat(balance(eur)).isEqualByComparingTo("89.90");
        assertThat(balance(huf)).isEqualByComparingTo("4000");
    }

    /** Hiba- és helyreállítási út: a szolgáltató kiesik, az árfolyam elavul, majd visszatér. */
    @Test
    void staleRateRejectsWithoutMovingMoneyThenRecovers() {
        Customer owner = customer();
        long eur = account(owner, "EUR", "100", "0", "0");
        long huf = account(owner, "HUF", "1000", "0", "0");
        long huf2 = account(owner, "HUF", "0", "0", "0");
        String key = UUID.randomUUID().toString();

        RATE_STATUS.set(503);
        rates.refresh();
        assertThat(transfer(owner, eur, huf, "1").status()).as("a tárolt árfolyam még friss").isEqualTo(200);

        jdbc.sql("UPDATE exchange_rates SET fetched_at = now() - interval '13 hours'").update();
        Answer rejected = transfer(owner, eur, huf, "10", "Idempotency-Key", key);
        assertThat(rejected.status()).isEqualTo(503);
        assertThat(rejected.code()).isEqualTo("EXCHANGE_RATE_UNAVAILABLE");
        assertThat(balance(eur)).isEqualByComparingTo("99");
        assertThat(transfer(owner, huf, huf2, "5").status()).as("azonos devizában továbbra is megy").isEqualTo(200);

        RATE_STATUS.set(200);
        rates.refresh();
        assertThat(transfer(owner, eur, huf, "10", "Idempotency-Key", key).status()).isEqualTo(200);
        assertThat(balance(eur)).isEqualByComparingTo("89");
    }

    @Test
    void rejectsInvalidRequestsWithAnExactReason() {
        Customer sender = customer();
        Customer other = customer();
        long from = account(sender, "HUF", "100", "0", "0");
        long foreign = account(other, "HUF", "100", "0", "0");

        assertThat(transfer(sender, foreign, from, "1").code()).isEqualTo("ACCOUNT_NOT_OWNED");
        assertThat(transfer(sender, from, foreign, "101").code()).isEqualTo("INSUFFICIENT_FUNDS");
        assertThat(transfer(sender, from, from, "1").code()).isEqualTo("SAME_ACCOUNT_TRANSFER");
        assertThat(transfer(sender, from, foreign, "-1").code()).isEqualTo("INVALID_TRANSFER_AMOUNT");
        assertThat(transfer(sender, from, 1L, "1").code()).isEqualTo("ACCOUNT_NOT_FOUND");
        assertThat(balance(from)).isEqualByComparingTo("100");
        assertThat(balance(foreign)).isEqualByComparingTo("100");
    }

    @Test
    void debtRequestIsPaidOnlyOnce() throws Exception {
        Customer requester = customer();
        Customer payer = customer();
        long target = account(requester, "HUF", "0", "0", "0");
        long source = account(payer, "HUF", "1000", "0", "0");
        call("POST", "/api/contacts", Map.of("contactEmail", payer.user().getEmail()), requester.token());
        Answer created = call("POST", "/api/debt-requests", Map.of("recipientEmail", payer.user().getEmail(),
                "requesterAccountId", target, "amount", 300, "currency", "HUF"), requester.token());
        assertThat(created.status()).isEqualTo(200);
        String path = "/api/debt-requests/" + created.body().get("id").asLong() + "/accept";

        assertThat(call("POST", path, null, requester.token()).status()).isEqualTo(403);
        List<Integer> codes = parallel(8, () -> call("POST", path, null, payer.token()).status());

        assertThat(codes.stream().filter(c -> c == 200)).hasSize(1);
        assertThat(balance(source)).isEqualByComparingTo("700");
        assertThat(balance(target)).isEqualByComparingTo("300");
    }

    @ExtendWith(OutputCaptureExtension.class)
    @Test
    void apiKeyNeverReachesTheLog(CapturedOutput output) {
        RATE_STATUS.set(500);
        rates.refresh();
        assertThat(output.getAll()).contains("exchange rate refresh failed").doesNotContain("titkos-kulcs");
    }
}
