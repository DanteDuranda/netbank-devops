package com.danteduranda.backend.service;

import com.danteduranda.backend.dto.accountDto.BankCardCreateRequestDto;
import com.danteduranda.backend.dto.accountDto.BankCardResponseDto;
import com.danteduranda.backend.entity.account.Account;
import com.danteduranda.backend.entity.account.BankCard;
import com.danteduranda.backend.entity.account.CardBrand;
import com.danteduranda.backend.entity.account.CardType;
import com.danteduranda.backend.repository.AccountRepository;
import com.danteduranda.backend.repository.BankCardRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class BankCardService {

    private static final int MAX_CARDS_PER_ACCOUNT = 3;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final AccountRepository accountRepository;
    private final BankCardRepository bankCardRepository;
    private final UserActivityPolicy userActivityPolicy;

    @Transactional(readOnly = true)
    public List<BankCardResponseDto> getCards(String ownerEmail, Long accountNumber) {
        Account account = requireOwnedAccount(ownerEmail, accountNumber);
        return bankCardRepository.findByAccount_AccountNumberOrderByCreatedAtDesc(account.getAccountNumber())
                .stream()
                .map(card -> toDto(card, true))
                .toList();
    }

    @Transactional
    public BankCardResponseDto createCard(String ownerEmail, Long accountNumber, BankCardCreateRequestDto requestDto) {
        userActivityPolicy.assertMayInitiateBankingWrites(ownerEmail);
        Account account = requireOwnedAccount(ownerEmail, accountNumber);
        validateRequest(requestDto);

        if (bankCardRepository.countByAccount_AccountNumber(account.getAccountNumber()) >= MAX_CARDS_PER_ACCOUNT) {
            throw new IllegalStateException("max-bank-cards-reached");
        }

        CardBrand brand = parseBrand(requestDto.getBrand());
        CardType cardType = parseCardType(requestDto.getCardType());
        String cardNumber = generateUniqueCardNumber(brand);
        String securityCode = String.format("%03d", RANDOM.nextInt(1000));
        LocalDate expirationDate = YearMonth.now().plusYears(4).atEndOfMonth();

        BankCard card = new BankCard();
        card.setAccount(account);
        card.setCardName(requestDto.getCardName().trim());
        card.setCardBrand(brand.name());
        card.setCardType(cardType.name());
        card.setCardNumber(cardNumber);
        card.setExpirationDate(expirationDate);
        card.setSecurityCode(securityCode);
        card.setCreatedAt(LocalDateTime.now());

        return toDto(bankCardRepository.save(card), true);
    }

    private Account requireOwnedAccount(String ownerEmail, Long accountNumber) {
        return accountRepository.findByAccountNumberAndOwnerEmail(accountNumber, ownerEmail)
                .orElseThrow(() -> new SecurityException("account-not-owned"));
    }

    private void validateRequest(BankCardCreateRequestDto requestDto) {
        if (requestDto == null
                || requestDto.getCardName() == null || requestDto.getCardName().trim().isEmpty()
                || requestDto.getBrand() == null || requestDto.getBrand().trim().isEmpty()
                || requestDto.getCardType() == null || requestDto.getCardType().trim().isEmpty()) {
            throw new IllegalArgumentException("invalid-card-request");
        }
    }

    private CardBrand parseBrand(String brand) {
        try {
            return CardBrand.valueOf(brand.trim().toUpperCase(Locale.ROOT));
        } catch (Exception ex) {
            throw new IllegalArgumentException("invalid-card-brand");
        }
    }

    private CardType parseCardType(String cardType) {
        try {
            return CardType.valueOf(cardType.trim().toUpperCase(Locale.ROOT));
        } catch (Exception ex) {
            throw new IllegalArgumentException("invalid-card-type");
        }
    }

    private String generateUniqueCardNumber(CardBrand brand) {
        for (int attempt = 0; attempt < 25; attempt++) {
            String candidate = generateCardNumber(brand);
            if (!bankCardRepository.existsByCardNumber(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("card-number-generation-failed");
    }

    private String generateCardNumber(CardBrand brand) {
        int prefix = switch (brand) {
            case VISA -> 4;
            case MASTERCARD -> 51 + RANDOM.nextInt(5);
        };

        StringBuilder digits = new StringBuilder();
        digits.append(prefix);

        while (digits.length() < 15) {
            digits.append(RANDOM.nextInt(10));
        }

        digits.append(calculateLuhnCheckDigit(digits.toString()));
        return digits.toString();
    }

    private int calculateLuhnCheckDigit(String numberWithoutCheckDigit) {
        int sum = 0;
        boolean doubleDigit = true;

        for (int i = numberWithoutCheckDigit.length() - 1; i >= 0; i--) {
            int digit = numberWithoutCheckDigit.charAt(i) - '0';
            if (doubleDigit) {
                digit *= 2;
                if (digit > 9) {
                    digit -= 9;
                }
            }
            sum += digit;
            doubleDigit = !doubleDigit;
        }

        return (10 - (sum % 10)) % 10;
    }

    private BankCardResponseDto toDto(BankCard card, boolean includeSensitive) {
        return BankCardResponseDto.builder()
                .id(card.getId())
                .accountNumber(card.getAccount().getAccountNumber())
                .cardName(card.getCardName())
                .cardBrand(card.getCardBrand())
                .cardType(card.getCardType())
                .cardNumber(includeSensitive ? card.getCardNumber() : null)
                .cardNumberMasked(maskCardNumber(card.getCardNumber()))
                .expirationDate(card.getExpirationDate())
                .securityCode(includeSensitive ? card.getSecurityCode() : null)
                .createdAt(card.getCreatedAt())
                .build();
    }

    private String maskCardNumber(String cardNumber) {
        if (cardNumber == null || cardNumber.length() < 4) {
            return "**** **** **** ****";
        }
        return "**** **** **** " + cardNumber.substring(cardNumber.length() - 4);
    }
}


