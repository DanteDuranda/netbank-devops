package com.danteduranda.backend.entity.account;

import com.danteduranda.backend.entity.User;
import jakarta.persistence.*;
import org.hibernate.annotations.DynamicUpdate;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.ToString;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.time.LocalDateTime;

// Csak a módosult oszlopot írja: egy státuszváltás nem állíthat vissza régi egyenleget.
@DynamicUpdate
@Entity
@Table(name = "accounts")
@Data
public class Account {

    @Id
    private Long accountNumber;

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false)
    private User owner;

    private String iban;

    private String name;

    private String packageId;

    private String packageName;

    @Column(precision = 19, scale = 2)
    private BigDecimal monthlyFee;

    @Column(precision = 19, scale = 4)
    private BigDecimal transactionFee;

    @Column(precision = 19, scale = 4)
    private BigDecimal exchangeFee;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private AccountType type;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal balance;

    @Column(nullable = false, length = 3)
    private String currency;

    // CURRENT account specific
    @Column(precision = 19, scale = 2)
    private BigDecimal overdraftLimit;

    // SAVINGS account specific
    @Column(precision = 5, scale = 2)
    private BigDecimal interestRate;

    @OneToMany(mappedBy = "account", cascade = CascadeType.ALL, orphanRemoval = true)
    @ToString.Exclude
    @EqualsAndHashCode.Exclude
    private List<BankCard> bankCards = new ArrayList<>();

    @Column(nullable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private AccountStatus status;

    @PrePersist
    public void prePersist() {
        if (status == null) {
            status = AccountStatus.ACTIVE;
        }
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    public void deposit(BigDecimal amount) {
        setBalance(getBalance().add(amount));
    }

    public void withdraw(BigDecimal amount) {
        if (type == AccountType.CURRENT) {
            BigDecimal allowed = getBalance().add(
                    overdraftLimit != null ? overdraftLimit : BigDecimal.ZERO
            );
            if (allowed.compareTo(amount) < 0) {
                throw new IllegalArgumentException("Insufficient funds including overdraft.");
            }
        } else {
            if (getBalance().compareTo(amount) < 0) {
                throw new IllegalArgumentException("Insufficient funds.");
            }
        }
        setBalance(getBalance().subtract(amount));
    }

    public enum AccountStatus {
        ACTIVE,
        BLOCKED,
        INACTIVE;

        public boolean canWithdraw() {
            return this == ACTIVE;
        }

        public boolean canDeposit() {
            return this == ACTIVE || this == BLOCKED; // csoro had durrantsa a penzt a blokkolt szamlara is
        }

    }
}