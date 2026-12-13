package com.danteduranda.backend.dto;

import com.danteduranda.backend.entity.User;

import java.util.Optional;

public class UserResponseDTO {
    private Long id;
    private String email;
    private String username;
    private String surName;
    private String foreName;

    public UserResponseDTO(Long id, String email, String username, String surName, String foreName) {
        this.id = id;
        this.email = email;
        this.username = username;
        this.surName = surName;
        this.foreName = foreName;
    }

    public UserResponseDTO(User userEntity) {
        this.id = userEntity.getId();
        this.email = userEntity.getEmail();
        this.username = userEntity.getUsername();
        this.surName = userEntity.getSurName();
        this.foreName = userEntity.getForeName();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getSurName() {
        return surName;
    }

    public void setSurName(String surName) {
        this.surName = surName;
    }

    public String getForeName() {
        return foreName;
    }

    public void setForeName(String foreName) {
        this.foreName = foreName;
    }
}