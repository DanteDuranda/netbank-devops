package com.danteduranda.backend.dto.admin;

import com.danteduranda.backend.dto.debtRequestDto.DebtRequestResponseDto;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class AdminUserDebtRequestRowDto {
    private DebtRequestResponseDto request;
    /** OUTGOING: user initiated; INCOMING: user was asked to pay */
    private String perspective;
}
