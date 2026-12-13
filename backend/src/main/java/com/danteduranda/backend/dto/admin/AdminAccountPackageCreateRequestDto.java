package com.danteduranda.backend.dto.admin;

import lombok.Data;

import java.math.BigDecimal;

@Data
public class AdminAccountPackageCreateRequestDto {
    /** Unique key, e.g. smart, premium_custom */
    private String id;
    private String name;
    private String currency;
    /** CURRENT, SAVINGS, or SECURITIES */
    private String type;
    private BigDecimal monthlyPrice;
    private BigDecimal transactionFee;
    private BigDecimal exchangeFee;
}
