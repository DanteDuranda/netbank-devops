package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.DebtRequest;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface DebtRequestRepository extends JpaRepository<DebtRequest, Long> {

    /** Zárolva olvas: ugyanazt a kérést két párhuzamos elfogadás sem fizetheti ki kétszer. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select d from DebtRequest d where d.id = :id")
    Optional<DebtRequest> findByIdForUpdate(@Param("id") Long id);

    List<DebtRequest> findByRequesterIdOrderByCreatedAtDesc(Long requesterId);
    List<DebtRequest> findByRecipientIdOrderByCreatedAtDesc(Long recipientId);
}
