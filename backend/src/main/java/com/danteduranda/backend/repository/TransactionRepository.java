package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.Transaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    Optional<Transaction> findByFromAccountIdAndIdempotencyKey(Long fromAccountId, String idempotencyKey);

    List<Transaction> findByFromAccountIdInOrderByDateDescIdDesc(Collection<Long> fromAccountIds);

    List<Transaction> findByToAccountIdInOrderByDateDescIdDesc(Collection<Long> toAccountIds);

    Page<Transaction> findAllByOrderByDateDescIdDesc(Pageable pageable);
}

