package com.danteduranda.backend.dto.accountDto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
public class BankCardResponseDto {
    private Long id;
    private Long accountNumber;
    private String cardName;
    private String cardBrand;
    private String cardType;
    private String cardNumber;
    private String cardNumberMasked;
    private LocalDate expirationDate;
    private String securityCode;
    private LocalDateTime createdAt;
}

