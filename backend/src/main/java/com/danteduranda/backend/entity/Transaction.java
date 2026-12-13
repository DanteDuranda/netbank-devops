package com.danteduranda.backend.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "transactions")
@Data
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal value;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal transactionFee;

    @Column(precision = 19, scale = 2)
    private BigDecimal conversionFee;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(nullable = false)
    private Long fromAccountId;

    @Column(nullable = false)
    private Long toAccountId;

    @Column(nullable = true, length = 128)
    private String description;

    /** Az utalást kérő kliens kulcsa: ugyanazzal a kulccsal csak egyszer mozog pénz. */
    @Column(length = 64)
    private String idempotencyKey;

    @Column(nullable = false)
    private LocalDateTime date;

    @PrePersist
    public void prePersist() {
        if (date == null) {
            date = LocalDateTime.now();
        }
    }
}

