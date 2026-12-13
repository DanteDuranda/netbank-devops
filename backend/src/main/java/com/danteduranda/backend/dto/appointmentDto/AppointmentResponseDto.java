package com.danteduranda.backend.dto.appointmentDto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class AppointmentResponseDto {
    private Long id;
    private Long branchId;
    private String branchName;
    private String branchAddress;
    private String branchCity;
    private Double branchLat;
    private Double branchLng;
    private String datetimeLocal;
    private String type;
    private String status;
    private Long userId;
    private String userEmail;
}

