package com.danteduranda.backend.controller;

import com.danteduranda.backend.dto.ErrorResponse;
import com.danteduranda.backend.dto.appointmentDto.AppointmentCreateRequestDto;
import com.danteduranda.backend.dto.appointmentDto.AppointmentResponseDto;
import com.danteduranda.backend.dto.appointmentDto.BranchResponseDto;
import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.repository.UserRepository;
import com.danteduranda.backend.service.AppointmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final UserRepository userRepository;

    @GetMapping("/branches")
    public List<BranchResponseDto> listBranches() {
        return appointmentService.listBranches();
    }

    @GetMapping("/appointments/me")
    public ResponseEntity<?> myAppointments(Authentication authentication) {
        try {
            User user = resolveUser(authentication);
            return ResponseEntity.ok(appointmentService.listMyAppointments(user));
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }

    @PostMapping("/appointments/me")
    public ResponseEntity<?> book(Authentication authentication, @RequestBody AppointmentCreateRequestDto req) {
        try {
            User user = resolveUser(authentication);
            AppointmentResponseDto dto = appointmentService.book(user, req);
            return ResponseEntity.ok(dto);
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_APPOINTMENT_REQUEST));
        } catch (IllegalStateException e) {
            if ("user-account-restricted".equals(e.getMessage())) {
                return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.USER_ACCOUNT_RESTRICTED));
            }
            return switch (e.getMessage()) {
                case "appointment-already-exists" ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.APPOINTMENT_ALREADY_EXISTS));
                case "branch-not-found" ->
                        ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.BRANCH_NOT_FOUND));
                default ->
                        ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
            };
        }
    }

    @DeleteMapping("/appointments/me/{appointmentId}")
    public ResponseEntity<?> cancel(Authentication authentication, @PathVariable Long appointmentId) {
        try {
            User user = resolveUser(authentication);
            appointmentService.cancel(user, appointmentId);
            return ResponseEntity.ok().build();
        } catch (SecurityException e) {
            return ResponseEntity.status(403).body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.INVALID_APPOINTMENT_REQUEST));
        } catch (IllegalStateException e) {
            if ("appointment-not-found".equals(e.getMessage())) {
                return ResponseEntity.status(404).body(new ErrorResponse(ErrorResponse.ErrorCode.APPOINTMENT_NOT_FOUND));
            }
            return ResponseEntity.badRequest().body(new ErrorResponse(ErrorResponse.ErrorCode.GENERIC));
        }
    }

    private User resolveUser(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated() || authentication.getName() == null) {
            throw new SecurityException("unauthorized");
        }
        return userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new SecurityException("unauthorized"));
    }
}

