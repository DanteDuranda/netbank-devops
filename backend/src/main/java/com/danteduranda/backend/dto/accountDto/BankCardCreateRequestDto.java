package com.danteduranda.backend.dto.accountDto;

import lombok.Data;

@Data
public class BankCardCreateRequestDto {
    private String brand;
    private String cardType;
    private String cardName;
}

