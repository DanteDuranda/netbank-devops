package com.danteduranda.backend.controller;

import com.danteduranda.backend.dto.ErrorResponse;
import com.danteduranda.backend.dto.accountDto.AccountCreateRequestDto;
import com.danteduranda.backend.dto.accountDto.AccountResponseDto;
import com.danteduranda.backend.dto.accountDto.BankCardCreateRequestDto;
import com.danteduranda.backend.dto.accountDto.BankCardResponseDto;
import com.danteduranda.backend.service.AccountService;
import com.danteduranda.backend.service.BankCardService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {

    private final AccountService accountService;
    private final BankCardService bankCardService;

    @GetMapping("/me")
    public List<AccountResponseDto> getMyAccounts(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new SecurityException("User is not authenticated");
        }
        return accountService.getAccountsByOwnerEmail(authentication.getName());
    }

    @PostMapping
    public ResponseEntity<?> createAccount(
            Authentication authentication,
            @RequestBody AccountCreateRequestDto request
    ) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }

        try {
            return ResponseEntity.ok(accountService.createAccount(authentication.getName(), request));
        } catch (IllegalStateException e) {
            if ("user-account-restricted".equals(e.getMessage())) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.USER_ACCOUNT_RESTRICTED));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        } catch (IllegalArgumentException e) {
            String message = e.getMessage();
            if ("invalid-account-package".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_ACCOUNT_PACKAGE));
            }
            if ("invalid-account-name".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_ACCOUNT_NAME));
            }
            if ("invalid-account-currency".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }

    @GetMapping("/detailed/{accountNumber}")
    public ResponseEntity<?> getDetailedAccount(@PathVariable Long accountNumber, Authentication authentication) {
        try {
            return ResponseEntity.ok(accountService.getAccount(authentication.getName(), accountNumber));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_OWNED));
        }
    }

    @GetMapping("/{accountNumber}/cards")
    public ResponseEntity<?> getAccountCards(@PathVariable Long accountNumber, Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }

        try {
            List<BankCardResponseDto> cards = bankCardService.getCards(authentication.getName(), accountNumber);
            return ResponseEntity.ok(cards);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_OWNED));
        }
    }

    @PostMapping("/{accountNumber}/cards")
    public ResponseEntity<?> createCard(
            @PathVariable Long accountNumber,
            Authentication authentication,
            @RequestBody BankCardCreateRequestDto request
    ) {
        if (authentication == null || !authentication.isAuthenticated()) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }

        try {
            return ResponseEntity.status(201).body(bankCardService.createCard(authentication.getName(), accountNumber, request));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_OWNED));
        } catch (IllegalArgumentException e) {
            String message = e.getMessage();
            if ("invalid-card-request".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_CARD_REQUEST));
            }
            if ("invalid-card-brand".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_CARD_BRAND));
            }
            if ("invalid-card-type".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_CARD_TYPE));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        } catch (IllegalStateException e) {
            if ("user-account-restricted".equals(e.getMessage())) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.USER_ACCOUNT_RESTRICTED));
            }
            if ("max-bank-cards-reached".equals(e.getMessage())) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.MAX_BANK_CARDS_REACHED));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }

    @PatchMapping("/{accountNumber}/deactivate")
    public ResponseEntity<?> onAccountDelete(@PathVariable Long accountNumber, Authentication authentication) {
        try {
            accountService.deactivate(authentication.getName(), accountNumber);
            return ResponseEntity.ok().build();
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_OWNED));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.NON_ZERO_BALANCE));
        }
    }
}
