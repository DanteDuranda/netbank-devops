package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.account.Account;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AccountRepository extends JpaRepository<Account, Long> {
    List<Account> findByOwnerId(Long ownerId);
    List<Account> findByOwnerEmail(String ownerEmail);
    Optional<Account> findByAccountNumber(Long accountNumber);
    Optional<Account> findByAccountNumberAndOwnerEmail(Long accountNumber, String ownerEmail);
}