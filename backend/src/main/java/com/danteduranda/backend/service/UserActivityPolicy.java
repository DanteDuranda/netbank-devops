package com.danteduranda.backend.service;

import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.UserAccountStatus;
import com.danteduranda.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class UserActivityPolicy {

    private final UserRepository userRepository;

    public void assertMayInitiateBankingWrites(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new SecurityException("user-not-found"));
        assertMayInitiateBankingWrites(user);
    }

    public void assertMayInitiateBankingWrites(User user) {
        UserAccountStatus status = user.getAccountStatus() == null
                ? UserAccountStatus.ACTIVE
                : user.getAccountStatus();
        if (status == UserAccountStatus.RESTRICTED) {
            throw new IllegalStateException("user-account-restricted");
        }
        if (status != UserAccountStatus.ACTIVE) {
            throw new SecurityException("user-not-active");
        }
    }
}
