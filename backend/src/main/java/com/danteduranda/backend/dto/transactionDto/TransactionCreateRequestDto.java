package com.danteduranda.backend.dto.transactionDto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class TransactionCreateRequestDto {
    private Long fromAccountId;
    private Long toAccountId;
    private BigDecimal value;
    private String description;
    private String recipientName;
    private Boolean saveContact;
}

