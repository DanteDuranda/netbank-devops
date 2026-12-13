package com.danteduranda.backend.dto;

import lombok.Data;

@Data
public class RegisterRequestDTO {
    private String username;
    private String email;
    private String surName;
    private String foreName;
    private String password;
    private String phoneNumber;
}

