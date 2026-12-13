package com.danteduranda.backend.dto.transactionDto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class TransactionResponseDto {
    private Long id;
    private BigDecimal value;
    private BigDecimal transactionFee;
    private BigDecimal conversionFee;
    private String currency;
    private Long fromAccountId;
    private String fromAccountName;
    private Long toAccountId;
    private String toAccountName;
    private String description;
    private String direction;
    private LocalDateTime date;
}

