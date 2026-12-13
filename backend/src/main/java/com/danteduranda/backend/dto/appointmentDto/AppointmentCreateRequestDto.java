package com.danteduranda.backend.dto.appointmentDto;

import lombok.Data;

@Data
public class AppointmentCreateRequestDto {
    private Long branchId;
    private String datetimeLocal;
    private String type;
}

