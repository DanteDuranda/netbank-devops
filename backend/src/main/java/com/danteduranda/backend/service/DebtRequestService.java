package com.danteduranda.backend.service;

import com.danteduranda.backend.dto.admin.AdminUserDebtRequestRowDto;
import com.danteduranda.backend.dto.debtRequestDto.DebtRequestCreateRequestDto;
import com.danteduranda.backend.dto.debtRequestDto.DebtRequestResponseDto;
import com.danteduranda.backend.dto.transactionDto.TransactionCreateRequestDto;
import com.danteduranda.backend.dto.transactionDto.TransactionResponseDto;
import com.danteduranda.backend.entity.Contact;
import com.danteduranda.backend.entity.DebtRequest;
import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.account.Account;
import com.danteduranda.backend.entity.account.AccountType;
import com.danteduranda.backend.repository.AccountRepository;
import com.danteduranda.backend.repository.ContactRepository;
import com.danteduranda.backend.repository.DebtRequestRepository;
import com.danteduranda.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class DebtRequestService {

    private final DebtRequestRepository debtRequestRepository;
    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final ContactRepository contactRepository;
    private final TransactionService transactionService;
    private final UserActivityPolicy userActivityPolicy;

    @Transactional
    public DebtRequestResponseDto create(String requesterEmail, DebtRequestCreateRequestDto requestDto) {
        if (requestDto == null
                || requestDto.getRecipientEmail() == null
                || requestDto.getRecipientEmail().isBlank()
                || requestDto.getRequesterAccountId() == null) {
            throw new IllegalArgumentException("invalid-debt-request");
        }
        if (requestDto.getAmount() == null || requestDto.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("invalid-debt-request");
        }

        String currency = normalizeCurrency(requestDto.getCurrency());
        if (!isAllowedCurrency(currency)) {
            throw new IllegalArgumentException("invalid-debt-currency");
        }

        User requester = userRepository.findByEmail(requesterEmail)
                .orElseThrow(() -> new SecurityException("requester-not-found"));
        userActivityPolicy.assertMayInitiateBankingWrites(requester);

        User recipient = userRepository.findByEmail(requestDto.getRecipientEmail().trim())
                .orElseThrow(() -> new IllegalStateException("recipient-not-found"));

        if (requester.getId().equals(recipient.getId())) {
            throw new IllegalArgumentException("invalid-debt-request");
        }

        boolean isSavedContact = contactRepository.findByOwnerId(requester.getId()).stream()
                .map(Contact::getContactEmail)
                .filter(email -> email != null && !email.isBlank())
                .anyMatch(email -> email.equalsIgnoreCase(recipient.getEmail()));

        if (!isSavedContact) {
            throw new IllegalStateException("recipient-not-saved-contact");
        }

        Account requesterAccount = findOwnedActiveAccountByIdAndCurrency(
                requester.getId(),
                requestDto.getRequesterAccountId(),
                currency
        );

        DebtRequest debtRequest = new DebtRequest();
        debtRequest.setRequester(requester);
        debtRequest.setRecipient(recipient);
        debtRequest.setRequesterAccountId(requesterAccount.getAccountNumber());
        debtRequest.setAmount(requestDto.getAmount().setScale(2, RoundingMode.HALF_UP));
        debtRequest.setCurrency(currency);
        debtRequest.setDescription(normalizeDescription(requestDto.getDescription()));
        debtRequest.setStatus(DebtRequest.DebtRequestStatus.PENDING);

        return toDto(debtRequestRepository.save(debtRequest));
    }

    public List<DebtRequestResponseDto> incoming(String recipientEmail) {
        User recipient = userRepository.findByEmail(recipientEmail)
                .orElseThrow(() -> new SecurityException("recipient-not-found"));

        return debtRequestRepository.findByRecipientIdOrderByCreatedAtDesc(recipient.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    public List<DebtRequestResponseDto> outgoing(String requesterEmail) {
        User requester = userRepository.findByEmail(requesterEmail)
                .orElseThrow(() -> new SecurityException("requester-not-found"));

        return debtRequestRepository.findByRequesterIdOrderByCreatedAtDesc(requester.getId())
                .stream()
                .map(this::toDto)
                .toList();
    }

    /**
     * All debt requests where the user is requester or recipient, merged and sorted by createdAt desc.
     */
    public List<AdminUserDebtRequestRowDto> listDebtRequestsForUserAdmin(Long userId) {
        if (userId == null || userRepository.findById(userId).isEmpty()) {
            throw new IllegalArgumentException("user-not-found");
        }
        List<AdminUserDebtRequestRowDto> rows = new ArrayList<>();
        for (DebtRequest dr : debtRequestRepository.findByRequesterIdOrderByCreatedAtDesc(userId)) {
            rows.add(AdminUserDebtRequestRowDto.builder()
                    .request(toDto(dr))
                    .perspective("OUTGOING")
                    .build());
        }
        for (DebtRequest dr : debtRequestRepository.findByRecipientIdOrderByCreatedAtDesc(userId)) {
            rows.add(AdminUserDebtRequestRowDto.builder()
                    .request(toDto(dr))
                    .perspective("INCOMING")
                    .build());
        }
        rows.sort(Comparator.comparing(
                r -> r.getRequest().getCreatedAt(),
                Comparator.nullsLast(Comparator.reverseOrder())
        ));
        return rows;
    }

    @Transactional
    public DebtRequestResponseDto accept(String recipientEmail, Long debtRequestId) {
        userActivityPolicy.assertMayInitiateBankingWrites(recipientEmail);
        DebtRequest debtRequest = debtRequestRepository.findByIdForUpdate(debtRequestId)
                .orElseThrow(() -> new IllegalStateException("debt-request-not-found"));

        if (!debtRequest.getRecipient().getEmail().equalsIgnoreCase(recipientEmail)) {
            throw new SecurityException("forbidden-debt-request");
        }
        if (debtRequest.getStatus() != DebtRequest.DebtRequestStatus.PENDING) {
            throw new IllegalStateException("debt-request-not-pending");
        }

        Account payerAccount = findPayingAccountForRecipient(
                debtRequest.getRecipient().getId(),
                debtRequest.getCurrency(),
                debtRequest.getAmount()
        );

        TransactionCreateRequestDto txRequest = new TransactionCreateRequestDto();
        txRequest.setFromAccountId(payerAccount.getAccountNumber());
        txRequest.setToAccountId(debtRequest.getRequesterAccountId());
        txRequest.setValue(debtRequest.getAmount());
        txRequest.setDescription(buildAcceptanceDescription(debtRequest));
        txRequest.setSaveContact(Boolean.FALSE);

        TransactionResponseDto response = transactionService.createTransaction(recipientEmail, txRequest, "debt-request-" + debtRequest.getId());

        debtRequest.setStatus(DebtRequest.DebtRequestStatus.ACCEPTED);
        debtRequest.setRespondedAt(java.time.LocalDateTime.now());
        debtRequest.setAcceptedTransactionId(response.getId());

        return toDto(debtRequestRepository.save(debtRequest));
    }

    @Transactional
    public DebtRequestResponseDto decline(String recipientEmail, Long debtRequestId) {
        DebtRequest debtRequest = debtRequestRepository.findByIdForUpdate(debtRequestId)
                .orElseThrow(() -> new IllegalStateException("debt-request-not-found"));

        if (!debtRequest.getRecipient().getEmail().equalsIgnoreCase(recipientEmail)) {
            throw new SecurityException("forbidden-debt-request");
        }
        if (debtRequest.getStatus() != DebtRequest.DebtRequestStatus.PENDING) {
            throw new IllegalStateException("debt-request-not-pending");
        }

        debtRequest.setStatus(DebtRequest.DebtRequestStatus.DECLINED);
        debtRequest.setRespondedAt(java.time.LocalDateTime.now());
        return toDto(debtRequestRepository.save(debtRequest));
    }

    private Account findOwnedActiveAccountByIdAndCurrency(Long userId, Long accountId, String currency) {
        Account account = accountRepository.findByAccountNumber(accountId)
                .orElseThrow(() -> new IllegalStateException("missing-requester-account-by-currency"));

        if (account.getOwner() == null || account.getOwner().getId() == null || !account.getOwner().getId().equals(userId)) {
            throw new SecurityException("forbidden-debt-request");
        }
        if (account.getStatus() != Account.AccountStatus.ACTIVE) {
            throw new IllegalStateException("missing-requester-account-by-currency");
        }
        if (account.getCurrency() == null || !account.getCurrency().equalsIgnoreCase(currency)) {
            throw new IllegalStateException("missing-requester-account-by-currency");
        }

        return account;
    }

    private Account findPayingAccountForRecipient(Long userId, String currency, BigDecimal amount) {
        return accountRepository.findByOwnerId(userId).stream()
                .filter(account -> account.getType() != AccountType.SAVINGS)
                .filter(account -> account.getCurrency() != null && account.getCurrency().equalsIgnoreCase(currency))
                .filter(account -> account.getStatus() == Account.AccountStatus.ACTIVE)
                .sorted(Comparator.comparing(Account::getAccountNumber))
                .filter(account -> account.getBalance() != null && account.getBalance().compareTo(amount) >= 0)
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("recipient-insufficient-funds"));
    }

    private DebtRequestResponseDto toDto(DebtRequest request) {
        return DebtRequestResponseDto.builder()
                .id(request.getId())
                .requesterName(resolveName(request.getRequester()))
                .requesterEmail(request.getRequester().getEmail())
                .recipientName(resolveName(request.getRecipient()))
                .recipientEmail(request.getRecipient().getEmail())
                .amount(request.getAmount())
                .currency(request.getCurrency())
                .description(request.getDescription())
                .status(request.getStatus().name())
                .createdAt(request.getCreatedAt())
                .respondedAt(request.getRespondedAt())
                .acceptedTransactionId(request.getAcceptedTransactionId())
                .build();
    }

    private String resolveName(User user) {
        String foreName = user.getForeName() == null ? "" : user.getForeName().trim();
        String surName = user.getSurName() == null ? "" : user.getSurName().trim();
        String fullName = (foreName + " " + surName).trim();
        return fullName.isBlank() ? user.getEmail() : fullName;
    }

    private String normalizeCurrency(String currency) {
        if (currency == null) {
            return "";
        }
        return currency.trim().toUpperCase(Locale.ROOT);
    }

    private boolean isAllowedCurrency(String currency) {
        return "HUF".equals(currency) || "EUR".equals(currency) || "USD".equals(currency);
    }

    private String normalizeDescription(String description) {
        if (description == null) {
            return null;
        }
        String trimmed = description.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() > 255 ? trimmed.substring(0, 255) : trimmed;
    }

    private String buildAcceptanceDescription(DebtRequest debtRequest) {
        String base = "Debt request #" + debtRequest.getId();
        String details = normalizeDescription(debtRequest.getDescription());
        if (details == null) {
            return base;
        }
        return (base + " - " + details).substring(0, Math.min(128, (base + " - " + details).length()));
    }
}
