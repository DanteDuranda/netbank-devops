package com.danteduranda.backend.dto.accountDto;

import lombok.Data;
import lombok.experimental.SuperBuilder;

@Data
@SuperBuilder
public class ForeignCurrencyAccountDto extends AccountResponseDto {
    private String foreignCurrency;
}