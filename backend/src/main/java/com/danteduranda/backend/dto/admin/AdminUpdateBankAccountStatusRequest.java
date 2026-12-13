package com.danteduranda.backend.dto.admin;

import lombok.Data;

@Data
public class AdminUpdateBankAccountStatusRequest {
    /** ACTIVE, BLOCKED, or INACTIVE */
    private String status;
}
