package com.danteduranda.backend.dto;

public class AuthResponse {
    private String accessToken;
    /** {@code hu} or {@code en}; omitted for error responses */
    private String language;
    /** {@code USER} or {@code ADMIN} */
    private String role;
    /** Account lifecycle status, e.g. {@code ACTIVE}, {@code RESTRICTED} */
    private String accountStatus;

    public AuthResponse() {}

    public AuthResponse(String accessToken) {
        this.accessToken = accessToken;
    }

    public AuthResponse(String accessToken, String language) {
        this.accessToken = accessToken;
        this.language = language;
    }

    public String getAccessToken() {
        return accessToken;
    }

    public void setAccessToken(String accessToken) {
        this.accessToken = accessToken;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getAccountStatus() {
        return accountStatus;
    }

    public void setAccountStatus(String accountStatus) {
        this.accountStatus = accountStatus;
    }
}