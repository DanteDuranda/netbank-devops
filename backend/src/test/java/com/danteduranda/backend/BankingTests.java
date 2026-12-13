package com.danteduranda.backend;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class BankingTests extends IntegrationTest {

    private String admin() {
        return login("admin@netbank.test", "teszt-admin-jelszo");
    }

    @Test
    void historyShowsDirectionPerAccount() {
        Customer sender = customer();
        Customer receiver = customer();
        long from = account(sender, "HUF", "1000", "0", "0");
        long to = account(receiver, "HUF", "0", "0", "0");
        call("POST", "/api/transactions", Map.of("fromAccountId", from, "toAccountId", to, "value", 40,
                "description", "  ebéd  ", "saveContact", true), sender.token());

        Answer out = call("GET", "/api/transactions/meAll", null, sender.token());
        assertThat(out.body()).hasSize(1);
        assertThat(out.body().get(0).get("direction").asString()).isEqualTo("OUT");
        assertThat(out.body().get(0).get("description").asString()).isEqualTo("ebéd");
        assertThat(call("GET", "/api/transactions/meOut", null, sender.token()).body()).hasSize(1);
        assertThat(call("GET", "/api/transactions/meIn", null, receiver.token()).body().get(0).get("direction").asString())
                .isEqualTo("IN");
        assertThat(call("GET", "/api/transactions/meAll?accountNumber=" + from, null, receiver.token()).body())
                .as("idegen számla forgalma").isEmpty();
        assertThat(call("GET", "/api/contacts", null, sender.token()).body()).hasSize(1);
    }

    @Test
    void adminConsolidatesOnlyWithinOneCustomer() {
        Customer owner = customer();
        long from = account(owner, "HUF", "70", "1", "0");
        long to = account(owner, "HUF", "5", "0", "0");
        long foreign = account(customer(), "HUF", "0", "0", "0");
        String path = "/api/admin/users/" + owner.user().getId() + "/accounts/consolidate";

        assertThat(call("POST", path, Map.of("fromAccountNumber", from, "toAccountNumber", foreign), admin()).code())
                .isEqualTo("ADMIN_ACCOUNTS_OWNER_MISMATCH");
        assertThat(call("POST", path, Map.of("fromAccountNumber", from, "toAccountNumber", to), admin()).status())
                .isEqualTo(200);
        assertThat(balance(from)).isEqualByComparingTo("0");
        assertThat(balance(to)).isEqualByComparingTo("75");
        assertThat(call("POST", path, Map.of("fromAccountNumber", from, "toAccountNumber", to), admin()).code())
                .isEqualTo("ADMIN_NOTHING_TO_TRANSFER");
    }

    @Test
    void blockedAccountCannotSend() {
        Customer owner = customer();
        long from = account(owner, "HUF", "70", "0", "0");
        long to = account(owner, "HUF", "0", "0", "0");
        assertThat(call("PATCH", "/api/admin/users/" + owner.user().getId() + "/accounts/" + from + "/bank-status",
                Map.of("status", "BLOCKED"), admin()).status()).isEqualTo(200);
        assertThat(call("POST", "/api/transactions", Map.of("fromAccountId", from, "toAccountId", to, "value", 1),
                owner.token()).code()).isEqualTo("ACCOUNT_STATUS_INVALID");
        assertThat(balance(from)).isEqualByComparingTo("70");
    }

    @Test
    void cardsAreLimitedAndPrivate() {
        Customer owner = customer();
        String path = "/api/accounts/" + account(owner, "HUF", "0", "0", "0") + "/cards";
        Map<String, String> card = Map.of("cardName", "Elek", "brand", "VISA", "cardType", "DEBIT");
        for (int i = 0; i < 3; i++) {
            assertThat(call("POST", path, card, owner.token()).status()).isEqualTo(201);
        }
        assertThat(call("POST", path, card, owner.token()).code()).isEqualTo("MAX_BANK_CARDS_REACHED");
        assertThat(call("GET", path, null, owner.token()).body()).hasSize(3);
        assertThat(call("GET", path, null, customer().token()).status()).isEqualTo(403);
    }

    @Test
    void appointmentCanBeBookedOnceAndCancelled() {
        Customer owner = customer();
        long branch = call("GET", "/api/branches", null, owner.token()).body().get(0).get("id").asLong();
        Map<String, Object> request = Map.of("branchId", branch, "type", "LOAN", "datetimeLocal",
                LocalDateTime.now().plusDays(2).truncatedTo(ChronoUnit.HOURS).toString());
        Answer booked = call("POST", "/api/appointments/me", request, owner.token());
        assertThat(booked.status()).isEqualTo(200);
        assertThat(call("POST", "/api/appointments/me", request, owner.token()).code()).isEqualTo("APPOINTMENT_ALREADY_EXISTS");
        String path = "/api/appointments/me/" + booked.body().get("id").asLong();
        assertThat(call("DELETE", path, null, customer().token()).status()).isEqualTo(403);
        assertThat(call("DELETE", path, null, owner.token()).status()).isEqualTo(200);
        assertThat(call("GET", "/api/appointments/me", null, owner.token()).body()).isEmpty();
    }

    @Test
    void profileAndAdminViewsWork() {
        Customer owner = customer();
        account(owner, "HUF", "0", "0", "0");
        assertThat(call("PUT", "/api/profile", Map.of("language", "en", "phoneNumber", "+3610000000"), owner.token()).status())
                .isEqualTo(200);
        assertThat(call("GET", "/api/profile", null, owner.token()).body().get("language").asString()).isEqualTo("en");
        Answer detail = call("GET", "/api/admin/users/" + owner.user().getId(), null, admin());
        assertThat(detail.body().get("accounts")).hasSize(1);
        assertThat(call("GET", "/api/admin/transactions?page=0&size=5", null, admin()).status()).isEqualTo(200);
        assertThat(call("GET", "/api/admin/account-packages", null, admin()).body().size()).isGreaterThanOrEqualTo(4);
    }

    @Test
    void debtRequestCanBeDeclined() {
        Customer requester = customer();
        Customer payer = customer();
        long target = account(requester, "HUF", "0", "0", "0");
        Map<String, Object> request = Map.of("recipientEmail", payer.user().getEmail(),
                "requesterAccountId", target, "amount", 10, "currency", "HUF");
        assertThat(call("POST", "/api/debt-requests", request, requester.token()).code()).isEqualTo("DEBT_REQUEST_CONTACT_REQUIRED");
        call("POST", "/api/contacts", Map.of("contactEmail", payer.user().getEmail()), requester.token());
        long id = call("POST", "/api/debt-requests", request, requester.token()).body().get("id").asLong();
        assertThat(call("GET", "/api/debt-requests/incoming", null, payer.token()).body()).hasSize(1);
        assertThat(call("POST", "/api/debt-requests/" + id + "/decline", null, payer.token()).status()).isEqualTo(200);
        assertThat(call("POST", "/api/debt-requests/" + id + "/accept", null, payer.token()).code()).isEqualTo("DEBT_REQUEST_NOT_PENDING");
    }
}
