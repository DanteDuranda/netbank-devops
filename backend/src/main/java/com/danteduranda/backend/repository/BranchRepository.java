package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.appointment.Branch;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BranchRepository extends JpaRepository<Branch, Long> {
    boolean existsByNameIgnoreCase(String name);
}

