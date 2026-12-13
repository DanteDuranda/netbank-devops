package com.danteduranda.backend.service;

import com.danteduranda.backend.rates.ExchangeRateService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.stream.Stream;

import com.danteduranda.backend.dto.transactionDto.TransactionCreateRequestDto;
import com.danteduranda.backend.dto.transactionDto.TransactionResponseDto;
import com.danteduranda.backend.entity.Contact;
import com.danteduranda.backend.entity.Transaction;
import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.account.Account;
import com.danteduranda.backend.entity.account.AccountType;

import com.danteduranda.backend.repository.AccountRepository;
import com.danteduranda.backend.repository.ContactRepository;
import com.danteduranda.backend.repository.TransactionRepository;
import lombok.extern.slf4j.Slf4j;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class TransactionService {
    private final TransactionRepository transactionRepository;
    private final AccountRepository accountRepository;
    private final ContactRepository contactRepository;
    private final ExchangeRateService exchangeRateService;
    private final UserActivityPolicy userActivityPolicy;
    private final EntityManager entityManager;

    /**
     * Átutalás. A két számla sorát az egyenleg olvasása előtt zárolja, ezért párhuzamos utalások nem
     * írhatják felül egymást. Ha a kulccsal már készült utalás, azt adja vissza, újabb terhelés nélkül.
     */
    @Transactional
    public TransactionResponseDto createTransaction(String ownerEmail, TransactionCreateRequestDto requestDto, String idempotencyKey)
    {
        userActivityPolicy.assertMayInitiateBankingWrites(ownerEmail);
        validateCreateRequest(requestDto);

        if (requestDto.getFromAccountId().equals(requestDto.getToAccountId())) {
            throw new IllegalStateException("same-account-transfer");
        }

        Account fromAccount = accountRepository
                .findByAccountNumberAndOwnerEmail(requestDto.getFromAccountId(), ownerEmail)
                .orElseThrow(() -> new SecurityException("source-account-not-owned"));

        Account toAccount = accountRepository
                .findByAccountNumber(requestDto.getToAccountId())
                .orElseThrow(() -> new IllegalStateException("target-account-not-found"));

        lockInOrder(fromAccount, toAccount);

        if (idempotencyKey != null) {
            Optional<Transaction> earlier = transactionRepository
                    .findByFromAccountIdAndIdempotencyKey(fromAccount.getAccountNumber(), idempotencyKey);
            if (earlier.isPresent()) {
                return replay(earlier.get(), requestDto, fromAccount, toAccount);
            }
        }

        if (toAccount.getStatus() == Account.AccountStatus.INACTIVE || toAccount.getStatus() == Account.AccountStatus.BLOCKED)
            throw new IllegalStateException("target-account-status-invalid");

        if (!fromAccount.getStatus().canWithdraw() || !toAccount.getStatus().canDeposit())
            throw new IllegalStateException("invalid-account-status");

        if (fromAccount.getType() == AccountType.SAVINGS && !isSameOwner(fromAccount, toAccount)) {
            throw new IllegalStateException("savings-transfer-to-third-party");
        }

        BigDecimal transferAmount = normalizeMoney(requestDto.getValue());
        boolean waiveFees =
                fromAccount.getType() == AccountType.SAVINGS && isSameOwner(fromAccount, toAccount);

        BigDecimal conversionFeeAmount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal creditedAmount = transferAmount;
        BigDecimal exchangeRate = BigDecimal.ONE;

        if (!fromAccount.getCurrency().equalsIgnoreCase(toAccount.getCurrency())) {
            exchangeRate = exchangeRateService.getConversionRate(fromAccount.getCurrency(), toAccount.getCurrency());
            creditedAmount = normalizeMoney(transferAmount.multiply(exchangeRate));
            if (!waiveFees) {
                conversionFeeAmount = calculateFee(transferAmount, fromAccount.getExchangeFee());
            }
        }

        BigDecimal transactionFeeAmount = waiveFees
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : calculateFee(transferAmount, fromAccount.getTransactionFee());

        BigDecimal totalDebit = normalizeMoney(transferAmount.add(transactionFeeAmount).add(conversionFeeAmount));

        try {
            fromAccount.withdraw(totalDebit);
            toAccount.deposit(creditedAmount);
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("insufficient-funds", ex);
        }

        accountRepository.save(fromAccount);
        accountRepository.save(toAccount);
        saveContactIfRequested(requestDto, fromAccount.getOwner(), toAccount.getOwner());

        Transaction transaction = new Transaction();
        transaction.setFromAccountId(fromAccount.getAccountNumber());
        transaction.setToAccountId(toAccount.getAccountNumber());
        transaction.setValue(transferAmount);
        transaction.setTransactionFee(transactionFeeAmount);
        transaction.setConversionFee(conversionFeeAmount.compareTo(BigDecimal.ZERO) > 0 ? conversionFeeAmount : null);
        transaction.setCurrency(fromAccount.getCurrency());
        transaction.setDescription(normalizeDescription(requestDto.getDescription()));
        transaction.setIdempotencyKey(idempotencyKey);

        Transaction savedTransaction = transactionRepository.save(transaction);
        // Számlaszám és összeg nem kerül a naplóba; az azonosító alapján az adatbázisból visszakereshető.
        log.info("transfer completed: id={}, currencies={}->{}, rate={}", savedTransaction.getId(),
                fromAccount.getCurrency(), toAccount.getCurrency(), exchangeRate);

        return toDto(savedTransaction, accountNames(fromAccount, toAccount), "OUT");
    }

    private TransactionResponseDto replay(Transaction earlier, TransactionCreateRequestDto request, Account from, Account to) {
        boolean sameRequest = earlier.getToAccountId().equals(to.getAccountNumber())
                && earlier.getValue().compareTo(normalizeMoney(request.getValue())) == 0;
        if (!sameRequest) {
            throw new IllegalStateException("idempotency-key-reused");
        }
        log.info("transfer replayed: id={}", earlier.getId());
        return toDto(earlier, accountNames(from, to), "OUT");
    }

    /** Mindig a kisebb számlaszámmal kezdi, így két ellentétes irányú utalás nem várhat körbe egymásra. */
    private void lockInOrder(Account... accounts) {
        Stream.of(accounts).sorted(Comparator.comparing(Account::getAccountNumber))
                .forEach(account -> entityManager.refresh(account, LockModeType.PESSIMISTIC_WRITE));
    }

    private Map<Long, String> accountNames(Account from, Account to) {
        Map<Long, String> names = new HashMap<>();
        names.put(from.getAccountNumber(), from.getName());
        names.put(to.getAccountNumber(), to.getName());
        return names;
    }

    public List<TransactionResponseDto> getAllTransactions(String ownerEmail, Long accountNumber)
    {
        Set<Long> userAccountIds = getUserAccountIds(ownerEmail, accountNumber);

        if (userAccountIds.isEmpty())
            return Collections.emptyList();

        List<Transaction> outgoingTransactions = transactionRepository.findByFromAccountIdInOrderByDateDescIdDesc(userAccountIds);
        List<Transaction> incomingTransactions = transactionRepository.findByToAccountIdInOrderByDateDescIdDesc(userAccountIds);

        List<Transaction> mergedTransactions = new java.util.ArrayList<>(outgoingTransactions);
        mergedTransactions.addAll(incomingTransactions);

        Map<Long, String> accountNames = loadAccountNames(mergedTransactions);
        Map<Long, TransactionResponseDto> transactionsById = new HashMap<>();

        for (Transaction transaction : mergedTransactions)
        {
            boolean isOutgoing = userAccountIds.contains(transaction.getFromAccountId());
            String direction = resolveDirection(isOutgoing);

            TransactionResponseDto dto = toDto(transaction, accountNames, direction);
            TransactionResponseDto existing = transactionsById.get(transaction.getId());

            if (existing == null)
                transactionsById.put(transaction.getId(), dto);
            else if ("OUT".equals(dto.getDirection()))
                existing.setDirection("OUT");
        }

        return transactionsById.values().stream()
                .sorted(
                        Comparator.comparing(
                                        TransactionResponseDto::getDate,
                                        Comparator.nullsLast(Comparator.naturalOrder())
                                )
                                .reversed()
                                .thenComparing(TransactionResponseDto::getId, Comparator.reverseOrder())
                )
                .toList();
    }

    @Transactional(readOnly = true)
    public Page<TransactionResponseDto> listAllTransactionsForAdmin(int page, int size) {
        var pageable = PageRequest.of(page, size, Sort.by(Sort.Order.desc("date"), Sort.Order.desc("id")));
        Page<Transaction> raw = transactionRepository.findAllByOrderByDateDescIdDesc(pageable);
        Map<Long, String> accountNames = loadAccountNames(raw.getContent());
        return raw.map(t -> toDto(t, accountNames, ""));
    }

    public List<TransactionResponseDto> getOutgoingTransactions(String ownerEmail, Long accountNumber)
    {
        Set<Long> userAccountIds = getUserAccountIds(ownerEmail, accountNumber);
        if (userAccountIds.isEmpty())
            return Collections.emptyList();

        List<Transaction> transactions = transactionRepository.findByFromAccountIdInOrderByDateDescIdDesc(userAccountIds);
        Map<Long, String> accountNames = loadAccountNames(transactions);

        return transactions.stream()
                            .map(transaction -> toDto(transaction, accountNames, "OUT"))
                            .toList();
    }

    public List<TransactionResponseDto> getIncomingTransactions(String ownerEmail, Long accountNumber)
    {
        Set<Long> userAccountIds = getUserAccountIds(ownerEmail, accountNumber);
        if (userAccountIds.isEmpty())
            return Collections.emptyList();

        List<Transaction> transactions = transactionRepository.findByToAccountIdInOrderByDateDescIdDesc(userAccountIds);
        Map<Long, String> accountNames = loadAccountNames(transactions);

        return transactions.stream()
                            .map(transaction -> toDto(transaction, accountNames, "IN"))
                            .toList();
    }

    private Set<Long> getUserAccountIds(String ownerEmail, Long accountNumber)
    {
        if (accountNumber != null) {
            return accountRepository.findByAccountNumberAndOwnerEmail(accountNumber, ownerEmail)
                    .map(account -> Collections.singleton(account.getAccountNumber()))
                    .orElse(Collections.emptySet());
        }

        List<Account> userAccounts = accountRepository.findByOwnerEmail(ownerEmail);
        return userAccounts.stream()
                            .map(Account::getAccountNumber)
                            .collect(Collectors.toSet());
    }

    private Map<Long, String> loadAccountNames(List<Transaction> transactions)
    {
        Set<Long> accountIds = new HashSet<>();
        for (Transaction transaction : transactions)
        {
            accountIds.add(transaction.getFromAccountId());
            accountIds.add(transaction.getToAccountId());
        }

        return accountRepository.findAllById(accountIds)
                                .stream()
                                .collect(Collectors.toMap(Account::getAccountNumber, Account::getName));
    }

    private TransactionResponseDto toDto(Transaction transaction, Map<Long, String> accountNames, String direction)
    {
        return TransactionResponseDto.builder()
                .id(transaction.getId())
                .value(transaction.getValue())
                .transactionFee(transaction.getTransactionFee())
                .conversionFee(transaction.getConversionFee())
                .currency(transaction.getCurrency())
                .fromAccountId(transaction.getFromAccountId())
                .fromAccountName(accountNames.getOrDefault(transaction.getFromAccountId(), "Unknown account"))
                .toAccountId(transaction.getToAccountId())
                .toAccountName(accountNames.getOrDefault(transaction.getToAccountId(), "Unknown account"))
                .description(transaction.getDescription())
                .direction(direction)
                .date(transaction.getDate())
                .build();
    }

    private String resolveDirection(boolean isOutgoing)
    {
        if (isOutgoing) {
            return "OUT";
        }
        return "IN";
    }

    private void validateCreateRequest(TransactionCreateRequestDto requestDto)
    {
        if (requestDto == null
                || requestDto.getFromAccountId() == null
                || requestDto.getToAccountId() == null
                || requestDto.getValue() == null
                || requestDto.getValue().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("invalid-transfer-request");
        }

        if (requestDto.getRecipientName() != null && requestDto.getRecipientName().trim().length() > 50) {
            throw new IllegalArgumentException("invalid-transfer-request");
        }
    }

    private BigDecimal normalizeMoney(BigDecimal value) {
        return value.setScale(2, RoundingMode.HALF_UP);
    }

    private boolean isSameOwner(Account from, Account to) {
        if (from.getOwner() == null || to.getOwner() == null) {
            return false;
        }
        Long fromOwnerId = from.getOwner().getId();
        Long toOwnerId = to.getOwner().getId();
        if (fromOwnerId == null || toOwnerId == null) {
            return false;
        }
        return fromOwnerId.equals(toOwnerId);
    }

    private BigDecimal calculateFee(BigDecimal baseAmount, BigDecimal percentage) {
        if (baseAmount == null || percentage == null || percentage.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }

        return normalizeMoney(baseAmount.multiply(percentage).divide(BigDecimal.valueOf(100), 8, RoundingMode.HALF_UP));
    }

    private String normalizeDescription(String description)
    {
        if (description == null) {
            return null;
        }

        String trimmed = description.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private void saveContactIfRequested(TransactionCreateRequestDto requestDto, User owner, User recipient)
    {
        if (!Boolean.TRUE.equals(requestDto.getSaveContact()) || owner == null || recipient == null || owner.getId() == null || recipient.getId() == null) {
            return;
        }

        if (owner.getId().equals(recipient.getId()) || recipient.getEmail() == null || recipient.getEmail().isBlank()) {
            return;
        }

        boolean exists = contactRepository.existsByOwnerIdAndContactEmailIgnoreCase(owner.getId(), recipient.getEmail());
        if (exists) {
            return;
        }

        Contact contact = new Contact();
        contact.setOwner(owner);
        contact.setContactEmail(recipient.getEmail());
        contact.setContactName(resolveContactName(requestDto.getRecipientName(), recipient));
        contact.setContactPhone(recipient.getPhoneNumber());
        contact.setContactPicture(recipient.getProfilePicture());
        contactRepository.save(contact);
    }

    private String resolveContactName(String requestedName, User recipient)
    {
        String normalizedRequestedName = normalizeRecipientName(requestedName);
        if (normalizedRequestedName != null) {
            return normalizedRequestedName;
        }

        String foreName = recipient.getForeName() == null ? "" : recipient.getForeName().trim();
        String surName = recipient.getSurName() == null ? "" : recipient.getSurName().trim();
        String fullName = (foreName + " " + surName).trim();
        return fullName.isEmpty() ? null : fullName;
    }

    private String normalizeRecipientName(String recipientName)
    {
        if (recipientName == null) {
            return null;
        }

        String trimmed = recipientName.trim();
        if (trimmed.isEmpty()) {
            return null;
        }

        return trimmed.length() > 50 ? trimmed.substring(0, 50) : trimmed;
    }

    /**
     * Admin-only: move the full positive balance from one account to another for the same customer.
     * Same currency only; no fees. Records a transaction for audit.
     */
    @Transactional
    public TransactionResponseDto adminConsolidateFullBalance(
            Long expectedUserId,
            Long fromAccountNumber,
            Long toAccountNumber
    ) {
        if (fromAccountNumber.equals(toAccountNumber)) {
            throw new IllegalStateException("same-account-transfer");
        }
        Account from = accountRepository.findByAccountNumber(fromAccountNumber)
                .orElseThrow(() -> new IllegalStateException("account-not-found"));
        Account to = accountRepository.findByAccountNumber(toAccountNumber)
                .orElseThrow(() -> new IllegalStateException("account-not-found"));
        if (from.getOwner() == null || to.getOwner() == null
                || from.getOwner().getId() == null || to.getOwner().getId() == null
                || !from.getOwner().getId().equals(expectedUserId)
                || !to.getOwner().getId().equals(expectedUserId)) {
            throw new IllegalStateException("admin-accounts-owner-mismatch");
        }
        lockInOrder(from, to);
        if (!from.getCurrency().equalsIgnoreCase(to.getCurrency())) {
            throw new IllegalStateException("currency-mismatch");
        }
        if (from.getType() == AccountType.SAVINGS && !isSameOwner(from, to)) {
            throw new IllegalStateException("savings-transfer-to-third-party");
        }
        if (!from.getStatus().canWithdraw() || !to.getStatus().canDeposit()) {
            throw new IllegalStateException("invalid-account-status");
        }
        BigDecimal amount = normalizeMoney(from.getBalance());
        if (amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalStateException("nothing-to-transfer");
        }
        try {
            from.withdraw(amount);
            to.deposit(amount);
        } catch (IllegalArgumentException ex) {
            throw new IllegalStateException("insufficient-funds", ex);
        }
        accountRepository.save(from);
        accountRepository.save(to);

        Transaction transaction = new Transaction();
        transaction.setFromAccountId(from.getAccountNumber());
        transaction.setToAccountId(to.getAccountNumber());
        transaction.setValue(amount);
        transaction.setTransactionFee(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        transaction.setConversionFee(null);
        transaction.setCurrency(from.getCurrency());
        transaction.setDescription(normalizeDescription("Admin full balance consolidation"));

        Transaction saved = transactionRepository.save(transaction);
        return toDto(saved, accountNames(from, to), "OUT");
    }
}


