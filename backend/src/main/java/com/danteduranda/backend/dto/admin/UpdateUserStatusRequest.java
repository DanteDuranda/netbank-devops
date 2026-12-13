package com.danteduranda.backend.dto.admin;

import lombok.Data;

@Data
public class UpdateUserStatusRequest {
    private String accountStatus;// ACTIVE, RESTRICTED, or SUSPENDED
}
