package com.danteduranda.backend.controller;

import com.danteduranda.backend.entity.AccountPackage;
import com.danteduranda.backend.service.AccountPackageService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/packages")
public class AccountPackageController {

    private final AccountPackageService accountPackageService;

    public AccountPackageController(AccountPackageService accountPackageService) {
        this.accountPackageService = accountPackageService;
    }

    @GetMapping
    public List<AccountPackage> getAllPackages() {
        return accountPackageService.findAllActive();
    }
}

