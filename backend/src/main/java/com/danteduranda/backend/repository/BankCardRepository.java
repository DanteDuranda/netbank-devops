package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.account.BankCard;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface BankCardRepository extends JpaRepository<BankCard, Long> {
    List<BankCard> findByAccount_AccountNumberOrderByCreatedAtDesc(Long accountNumber);
    long countByAccount_AccountNumber(Long accountNumber);
    boolean existsByCardNumber(String cardNumber);
}

