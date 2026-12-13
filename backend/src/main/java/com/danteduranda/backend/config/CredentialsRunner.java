package com.danteduranda.backend.config;

import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.UserAccountStatus;
import com.danteduranda.backend.entity.UserRole;
import com.danteduranda.backend.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Az admin és a kitalált ügyfelek jelszavát a környezetből (Kubernetes Secret, .env) állítja be.
 * Minden induláskor összeveti a tárolt hash-sel, ezért a jelszócseréhez elég a titok és egy újraindítás.
 */
@Component
public class CredentialsRunner implements ApplicationRunner {

    static final String DEMO_DOMAIN = "@demo.netbank.test";

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JdbcClient jdbc;
    private final String adminEmail;
    private final String adminPassword;
    private final String demoPassword;

    public CredentialsRunner(UserRepository users, PasswordEncoder encoder, JdbcClient jdbc,
                             @Value("${netbank.admin.email}") String adminEmail,
                             @Value("${netbank.admin.password}") String adminPassword,
                             @Value("${netbank.demo.password}") String demoPassword) {
        this.users = users;
        this.encoder = encoder;
        this.jdbc = jdbc;
        this.adminEmail = adminEmail;
        this.adminPassword = adminPassword;
        this.demoPassword = demoPassword;
        if (adminPassword.length() < 12) {
            throw new IllegalStateException("ADMIN_PASSWORD legalább 12 karakter legyen");
        }
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // Több példány indulhat egyszerre; a zár miatt csak az első hozza létre az admint.
        jdbc.sql("SELECT pg_advisory_xact_lock(727001)").query(rs -> { });
        User admin = users.findByEmail(adminEmail).orElseGet(this::newAdmin);
        setPassword(admin, adminPassword);
        if (!demoPassword.isBlank()) {
            users.findByEmailContainingIgnoreCase(DEMO_DOMAIN).stream()
                    .filter(user -> user.getRole() == UserRole.USER)
                    .forEach(user -> setPassword(user, demoPassword));
        }
    }

    private User newAdmin() {
        User user = new User();
        user.setUsername("admin");
        user.setEmail(adminEmail);
        user.setSurName("Admin");
        user.setForeName("System");
        user.setLanguage("hu");
        user.setRole(UserRole.ADMIN);
        user.setAccountStatus(UserAccountStatus.ACTIVE);
        return user;
    }

    private void setPassword(User user, String password) {
        if (user.getHsdPw() == null || !encoder.matches(password, user.getHsdPw())) {
            user.setHsdPw(encoder.encode(password));
            users.save(user);
        }
    }
}
