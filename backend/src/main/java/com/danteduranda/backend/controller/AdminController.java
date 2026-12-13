package com.danteduranda.backend.controller;

import com.danteduranda.backend.dto.ErrorResponse;
import com.danteduranda.backend.dto.admin.AdminAccountPackageActiveRequestDto;
import com.danteduranda.backend.dto.admin.AdminAccountPackageCreateRequestDto;
import com.danteduranda.backend.dto.admin.AdminConsolidateAccountsRequest;
import com.danteduranda.backend.dto.admin.AdminUpdateBankAccountStatusRequest;
import com.danteduranda.backend.dto.admin.AdminUserDetailDto;
import com.danteduranda.backend.dto.admin.AdminUserSummaryDto;
import com.danteduranda.backend.dto.admin.UpdateUserStatusRequest;
import com.danteduranda.backend.entity.AccountPackage;
import com.danteduranda.backend.service.AccountPackageService;
import com.danteduranda.backend.service.AccountService;
import com.danteduranda.backend.dto.appointmentDto.AppointmentResponseDto;
import com.danteduranda.backend.dto.transactionDto.TransactionResponseDto;
import com.danteduranda.backend.service.AdminService;
import com.danteduranda.backend.service.AppointmentService;
import com.danteduranda.backend.service.TransactionService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final TransactionService transactionService;
    private final AppointmentService appointmentService;
    private final AccountService accountService;
    private final AccountPackageService accountPackageService;

    @GetMapping("/registrations/pending")
    public List<AdminUserSummaryDto> pendingRegistrations() {
        return adminService.listPendingRegistrations();
    }

    @PostMapping("/registrations/{userId}/approve")
    public ResponseEntity<?> approve(@PathVariable Long userId) {
        try {
            adminService.approveRegistration(userId);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_USER_NOT_FOUND));
        } catch (IllegalStateException e) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_INVALID_TARGET));
        }
    }

    @DeleteMapping("/registrations/{userId}")
    public ResponseEntity<?> reject(@PathVariable Long userId) {
        try {
            adminService.rejectRegistration(userId);
            return ResponseEntity.noContent().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_USER_NOT_FOUND));
        } catch (IllegalStateException e) {
            String m = e.getMessage();
            if ("cannot-modify-admin".equals(m)) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_CANNOT_MODIFY_ADMIN));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_INVALID_TARGET));
        }
    }

    @GetMapping("/users")
    public Page<AdminUserSummaryDto> searchUsers(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        return adminService.searchUsers(q, page, size);
    }

    @GetMapping("/users/{userId}")
    public ResponseEntity<?> userDetail(@PathVariable Long userId) {
        try {
            AdminUserDetailDto dto = adminService.getUserDetail(userId);
            return ResponseEntity.ok(dto);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_USER_NOT_FOUND));
        }
    }

    @PatchMapping("/users/{userId}/status")
    public ResponseEntity<?> updateStatus(@PathVariable Long userId, @RequestBody UpdateUserStatusRequest body) {
        try {
            adminService.updateAccountStatus(userId, body);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            String m = e.getMessage();
            if ("user-not-found".equals(m)) {
                return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_USER_NOT_FOUND));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_INVALID_STATUS));
        } catch (IllegalStateException e) {
            String m = e.getMessage();
            if ("cannot-modify-admin".equals(m)) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_CANNOT_MODIFY_ADMIN));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_INVALID_TARGET));
        }
    }

    @GetMapping("/transactions")
    public Page<TransactionResponseDto> allTransactions(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size
    ) {
        return transactionService.listAllTransactionsForAdmin(page, size);
    }

    @GetMapping("/appointments")
    public List<AppointmentResponseDto> allBookedAppointments() {
        return appointmentService.listBookedAppointmentsForAdmin();
    }

    @PostMapping("/users/{userId}/accounts/consolidate")
    public ResponseEntity<?> consolidateUserBalances(
            @PathVariable Long userId,
            @RequestBody AdminConsolidateAccountsRequest body
    ) {
        if (body == null || body.getFromAccountNumber() == null || body.getToAccountNumber() == null) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
        try {
            return ResponseEntity.ok(transactionService.adminConsolidateFullBalance(
                    userId,
                    body.getFromAccountNumber(),
                    body.getToAccountNumber()
            ));
        } catch (IllegalStateException e) {
            return switch (e.getMessage()) {
                case "same-account-transfer" ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.SAME_ACCOUNT_TRANSFER));
                case "account-not-found" ->
                        ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_FOUND));
                case "admin-accounts-owner-mismatch" ->
                        ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_ACCOUNTS_OWNER_MISMATCH));
                case "currency-mismatch" ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.CURRENCY_MISMATCH));
                case "nothing-to-transfer" ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_NOTHING_TO_TRANSFER));
                case "invalid-account-status" ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_STATUS_INVALID));
                case "savings-transfer-to-third-party" ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.SAVINGS_TRANSFER_FORBIDDEN));
                case "insufficient-funds" ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INSUFFICIENT_FUNDS));
                default ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
            };
        }
    }

    @PatchMapping("/users/{userId}/accounts/{accountNumber}/bank-status")
    public ResponseEntity<?> updateBankAccountStatus(
            @PathVariable Long userId,
            @PathVariable Long accountNumber,
            @RequestBody AdminUpdateBankAccountStatusRequest body
    ) {
        if (body == null || body.getStatus() == null) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_INVALID_BANK_ACCOUNT_STATUS));
        }
        try {
            return ResponseEntity.ok(accountService.adminUpdateBankAccountStatus(userId, accountNumber, body.getStatus()));
        } catch (IllegalArgumentException e) {
            String m = e.getMessage();
            if ("account-not-found".equals(m)) {
                return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.ACCOUNT_NOT_FOUND));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_INVALID_BANK_ACCOUNT_STATUS));
        } catch (IllegalStateException e) {
            if ("admin-accounts-owner-mismatch".equals(e.getMessage())) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_ACCOUNTS_OWNER_MISMATCH));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }

    @GetMapping("/account-packages")
    public List<AccountPackage> listAccountPackages() {
        return accountPackageService.findAll();
    }

    @PatchMapping("/account-packages/{id}/active")
    public ResponseEntity<?> setAccountPackageActive(
            @PathVariable String id,
            @RequestBody AdminAccountPackageActiveRequestDto body
    ) {
        if (body == null) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
        try {
            return ResponseEntity.ok(accountPackageService.setActiveForAdmin(id, body.isActive()));
        } catch (IllegalArgumentException e) {
            if ("package-not-found".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_ACCOUNT_PACKAGE_NOT_FOUND));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }

    @PostMapping("/account-packages")
    public ResponseEntity<?> createAccountPackage(@RequestBody AdminAccountPackageCreateRequestDto body) {
        try {
            AccountPackage created = accountPackageService.createForAdmin(body);
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (IllegalArgumentException e) {
            if ("invalid-account-package-admin".equals(e.getMessage())) {
                return ResponseEntity.badRequest()
                        .body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_ACCOUNT_PACKAGE_INVALID));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        } catch (IllegalStateException e) {
            if ("package-id-exists".equals(e.getMessage())) {
                return ResponseEntity.status(HttpStatus.CONFLICT)
                        .body(new ErrorResponse(ErrorResponse.ErrorCode.ADMIN_ACCOUNT_PACKAGE_ID_EXISTS));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }
}
