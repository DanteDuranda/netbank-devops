package com.danteduranda.backend.dto.accountDto;

import lombok.Data;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@SuperBuilder
public class AccountResponseDto {
    private String accountNumber;
    private String iban;
    private String name;
    private String packageId;
    private String packageName;
    private BigDecimal balance;
    private String currency;
    private BigDecimal monthlyFee;
    private BigDecimal transactionFee;
    private BigDecimal exchangeFee;
    private LocalDateTime createdAt;
    private String status;
    private String type;
    private BigDecimal overdraftLimit;
    private BigDecimal interestRate;
}