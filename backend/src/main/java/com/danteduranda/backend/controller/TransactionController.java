package com.danteduranda.backend.controller;

import com.danteduranda.backend.rates.RateUnavailableException;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.web.bind.annotation.RequestHeader;
import com.danteduranda.backend.dto.ErrorResponse;
import com.danteduranda.backend.dto.transactionDto.TransactionCreateRequestDto;
import com.danteduranda.backend.dto.transactionDto.TransactionResponseDto;
import com.danteduranda.backend.service.TransactionService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/transactions")
public class TransactionController {

    private final TransactionService transactionService;
    private final MeterRegistry metrics;

    public TransactionController(TransactionService transactionService, MeterRegistry metrics) {
        this.transactionService = transactionService;
        this.metrics = metrics;
        // Induláskor 0-val jelenik meg mindegyik. A csak az első eseménykor, 1-es értékkel létrejövő
        // számlálónál a Prometheus nem látna növekedést, vagyis épp az első hiba maradna rejtve.
        List.of("ok", "rejected", "rate_unavailable").forEach(this::transfers);
    }

    private Counter transfers(String result) {
        return metrics.counter("netbank.transfers", "result", result);
    }

    @PostMapping
    public ResponseEntity<?> createTransaction(
            Authentication authentication,
            @RequestHeader(name = "Idempotency-Key", required = false) String idempotencyKey,
            @RequestBody TransactionCreateRequestDto request
    ) {
        if (idempotencyKey != null && !idempotencyKey.matches("[A-Za-z0-9-]{8,64}")) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
        ResponseEntity<?> response = transfer(authentication.getName(), request, idempotencyKey);
        transfers(resultOf(response.getStatusCode().value())).increment();
        return response;
    }

    private static String resultOf(int status) {
        return status == 200 ? "ok" : status == 503 ? "rate_unavailable" : "rejected";
    }

    private ResponseEntity<?> transfer(String email, TransactionCreateRequestDto request, String idempotencyKey) {
        try {
            return ResponseEntity.ok(transactionService.createTransaction(email, request, idempotencyKey));
        } catch (RateUnavailableException e) {
            // 503: átmeneti hiba, pénz nem mozgott, a kérés változatlanul megismételhető.
            return ResponseEntity.status(503).header("Retry-After", "30")
                    .body(new ErrorResponse(ErrorResponse.ErrorCode.EXCHANGE_RATE_UNAVAILABLE));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_OWNED));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_TRANSFER_AMOUNT));
        } catch (IllegalStateException e) {
            String message = e.getMessage();
            if ("user-account-restricted".equals(message)) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.USER_ACCOUNT_RESTRICTED));
            }
            if ("idempotency-key-reused".equals(message)) {
                return ResponseEntity.status(409).body(new ErrorResponse(ErrorResponse.ErrorCode.IDEMPOTENCY_KEY_REUSED));
            }
            if ("same-account-transfer".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.SAME_ACCOUNT_TRANSFER));
            }
            if ("target-account-not-found".equals(message)) {
                return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_FOUND));
            }
            if ("invalid-account-status".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_STATUS_INVALID));
            }
            if ("insufficient-funds".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INSUFFICIENT_FUNDS));
            }
            if ("target-account-status-invalid".equals(message)) {
                return ResponseEntity.badRequest()
                        .body(new ErrorResponse(ErrorResponse.ErrorCode.TARGET_ACCOUNT_STATUS_INVALID));
            }
            if ("savings-transfer-to-third-party".equals(message)) {
                return ResponseEntity.badRequest()
                        .body(new ErrorResponse(ErrorResponse.ErrorCode.SAVINGS_TRANSFER_FORBIDDEN));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }

    @GetMapping("/meAll")
    public List<TransactionResponseDto> getAllMyTransactions(
            Authentication authentication,
            @RequestParam(required = false) Long accountNumber
    ) {
        return transactionService.getAllTransactions(authentication.getName(), accountNumber);
    }

    @GetMapping("/meOut")
    public List<TransactionResponseDto> getMyOutgoingTransactions(
            Authentication authentication,
            @RequestParam(required = false) Long accountNumber
    ) {
        return transactionService.getOutgoingTransactions(authentication.getName(), accountNumber);
    }

    @GetMapping("/meIn")
    public List<TransactionResponseDto> getMyIncomingTransactions(
            Authentication authentication,
            @RequestParam(required = false) Long accountNumber
    ) {
        return transactionService.getIncomingTransactions(authentication.getName(), accountNumber);
    }
}

