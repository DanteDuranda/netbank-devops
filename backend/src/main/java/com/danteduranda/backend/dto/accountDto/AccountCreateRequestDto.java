package com.danteduranda.backend.dto.accountDto;

import lombok.Data;

@Data
public class AccountCreateRequestDto {
    private String packageId;
    private String accountName;
    private String currency;
}

