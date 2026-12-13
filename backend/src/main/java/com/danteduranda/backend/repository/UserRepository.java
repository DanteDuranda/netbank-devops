package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.UserAccountStatus;
import com.danteduranda.backend.entity.UserRole;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);
    Optional<User> findByUsername(String username);
    Optional<User> findByPhoneNumber(String phoneNumber);

    List<User> findByEmailContainingIgnoreCase(String emailPart);
    List<User> findByPhoneNumberContaining(String phonePart);

    List<User> findByAccountStatusOrderByCreatedAtAsc(UserAccountStatus status);

    long countByRole(UserRole role);

    boolean existsByEmail(String email);
    boolean existsByUsername(String username);

    @Query("""
            SELECT u FROM User u WHERE
            :q IS NULL OR TRIM(:q) = '' OR
            LOWER(u.email) LIKE LOWER(CONCAT('%', :q, '%')) OR
            LOWER(u.username) LIKE LOWER(CONCAT('%', :q, '%')) OR
            LOWER(u.foreName) LIKE LOWER(CONCAT('%', :q, '%')) OR
            LOWER(u.surName) LIKE LOWER(CONCAT('%', :q, '%'))
            """)
    Page<User> searchUsers(@Param("q") String q, Pageable pageable);
}