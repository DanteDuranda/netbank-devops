package com.danteduranda.backend.dto.admin;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

@Data
@Builder
public class AdminUserSummaryDto {
    private Long id;
    private String email;
    private String username;
    private String foreName;
    private String surName;
    private String role;
    private String accountStatus;
    private String phoneNumber;
    private LocalDateTime createdAt;
}
