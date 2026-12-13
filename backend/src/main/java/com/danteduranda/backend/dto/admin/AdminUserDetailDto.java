package com.danteduranda.backend.dto.admin;

import com.danteduranda.backend.dto.accountDto.AccountResponseDto;
import com.danteduranda.backend.dto.appointmentDto.AppointmentResponseDto;
import com.danteduranda.backend.dto.transactionDto.TransactionResponseDto;
import lombok.Builder;
import lombok.Data;

import java.util.List;

@Data
@Builder
public class AdminUserDetailDto {
    private AdminUserSummaryDto user;
    private List<AccountResponseDto> accounts;
    private List<AppointmentResponseDto> appointments;
    private List<TransactionResponseDto> recentTransactions;
    private List<AdminUserDebtRequestRowDto> debtRequests;
}
