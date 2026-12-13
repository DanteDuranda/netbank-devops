package com.danteduranda.backend.security;

import com.danteduranda.backend.entity.UserAccountStatus;
import com.danteduranda.backend.entity.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.userdetails.UserDetails;

import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    private final SecretKey accessKey;
    private final SecretKey refreshKey;

    private static final long ACCESS_EXPIRATION = 1000L * 60 * 5; // 5 m
    public static final long REFRESH_EXPIRATION = 1000L * 60 * 30; // 30 min

    /** A hmacShaKeyFor 32 bájtnál rövidebb titokra kivételt dob: gyenge kulccsal nem indulunk el. */
    public JwtService(@Value("${netbank.jwt.access-secret}") String accessSecret,
                      @Value("${netbank.jwt.refresh-secret}") String refreshSecret) {
        this.accessKey = Keys.hmacShaKeyFor(accessSecret.getBytes(StandardCharsets.UTF_8));
        this.refreshKey = Keys.hmacShaKeyFor(refreshSecret.getBytes(StandardCharsets.UTF_8));
    }

    public String generateAccessToken(UserDetails userDetails) {
        var builder = Jwts.builder()
                .subject(userDetails.getUsername())
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + ACCESS_EXPIRATION));
        if (userDetails instanceof AppUserDetails aud) {
            var u = aud.getUser();
            var role = u.getRole() == null ? UserRole.USER : u.getRole();
            var status = u.getAccountStatus() == null ? UserAccountStatus.ACTIVE : u.getAccountStatus();
            builder.claim("role", role.name());
            builder.claim("acct", status.name());
        } else {
            builder.claim("role", "USER");
            builder.claim("acct", "ACTIVE");
        }
        return builder.signWith(accessKey).compact();
    }

    public String generateRefreshToken(UserDetails userDetails) {
        return Jwts.builder()
                .subject(userDetails.getUsername())
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + REFRESH_EXPIRATION))
                .signWith(refreshKey)
                .compact();
    }

    public String extractUsernameFromAccessToken(String token) {
        return extractAccessClaim(token, Claims::getSubject);
    }

    public String extractUsernameFromRefreshToken(String token) {
        return extractRefreshClaim(token, Claims::getSubject);
    }

    public <T> T extractAccessClaim(String token, Function<Claims, T> resolver) {
        Claims claims = Jwts.parser()
                .verifyWith(accessKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        return resolver.apply(claims);
    }

    public <T> T extractRefreshClaim(String token, Function<Claims, T> resolver) {
        Claims claims = Jwts.parser()
                .verifyWith(refreshKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        return resolver.apply(claims);
    }

    public boolean isAccessTokenValid(String token, UserDetails userDetails) {
        String username = extractUsernameFromAccessToken(token);
        return username.equals(userDetails.getUsername()) && !isAccessTokenExpired(token);
    }

    public boolean isRefreshTokenValid(String token, UserDetails userDetails) {
        String username = extractUsernameFromRefreshToken(token);
        return username.equals(userDetails.getUsername()) && !isRefreshTokenExpired(token);
    }

    private boolean isAccessTokenExpired(String token) {
        Date expiration = extractAccessClaim(token, Claims::getExpiration);
        return expiration.before(new Date());
    }

    private boolean isRefreshTokenExpired(String token) {
        Date expiration = extractRefreshClaim(token, Claims::getExpiration);
        return expiration.before(new Date());
    }
}