package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.Contact;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface ContactRepository extends JpaRepository<Contact, Long> {
    List<Contact> findByOwnerId(Long ownerId);
    boolean existsByOwnerIdAndContactEmailIgnoreCase(Long ownerId, String contactEmail);
}

