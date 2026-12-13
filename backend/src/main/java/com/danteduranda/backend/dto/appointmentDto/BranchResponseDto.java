package com.danteduranda.backend.dto.appointmentDto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class BranchResponseDto {
    private Long id;
    private String name;
    private String address;
    private String city;
    private Double lat;
    private Double lng;
}

