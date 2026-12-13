package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.AccountPackage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AccountPackageRepository extends JpaRepository<AccountPackage, String> {
    List<AccountPackage> findByActiveTrue();
}

