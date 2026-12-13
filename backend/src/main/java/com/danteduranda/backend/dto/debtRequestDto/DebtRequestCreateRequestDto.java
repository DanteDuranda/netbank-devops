package com.danteduranda.backend.dto.debtRequestDto;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class DebtRequestCreateRequestDto {
    private String recipientEmail;
    private Long requesterAccountId;
    private BigDecimal amount;
    private String currency;
    private String description;
}
