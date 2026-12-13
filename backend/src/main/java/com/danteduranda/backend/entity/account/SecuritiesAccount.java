package com.danteduranda.backend.entity.account;

import com.danteduranda.backend.entity.User;
import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "securities_accounts")
@Data
public class SecuritiesAccount {

    @Id
    private Long accountNumber;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false)
    private User owner;

    @Column(nullable = true)
    private String iban;

    @Column(nullable = true)
    private String name;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal balance;

    @Column(nullable = false, length = 3)
    private String currency;

    @Column(nullable = false)
    private String investmentProfile;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private Account.AccountStatus status;

    @PrePersist
    public void prePersist() {
        if (status == null) {
            status = Account.AccountStatus.ACTIVE;
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}