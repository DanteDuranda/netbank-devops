package com.danteduranda.backend.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.ColumnDefault;

import java.math.BigDecimal;

@Entity
@Table(name = "account_packages")
@Data
public class AccountPackage {

    @Id
    private String id;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(nullable = false, length = 3)
    private String currency; // nicns hasznalva mar elvileg, tul macera lett volna es nincs idom ra, majd vegig kene torolni a kodban

    @Column(nullable = false, length = 20)
    private String type; // CURRENT, SAVINGS, SECURITIES (nem lett implementalva az utolso, reszvenyek lettek volna)

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal monthlyPrice;

    @Column(nullable = false, precision = 10, scale = 4)
    private BigDecimal transactionFee;

    @Column(nullable = false, precision = 10, scale = 4)
    private BigDecimal exchangeFee;

    /** When false, package is hidden from new account creation but kept in DB. */
    @Column(nullable = false)
    @ColumnDefault("true")
    private boolean active = true;
}

