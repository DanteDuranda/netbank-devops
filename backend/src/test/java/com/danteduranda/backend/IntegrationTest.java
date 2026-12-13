package com.danteduranda.backend;

import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.UserAccountStatus;
import com.danteduranda.backend.entity.UserRole;
import com.danteduranda.backend.entity.account.Account;
import com.danteduranda.backend.entity.account.AccountType;
import com.danteduranda.backend.repository.AccountRepository;
import com.danteduranda.backend.repository.UserRepository;
import com.sun.net.httpserver.HttpServer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

/** Valódi HTTP-kérések valódi PostgreSQL-en; csak az árfolyam-szolgáltató helyettesített. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "management.server.port=0",
        "netbank.jwt.access-secret=teszt-access-titok-legalabb-32-bajt-hosszu",
        "netbank.jwt.refresh-secret=teszt-refresh-titok-legalabb-32-bajt-hosszu",
        "netbank.admin.password=teszt-admin-jelszo",
        "netbank.demo.password=teszt-demo-jelszo",
        "netbank.rates.api-key=titkos-kulcs-a-naplo-teszthez",
        "netbank.rates.refresh-interval=1h",
        "spring.flyway.locations=classpath:db/migration,classpath:db/demo"
})
public abstract class IntegrationTest {

    protected static final String PASSWORD = "ugyfel-jelszo";
    /** A helyettesített szolgáltató válaszkódja; a kiesést ezzel játsszuk el. */
    protected static final AtomicInteger RATE_STATUS = new AtomicInteger(200);
    private static final HttpServer RATES = startRates();
    private static final AtomicLong NUMBERS = new AtomicLong(System.nanoTime() / 1000);
    private static final JsonMapper JSON = new JsonMapper();

    @LocalServerPort
    int port;
    @Autowired
    protected UserRepository users;
    @Autowired
    protected AccountRepository accounts;
    @Autowired
    protected PasswordEncoder encoder;
    @Autowired
    protected JdbcClient jdbc;
    private final HttpClient http = HttpClient.newHttpClient();

    public record Answer(int status, JsonNode body) {
        public String code() {
            return body.path("code").asString("");
        }
    }

    public record Customer(User user, String token) {
    }

    @DynamicPropertySource
    static void rates(DynamicPropertyRegistry registry) {
        registry.add("netbank.rates.url", () -> "http://127.0.0.1:" + RATES.getAddress().getPort());
    }

    private static HttpServer startRates() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
            server.createContext("/", exchange -> {
                byte[] body = """
                        {"result":"success","conversion_rates":{"HUF":400,"EUR":0.0025,"USD":0.5}}
                        """.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(RATE_STATUS.get(), body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            });
            server.start();
            return server;
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
    }

    protected Answer call(String method, String path, Object body, String token, String... headers) {
        try {
            var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                    .header("Content-Type", "application/json")
                    .method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                            : HttpRequest.BodyPublishers.ofString(JSON.writeValueAsString(body)));
            if (token != null) {
                request.header("Authorization", "Bearer " + token);
            }
            if (headers.length > 0) {
                request.headers(headers);
            }
            HttpResponse<String> response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            String text = response.body().isBlank() ? "{}" : response.body();
            return new Answer(response.statusCode(), JSON.readTree(text));
        } catch (java.io.IOException | InterruptedException e) {
            throw new IllegalStateException(e);
        }
    }

    protected String login(String email, String password) {
        Answer answer = call("POST", "/api/auth/login", java.util.Map.of("email", email, "password", password), null);
        if (answer.status() != 200) {
            throw new IllegalStateException("login: " + answer);
        }
        return answer.body().get("accessToken").asString();
    }

    protected Customer customer() {
        String name = "t" + UUID.randomUUID().toString().substring(0, 12);
        User user = new User();
        user.setUsername(name);
        user.setEmail(name + "@example.test");
        user.setSurName("Teszt");
        user.setForeName("Elek");
        user.setHsdPw(encoder.encode(PASSWORD));
        user.setRole(UserRole.USER);
        user.setAccountStatus(UserAccountStatus.ACTIVE);
        users.save(user);
        return new Customer(user, login(user.getEmail(), PASSWORD));
    }

    /** transactionFee és exchangeFee százalékban értendő. */
    protected long account(Customer owner, String currency, String balance, String transactionFee, String exchangeFee) {
        Account account = new Account();
        account.setAccountNumber(NUMBERS.incrementAndGet());
        account.setOwner(owner.user());
        account.setName("teszt");
        account.setType(AccountType.CURRENT);
        account.setCurrency(currency);
        account.setBalance(new BigDecimal(balance));
        account.setTransactionFee(new BigDecimal(transactionFee));
        account.setExchangeFee(new BigDecimal(exchangeFee));
        account.setOverdraftLimit(BigDecimal.ZERO);
        return accounts.save(account).getAccountNumber();
    }

    protected BigDecimal balance(long accountNumber) {
        return accounts.findById(accountNumber).orElseThrow().getBalance();
    }

    protected static <T> List<T> parallel(int count, Callable<T> task) throws Exception {
        try (var pool = new AutoPool(Math.min(count, 20))) {
            List<Future<T>> futures = new java.util.ArrayList<>();
            for (int i = 0; i < count; i++) {
                futures.add(pool.executor.submit(task));
            }
            List<T> results = new java.util.ArrayList<>();
            for (Future<T> future : futures) {
                results.add(future.get(60, java.util.concurrent.TimeUnit.SECONDS));
            }
            return results;
        }
    }

    private record AutoPool(java.util.concurrent.ExecutorService executor) implements AutoCloseable {
        AutoPool(int threads) {
            this(Executors.newFixedThreadPool(threads));
        }

        @Override
        public void close() {
            executor.shutdownNow();
        }
    }
}
