package com.danteduranda.backend.dto.debtRequestDto;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class DebtRequestResponseDto {
    private Long id;
    private String requesterName;
    private String requesterEmail;
    private String recipientName;
    private String recipientEmail;
    private BigDecimal amount;
    private String currency;
    private String description;
    private String status;
    private LocalDateTime createdAt;
    private LocalDateTime respondedAt;
    private Long acceptedTransactionId;
}
