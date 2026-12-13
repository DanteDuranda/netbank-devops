package com.danteduranda.backend.service;

import com.danteduranda.backend.dto.admin.AdminAccountPackageCreateRequestDto;
import com.danteduranda.backend.entity.AccountPackage;
import com.danteduranda.backend.entity.account.AccountType;
import com.danteduranda.backend.repository.AccountPackageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class AccountPackageService {

    private static final Pattern ID_PATTERN = Pattern.compile("^[a-zA-Z0-9_-]{1,48}$");
    private static final Set<AccountType> ADMIN_PACKAGE_TYPES = EnumSet.of(AccountType.CURRENT, AccountType.SAVINGS);

    private final AccountPackageRepository accountPackageRepository;

    public List<AccountPackage> findAll() {
        return accountPackageRepository.findAll();
    }

    public List<AccountPackage> findAllActive() {
        return accountPackageRepository.findByActiveTrue();
    }

    @Transactional
    public AccountPackage setActiveForAdmin(String packageId, boolean active) {
        if (packageId == null || packageId.isBlank()) {
            throw new IllegalArgumentException("package-not-found");
        }
        AccountPackage entity = accountPackageRepository.findById(packageId.trim())
                .orElseThrow(() -> new IllegalArgumentException("package-not-found"));
        entity.setActive(active);
        return accountPackageRepository.save(entity);
    }

    @Transactional
    public AccountPackage createForAdmin(AdminAccountPackageCreateRequestDto dto) {
        if (dto == null) {
            throw new IllegalArgumentException("invalid-account-package-admin");
        }
        String id = dto.getId() == null ? "" : dto.getId().trim();
        if (!ID_PATTERN.matcher(id).matches()) {
            throw new IllegalArgumentException("invalid-account-package-admin");
        }
        if (accountPackageRepository.existsById(id)) {
            throw new IllegalStateException("package-id-exists");
        }
        String name = dto.getName() == null ? "" : dto.getName().trim();
        if (name.isEmpty() || name.length() > 50) {
            throw new IllegalArgumentException("invalid-account-package-admin");
        }
        AccountType accountType;
        try {
            accountType = AccountType.valueOf(
                    dto.getType() == null ? "" : dto.getType().trim().toUpperCase(Locale.ROOT)
            );
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("invalid-account-package-admin");
        }
        if (!ADMIN_PACKAGE_TYPES.contains(accountType)) {
            throw new IllegalArgumentException("invalid-account-package-admin");
        }
        if (dto.getMonthlyPrice() == null
                || dto.getTransactionFee() == null
                || dto.getExchangeFee() == null) {
            throw new IllegalArgumentException("invalid-account-package-admin");
        }
        BigDecimal monthly = dto.getMonthlyPrice().setScale(2, RoundingMode.HALF_UP);
        BigDecimal txFee = dto.getTransactionFee().setScale(4, RoundingMode.HALF_UP);
        BigDecimal exFee = dto.getExchangeFee().setScale(4, RoundingMode.HALF_UP);
        if (monthly.compareTo(BigDecimal.ZERO) < 0
                || txFee.compareTo(BigDecimal.ZERO) < 0
                || exFee.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("invalid-account-package-admin");
        }

        AccountPackage entity = new AccountPackage();
        entity.setId(id);
        entity.setName(name);
        entity.setCurrency("HUF");
        entity.setType(accountType.name());
        entity.setMonthlyPrice(monthly);
        entity.setTransactionFee(txFee);
        entity.setExchangeFee(exFee);
        entity.setActive(true);
        return accountPackageRepository.save(entity);
    }
}
