package com.danteduranda.backend.dto.admin;

import lombok.Data;

@Data
public class AdminConsolidateAccountsRequest {
    private Long fromAccountNumber;
    private Long toAccountNumber;
}
