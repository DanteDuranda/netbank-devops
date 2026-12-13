package com.danteduranda.backend.controller;

import com.danteduranda.backend.dto.AuthResponse;
import com.danteduranda.backend.dto.LoginRequestDTO;
import com.danteduranda.backend.dto.RegisterRequestDTO;
import com.danteduranda.backend.dto.RegistrationPendingResponse;
import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.UserAccountStatus;
import com.danteduranda.backend.entity.UserRole;
import com.danteduranda.backend.repository.UserRepository;
import com.danteduranda.backend.security.CustomUserDetailsService;
import com.danteduranda.backend.security.JwtService;
import com.danteduranda.backend.security.PasswordConfig;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.authentication.LockedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final CustomUserDetailsService userDetailsService;
    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final PasswordConfig passwordConfig;

    public AuthController(
            AuthenticationManager authenticationManager,
            CustomUserDetailsService userDetailsService,
            JwtService jwtService,
            UserRepository userRepository,
            PasswordConfig passwordConfig
    ) {
        this.authenticationManager = authenticationManager;
        this.userDetailsService = userDetailsService;
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.passwordConfig = passwordConfig;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequestDTO request, HttpServletResponse response) {
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(
                            request.getEmail(),
                            request.getPassword()
                    )
            );
        } catch (BadCredentialsException e) {
            return ResponseEntity.status(401).body(new AuthResponse(null));
        } catch (DisabledException e) {
            return ResponseEntity.status(403).body(Map.of("messageKey", "AUTH.ERROR.PENDING_APPROVAL"));
        } catch (LockedException e) {
            return ResponseEntity.status(403).body(Map.of("messageKey", "AUTH.ERROR.ACCOUNT_SUSPENDED"));
        } catch (AuthenticationException e) {
            return ResponseEntity.status(401).build();
        }

        UserDetails userDetails = userDetailsService.loadUserByUsername(request.getEmail());

        String accessToken = jwtService.generateAccessToken(userDetails);
        String refreshToken = jwtService.generateRefreshToken(userDetails);

        ResponseCookie refreshCookie = ResponseCookie.from("refreshToken", refreshToken)
                .httpOnly(true)
                .secure(false)
                .path("/api/auth")
                .maxAge(JwtService.REFRESH_EXPIRATION / 1000)
                .sameSite("Lax")
                .build();

        response.addHeader(HttpHeaders.SET_COOKIE, refreshCookie.toString());

        AuthResponse authResponse = new AuthResponse();
        authResponse.setAccessToken(accessToken);
        userRepository.findByEmail(request.getEmail()).ifPresent(u -> applyUserToAuthResponse(u, authResponse));
        if (authResponse.getLanguage() == null) {
            authResponse.setLanguage("hu");
        }
        return ResponseEntity.ok(authResponse);
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequestDTO request, HttpServletResponse response) {
        if (request.getEmail() == null || request.getEmail().isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "EMAIL_REQUIRED"));
        }

        if (request.getPassword() == null || request.getPassword().isBlank()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "PASSWORD_REQUIRED"));
        }

        if (userRepository.existsByEmail(request.getEmail())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "EMAIL_ALREADY_EXISTS"));
        }

        User user = new User();
        user.setUsername(request.getUsername());
        user.setEmail(request.getEmail());
        user.setSurName(request.getSurName());
        user.setForeName(request.getForeName());
        user.setHsdPw(this.passwordConfig.passwordEncoder().encode(request.getPassword()));
        user.setLanguage("hu");
        user.setRole(UserRole.USER);
        user.setAccountStatus(UserAccountStatus.PENDING_APPROVAL);

        userRepository.save(user);

        return ResponseEntity.ok(new RegistrationPendingResponse("REGISTRATION_PENDING_APPROVAL"));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthResponse> refresh(HttpServletRequest request) {
        String refreshToken = extractRefreshTokenFromCookies(request);

        if (refreshToken == null) {
            return ResponseEntity.status(401).build();
        }

        try {
            String email = jwtService.extractUsernameFromRefreshToken(refreshToken);
            UserDetails userDetails = userDetailsService.loadUserByUsername(email);

            if (!jwtService.isRefreshTokenValid(refreshToken, userDetails)) {
                return ResponseEntity.status(401).build();
            }

            String newAccessToken = jwtService.generateAccessToken(userDetails);
            AuthResponse authResponse = new AuthResponse();
            authResponse.setAccessToken(newAccessToken);
            userRepository.findByEmail(email).ifPresent(u -> applyUserToAuthResponse(u, authResponse));
            if (authResponse.getLanguage() == null) {
                authResponse.setLanguage("hu");
            }
            return ResponseEntity.ok(authResponse);

        } catch (JwtException | IllegalArgumentException e) {
            return ResponseEntity.status(401).build();
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse response) {
        ResponseCookie deleteCookie = ResponseCookie.from("refreshToken", "")
                .httpOnly(true)
                .secure(false) // true in production with HTTPS
                .path("/api/auth")
                .maxAge(0)
                .sameSite("Lax")
                .build();

        response.addHeader(HttpHeaders.SET_COOKIE, deleteCookie.toString());
        return ResponseEntity.ok().build();
    }

    private String extractRefreshTokenFromCookies(HttpServletRequest request) {
        if (request.getCookies() == null) return null;

        for (Cookie cookie : request.getCookies()) {
            if ("refreshToken".equals(cookie.getName())) {
                return cookie.getValue();
            }
        }

        return null;
    }

    private static String normalizeLanguage(String stored) {
        if (stored == null || stored.isBlank()) {
            return "hu";
        }
        String s = stored.trim().toLowerCase(Locale.ROOT);
        return "en".equals(s) ? "en" : "hu";
    }

    private void applyUserToAuthResponse(User u, AuthResponse authResponse) {
        authResponse.setLanguage(normalizeLanguage(u.getLanguage()));
        UserRole r = u.getRole() == null ? UserRole.USER : u.getRole();
        authResponse.setRole(r.name());
        UserAccountStatus s = u.getAccountStatus() == null ? UserAccountStatus.ACTIVE : u.getAccountStatus();
        authResponse.setAccountStatus(s.name());
    }
}