package com.danteduranda.backend.service;

import com.danteduranda.backend.dto.accountDto.AccountCreateRequestDto;
import com.danteduranda.backend.dto.accountDto.AccountResponseDto;
import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.account.*;
import com.danteduranda.backend.entity.AccountPackage;
import com.danteduranda.backend.repository.AccountRepository;
import com.danteduranda.backend.repository.AccountPackageRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class AccountService {

    private static final Set<String> SUPPORTED_CURRENCIES = Set.of("HUF", "EUR", "USD");

    private final AccountRepository accountRepository;
    private final AccountPackageRepository accountPackageRepository;
    private final UserActivityPolicy userActivityPolicy;
    @PersistenceContext
    private EntityManager entityManager;

    @Transactional
    public AccountResponseDto createAccount(String ownerEmail, AccountCreateRequestDto requestDto) {
        userActivityPolicy.assertMayInitiateBankingWrites(ownerEmail);
        if (requestDto == null || requestDto.getAccountName() == null || requestDto.getAccountName().trim().isEmpty()) {
            throw new IllegalArgumentException("invalid-account-name");
        }

        AccountPackage dbPackage = accountPackageRepository.findById(requestDto.getPackageId())
                .orElseThrow(() -> new IllegalArgumentException("invalid-account-package"));
        if (!dbPackage.isActive()) {
            throw new IllegalArgumentException("invalid-account-package");
        }

        String requestedCurrency = requestDto.getCurrency() == null ? null : requestDto.getCurrency().trim().toUpperCase();
        String finalCurrency = (requestedCurrency == null || requestedCurrency.isEmpty())
                ? dbPackage.getCurrency()
                : requestedCurrency;

        if (!SUPPORTED_CURRENCIES.contains(finalCurrency)) {
            throw new IllegalArgumentException("invalid-account-currency");
        }

        User owner = entityManager.createQuery(
                        "select u from User u where u.email = :email",
                        User.class
                )
                .setParameter("email", ownerEmail)
                .getSingleResult();

        Account account = new Account();
        Long accountNumber = nextMockAccountNumber(dbPackage.getId());
        account.setAccountNumber(accountNumber);
        account.setOwner(owner);
        account.setName(requestDto.getAccountName().trim());
        account.setIban(generateMockIban(accountNumber));
        account.setPackageId(dbPackage.getId());
        account.setPackageName(dbPackage.getName());
        account.setType(AccountType.valueOf(dbPackage.getType()));
        account.setCurrency(finalCurrency);
        account.setMonthlyFee(dbPackage.getMonthlyPrice());
        account.setTransactionFee(dbPackage.getTransactionFee());
        account.setExchangeFee(dbPackage.getExchangeFee());
        account.setOverdraftLimit(BigDecimal.ZERO);
        account.setInterestRate(BigDecimal.ZERO);
        account.setBalance(BigDecimal.ZERO);
        account.setStatus(Account.AccountStatus.ACTIVE);
        account.setCreatedAt(LocalDateTime.now());

        // persist és nem save: a kézzel adott kulcs miatt a save ütközésnél más számláját írná felül.
        entityManager.persist(account);
        return toDto(account);
    }

    @Transactional
    public void deactivate(String ownerEmail, Long accountNumber) {
        Account account = accountRepository.findByAccountNumberAndOwnerEmail(accountNumber, ownerEmail)
                .orElseThrow(() -> new SecurityException("account-not-owned"));
        entityManager.refresh(account, LockModeType.PESSIMISTIC_WRITE);
        if (account.getBalance().signum() != 0) {
            throw new IllegalStateException("non-zero-balance");
        }
        account.setStatus(Account.AccountStatus.INACTIVE);
    }

    public List<AccountResponseDto> getAccountsByOwnerEmail(String ownerEmail) {
        return accountRepository.findByOwnerEmail(ownerEmail)
                .stream()
                .map(this::toDto)
                .toList();
    }

    public AccountResponseDto getAccount(String ownerEmail, Long accountNumber) {
        return accountRepository.findByAccountNumberAndOwnerEmail(accountNumber, ownerEmail)
                .map(this::toDto)
                .orElseThrow(() -> new SecurityException("account-not-owned"));
    }

    @Transactional
    public AccountResponseDto adminUpdateBankAccountStatus(Long userId, Long accountNumber, String statusRaw) {
        if (statusRaw == null || statusRaw.isBlank()) {
            throw new IllegalArgumentException("invalid-bank-account-status");
        }
        Account.AccountStatus newStatus;
        try {
            newStatus = Account.AccountStatus.valueOf(statusRaw.trim().toUpperCase());
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("invalid-bank-account-status");
        }
        Account account = accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() -> new IllegalArgumentException("account-not-found"));
        if (account.getOwner() == null || account.getOwner().getId() == null
                || !account.getOwner().getId().equals(userId)) {
            throw new IllegalStateException("admin-accounts-owner-mismatch");
        }
        account.setStatus(newStatus);
        return toDto(accountRepository.save(account));
    }

    private AccountResponseDto toDto(Account account) {
        return AccountResponseDto.builder()
                .accountNumber(String.valueOf(account.getAccountNumber()))
                .iban(account.getIban())
                .name(account.getName())
                .packageId(account.getPackageId())
                .packageName(account.getPackageName())
                .balance(account.getBalance())
                .currency(account.getCurrency())
                .monthlyFee(account.getMonthlyFee())
                .transactionFee(account.getTransactionFee())
                .exchangeFee(account.getExchangeFee())
                .createdAt(account.getCreatedAt())
                .status(account.getStatus().name())
                .type(account.getType().name())
                .overdraftLimit(account.getOverdraftLimit())
                .interestRate(account.getInterestRate())
                .build();
    }

    private Long nextMockAccountNumber(String packageId) {
        long suffix = ((Number) entityManager.createNativeQuery("SELECT nextval('account_suffix_seq')")
                .getSingleResult()).longValue();

        return switch (packageId) {
            case "smart" -> 1177000012340000L + suffix;
            case "plus" -> 2233000099990000L + suffix;
            case "premium" -> 3344000088880000L + suffix;
            default -> 1177000012340000L + suffix;
        };
    }

    private String generateMockIban(Long accountNumber) {
        String digits = String.valueOf(accountNumber);
        String ibanDigits = (digits + digits.substring(0, Math.min(8, digits.length())) + "0000000000000000").substring(0, 24);

        StringBuilder formatted = new StringBuilder("HU00 ");
        for (int i = 0; i < ibanDigits.length(); i += 4) {
            if (i > 0) {
                formatted.append(' ');
            }
            formatted.append(ibanDigits, i, i + 4);
        }
        return formatted.toString();
    }
}