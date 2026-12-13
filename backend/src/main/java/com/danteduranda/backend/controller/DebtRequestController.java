package com.danteduranda.backend.controller;

import com.danteduranda.backend.dto.ErrorResponse;
import com.danteduranda.backend.dto.debtRequestDto.DebtRequestCreateRequestDto;
import com.danteduranda.backend.dto.debtRequestDto.DebtRequestResponseDto;
import com.danteduranda.backend.service.DebtRequestService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/debt-requests")
@RequiredArgsConstructor
public class DebtRequestController {

    private final DebtRequestService debtRequestService;

    @PostMapping
    public ResponseEntity<?> create(Authentication authentication, @RequestBody DebtRequestCreateRequestDto requestDto) {
        try {
            return ResponseEntity.ok(debtRequestService.create(authentication.getName(), requestDto));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.DEBT_REQUEST_FORBIDDEN));
        } catch (IllegalArgumentException e) {
            if ("invalid-debt-currency".equals(e.getMessage())) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_DEBT_CURRENCY));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_DEBT_REQUEST));
        } catch (IllegalStateException e) {
            if ("user-account-restricted".equals(e.getMessage())) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.USER_ACCOUNT_RESTRICTED));
            }
            if ("recipient-not-saved-contact".equals(e.getMessage())) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.DEBT_REQUEST_CONTACT_REQUIRED));
            }
            if ("missing-requester-account-by-currency".equals(e.getMessage())) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.MISSING_REQUESTER_ACCOUNT_BY_CURRENCY));
            }
            if ("recipient-not-found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_FOUND));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_DEBT_REQUEST));
        }
    }

    @GetMapping("/incoming")
    public List<DebtRequestResponseDto> incoming(Authentication authentication) {
        return debtRequestService.incoming(authentication.getName());
    }

    @GetMapping("/outgoing")
    public List<DebtRequestResponseDto> outgoing(Authentication authentication) {
        return debtRequestService.outgoing(authentication.getName());
    }

    @PostMapping("/{id}/accept")
    public ResponseEntity<?> accept(Authentication authentication, @PathVariable("id") Long id) {
        try {
            return ResponseEntity.ok(debtRequestService.accept(authentication.getName(), id));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.DEBT_REQUEST_FORBIDDEN));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_DEBT_REQUEST));
        } catch (IllegalStateException e) {
            String message = e.getMessage();
            if ("user-account-restricted".equals(message)) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.USER_ACCOUNT_RESTRICTED));
            }
            if ("recipient-insufficient-funds".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INSUFFICIENT_FUNDS));
            }
            if ("debt-request-not-found".equals(message)) {
                return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.DEBT_REQUEST_NOT_FOUND));
            }
            if ("debt-request-not-pending".equals(message)) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.DEBT_REQUEST_NOT_PENDING));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }

    @PostMapping("/{id}/decline")
    public ResponseEntity<?> decline(Authentication authentication, @PathVariable("id") Long id) {
        try {
            return ResponseEntity.ok(debtRequestService.decline(authentication.getName(), id));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.DEBT_REQUEST_FORBIDDEN));
        } catch (IllegalStateException e) {
            if ("debt-request-not-found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.DEBT_REQUEST_NOT_FOUND));
            }
            if ("debt-request-not-pending".equals(e.getMessage())) {
                return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.DEBT_REQUEST_NOT_PENDING));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }
}
