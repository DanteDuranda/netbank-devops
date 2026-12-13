package com.danteduranda.backend.entity.account;

import java.math.BigDecimal;

public interface AccountOperations {
    void deposit(BigDecimal amount);
    void withdraw(BigDecimal amount);
    String getAccountTypeCode();
}