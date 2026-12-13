package com.danteduranda.backend.entity;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "contacts")
@Data
public class Contact {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "owner_id")
    private User owner;

    @Column(nullable = false)
    private String contactEmail;

    private String contactName;

    private String contactPhone;

    @Column(columnDefinition = "text")
    private String contactPicture;
}


