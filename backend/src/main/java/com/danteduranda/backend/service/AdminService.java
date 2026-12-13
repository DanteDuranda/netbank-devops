package com.danteduranda.backend.service;
import com.danteduranda.backend.dto.admin.AdminUserDetailDto;
import com.danteduranda.backend.dto.admin.AdminUserSummaryDto;
import com.danteduranda.backend.dto.admin.UpdateUserStatusRequest;
import com.danteduranda.backend.dto.transactionDto.TransactionResponseDto;
import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.UserAccountStatus;
import com.danteduranda.backend.entity.UserRole;
import com.danteduranda.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final AccountService accountService;
    private final AppointmentService appointmentService;
    private final TransactionService transactionService;
    private final DebtRequestService debtRequestService;

    public List<AdminUserSummaryDto> listPendingRegistrations() {
        return userRepository.findByAccountStatusOrderByCreatedAtAsc(UserAccountStatus.PENDING_APPROVAL).stream()
                .map(this::toSummary)
                .toList();
    }

    public Page<AdminUserSummaryDto> searchUsers(String q, int page, int size) {
        var pageable = PageRequest.of(page, size, Sort.by(Sort.Order.desc("id")));
        String query = q == null ? "" : q.trim();
        return userRepository.searchUsers(query, pageable).map(this::toSummary);
    }

    public AdminUserDetailDto getUserDetail(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("user-not-found"));
        List<TransactionResponseDto> txs = transactionService.getAllTransactions(user.getEmail(), null).stream()
                .limit(100)
                .toList();
        return AdminUserDetailDto.builder()
                .user(toSummary(user))
                .accounts(accountService.getAccountsByOwnerEmail(user.getEmail()))
                .appointments(appointmentService.listAppointmentsForUserAdmin(userId))
                .recentTransactions(txs)
                .debtRequests(debtRequestService.listDebtRequestsForUserAdmin(userId))
                .build();
    }

    @Transactional
    public void approveRegistration(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("user-not-found"));
        if (user.getAccountStatus() != UserAccountStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("invalid-target-status");
        }
        user.setAccountStatus(UserAccountStatus.ACTIVE);
        userRepository.save(user);
    }

    @Transactional
    public void rejectRegistration(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("user-not-found"));
        if (user.getAccountStatus() != UserAccountStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("invalid-target-status");
        }
        if (user.getRole() == UserRole.ADMIN) {
            throw new IllegalStateException("cannot-modify-admin");
        }
        userRepository.delete(user);
    }

    @Transactional
    public void updateAccountStatus(Long userId, UpdateUserStatusRequest request) {
        if (request == null || request.getAccountStatus() == null || request.getAccountStatus().isBlank()) {
            throw new IllegalArgumentException("invalid-status");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("user-not-found"));
        if (user.getRole() == UserRole.ADMIN) {
            throw new IllegalStateException("cannot-modify-admin");
        }
        UserAccountStatus next = parseStatus(request.getAccountStatus().trim().toUpperCase());
        if (next == UserAccountStatus.PENDING_APPROVAL) {
            throw new IllegalArgumentException("invalid-status");
        }
        user.setAccountStatus(next);
        userRepository.save(user);
    }

    private UserAccountStatus parseStatus(String raw) {
        try {
            return UserAccountStatus.valueOf(raw);
        } catch (IllegalArgumentException ex) {
            throw new IllegalArgumentException("invalid-status");
        }
    }

    private AdminUserSummaryDto toSummary(User u) {
        return AdminUserSummaryDto.builder()
                .id(u.getId())
                .email(u.getEmail())
                .username(u.getUsername())
                .foreName(u.getForeName())
                .surName(u.getSurName())
                .phoneNumber(u.getPhoneNumber())
                .role(u.getRole() == null ? UserRole.USER.name() : u.getRole().name())
                .accountStatus(u.getAccountStatus() == null ? UserAccountStatus.ACTIVE.name() : u.getAccountStatus().name())
                .createdAt(u.getCreatedAt())
                .build();
    }
}
