package com.danteduranda.backend.entity;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Data
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String username;

    @Column(unique = true, nullable = false)
    private String email;

    @Column(nullable = false)
    private String hsdPw;

    @Column(nullable = false)
    private String surName;

    @Column(nullable = false)
    private String foreName;

    private String phoneNumber;

    @Column(columnDefinition = "text")
    private String profilePicture; // base64

    /**
     * UI language: {@code hu} (default) or {@code en}.
     */
    @Column(length = 10)
    private String language;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private UserRole role;

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    private UserAccountStatus accountStatus;

    private LocalDateTime createdAt;

    @PrePersist
    public void prePersistUser() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
        if (role == null) {
            role = UserRole.USER;
        }
        if (accountStatus == null) {
            accountStatus = UserAccountStatus.ACTIVE;
        }
    }
}