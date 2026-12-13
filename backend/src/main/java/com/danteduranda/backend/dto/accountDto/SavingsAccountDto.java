package com.danteduranda.backend.dto.accountDto;

import lombok.Data;
import lombok.experimental.SuperBuilder;

import java.math.BigDecimal;

@Data
@SuperBuilder
public class SavingsAccountDto extends AccountResponseDto {
    private BigDecimal interestRate;
}