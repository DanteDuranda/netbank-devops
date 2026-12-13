package com.danteduranda.backend;

import com.danteduranda.backend.security.JwtService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AccessTests extends IntegrationTest {

    private String admin() {
        return login("admin@netbank.test", "teszt-admin-jelszo");
    }

    /** Első felhasználói folyamat: regisztráció, jóváhagyás, belépés, számlanyitás. */
    @Test
    void registrationNeedsApprovalBeforeLogin() {
        String name = "uj" + UUID.randomUUID().toString().substring(0, 8);
        String email = name + "@example.test";
        Map<String, String> credentials = Map.of("email", email, "password", PASSWORD);
        assertThat(call("POST", "/api/auth/register", Map.of("username", name, "email", email, "password", PASSWORD,
                "surName", "Új", "foreName", "Ügyfél"), null).status()).isEqualTo(200);
        assertThat(call("POST", "/api/auth/login", credentials, null).body().get("messageKey").asString())
                .isEqualTo("AUTH.ERROR.PENDING_APPROVAL");

        long id = users.findByEmail(email).orElseThrow().getId();
        assertThat(call("POST", "/api/admin/registrations/" + id + "/approve", null, admin()).status()).isLessThan(300);

        String token = login(email, PASSWORD);
        Answer opened = call("POST", "/api/accounts",
                Map.of("packageId", "smart", "accountName", "Első", "currency", "HUF"), token);
        assertThat(opened.status()).isEqualTo(200);
        assertThat(call("GET", "/api/accounts/me", null, token).body()).hasSize(1);
    }

    /** Az eredeti kódban bármelyik ügyfél lekérdezhette más számláját. */
    @Test
    void accountDetailsAreVisibleOnlyToTheOwner() {
        Customer owner = customer();
        long number = account(owner, "HUF", "500", "0", "0");
        String path = "/api/accounts/detailed/" + number;

        assertThat(call("GET", path, null, owner.token()).body().get("balance").asInt()).isEqualTo(500);
        Answer stranger = call("GET", path, null, customer().token());
        assertThat(stranger.status()).isEqualTo(403);
        assertThat(stranger.body().has("balance")).isFalse();
    }

    /** Az eredeti kódban 10 párhuzamos nyitásból 9 hibára futott. */
    @Test
    void parallelOpeningsGetDifferentNumbers() throws Exception {
        Customer owner = customer();
        List<Answer> opened = parallel(20, () -> call("POST", "/api/accounts",
                Map.of("packageId", "smart", "accountName", "Párhuzamos", "currency", "HUF"), owner.token()));

        assertThat(opened).allMatch(a -> a.status() == 200);
        assertThat(opened.stream().map(a -> a.body().get("accountNumber").asString()).distinct()).hasSize(20);
    }

    @Test
    void accountWithMoneyCannotBeClosed() {
        Customer owner = customer();
        long full = account(owner, "HUF", "1", "0", "0");
        long empty = account(owner, "HUF", "0", "0", "0");
        assertThat(call("PATCH", "/api/accounts/" + full + "/deactivate", null, owner.token()).code()).isEqualTo("NON_ZERO_BALANCE");
        assertThat(call("PATCH", "/api/accounts/" + empty + "/deactivate", null, customer().token()).status()).isEqualTo(403);
        assertThat(call("PATCH", "/api/accounts/" + empty + "/deactivate", null, owner.token()).status()).isEqualTo(200);
    }

    @Test
    void adminApiIsClosedForCustomersAndAnonymous() {
        assertThat(call("GET", "/api/admin/users", null, customer().token()).status()).isEqualTo(403);
        assertThat(call("GET", "/api/admin/users", null, null).status()).isEqualTo(403);
        assertThat(call("GET", "/api/accounts/me", null, "ervenytelen.token.ertek").status()).isEqualTo(403);
        assertThat(call("GET", "/api/admin/users", null, admin()).status()).isEqualTo(200);
    }

    @Test
    void suspendedCustomerIsLockedOutEvenWithAValidToken() {
        Customer customer = customer();
        assertThat(call("GET", "/api/accounts/me", null, customer.token()).status()).isEqualTo(200);
        assertThat(call("PATCH", "/api/admin/users/" + customer.user().getId() + "/status",
                Map.of("accountStatus", "SUSPENDED"), admin()).status()).isLessThan(300);
        assertThat(call("GET", "/api/accounts/me", null, customer.token()).status()).isEqualTo(403);
    }

    @Test
    void demoCustomersUseThePasswordFromTheEnvironment() {
        assertThat(login("judit@demo.netbank.test", "teszt-demo-jelszo")).isNotBlank();
        assertThat(call("POST", "/api/auth/login", Map.of("email", "judit@demo.netbank.test", "password", "!"), null).status())
                .isEqualTo(401);
    }

    @Test
    void weakSigningKeyStopsTheApplication() {
        assertThatThrownBy(() -> new JwtService("rovid", "rovid")).hasMessageContaining("not secure enough");
    }

    @Test
    void probesAndVersionWorkWithoutLogin() {
        assertThat(call("GET", "/livez", null, null).status()).isEqualTo(200);
        assertThat(call("GET", "/readyz", null, null).status()).isEqualTo(200);
        assertThat(call("GET", "/api/version", null, null).body().get("schema").asString()).isEqualTo("4");
        assertThat(call("GET", "/actuator/prometheus", null, null).status()).as("a fő porton nincs metrika").isNotEqualTo(200);
    }
}
