package com.danteduranda.backend.service;

import com.danteduranda.backend.dto.appointmentDto.AppointmentCreateRequestDto;
import com.danteduranda.backend.dto.appointmentDto.AppointmentResponseDto;
import com.danteduranda.backend.dto.appointmentDto.BranchResponseDto;
import com.danteduranda.backend.entity.User;
import com.danteduranda.backend.entity.appointment.Appointment;
import com.danteduranda.backend.entity.appointment.Branch;
import com.danteduranda.backend.repository.AppointmentRepository;
import com.danteduranda.backend.repository.BranchRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AppointmentService {

    private final BranchRepository branchRepository;
    private final AppointmentRepository appointmentRepository;
    private final UserActivityPolicy userActivityPolicy;

    public List<BranchResponseDto> listBranches() {
        return branchRepository.findAll().stream().map(this::toBranchDto).toList();
    }

    public List<AppointmentResponseDto> listMyAppointments(User user) {
        if (user == null || user.getId() == null) {
            throw new SecurityException("unauthorized");
        }
        return appointmentRepository
                .findByUser_IdAndStatusOrderByAppointmentTimeAsc(user.getId(), Appointment.AppointmentStatus.BOOKED)
                .stream()
                .map(a -> toAppointmentDto(a, false))
                .toList();
    }

    public List<AppointmentResponseDto> listBookedAppointmentsForAdmin() {
        return appointmentRepository
                .findByStatusOrderByAppointmentTimeAsc(Appointment.AppointmentStatus.BOOKED)
                .stream()
                .map(a -> toAppointmentDto(a, true))
                .toList();
    }

    public List<AppointmentResponseDto> listAppointmentsForUserAdmin(Long userId) {
        return appointmentRepository.findByUser_IdOrderByAppointmentTimeDesc(userId).stream()
                .map(a -> toAppointmentDto(a, true))
                .toList();
    }

    @Transactional
    public AppointmentResponseDto book(User user, AppointmentCreateRequestDto req) {
        if (user == null || user.getId() == null) {
            throw new SecurityException("unauthorized");
        }
        userActivityPolicy.assertMayInitiateBankingWrites(user);
        if (req == null || req.getBranchId() == null || req.getDatetimeLocal() == null || req.getType() == null) {
            throw new IllegalArgumentException("invalid-appointment-request");
        }

        LocalDateTime when;
        try {
            when = LocalDateTime.parse(req.getDatetimeLocal().trim());
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("invalid-appointment-request");
        }
        if (when.isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("invalid-appointment-request");
        }
        // Hourly appointments only (every hour, :00)
        if (when.getMinute() != 0 || when.getSecond() != 0 || when.getNano() != 0) {
            throw new IllegalArgumentException("invalid-appointment-request");
        }

        boolean alreadyBooked = appointmentRepository.existsByUserIdAndStatusAndAppointmentTimeAfter(
                user.getId(),
                Appointment.AppointmentStatus.BOOKED,
                LocalDateTime.now()
        );
        if (alreadyBooked) {
            throw new IllegalStateException("appointment-already-exists");
        }

        Branch branch = branchRepository.findById(req.getBranchId())
                .orElseThrow(() -> new IllegalStateException("branch-not-found"));

        Appointment appt = new Appointment();
        appt.setUser(user);
        appt.setBranch(branch);
        appt.setAppointmentTime(when);
        appt.setType(req.getType().trim());
        appt.setStatus(Appointment.AppointmentStatus.BOOKED);

        return toAppointmentDto(appointmentRepository.save(appt), false);
    }

    @Transactional
    public void cancel(User user, Long appointmentId) {
        if (user == null || user.getId() == null) {
            throw new SecurityException("unauthorized");
        }
        if (appointmentId == null) {
            throw new IllegalArgumentException("invalid-appointment-request");
        }

        Appointment appt = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new IllegalStateException("appointment-not-found"));

        if (appt.getUser() == null || appt.getUser().getId() == null || !appt.getUser().getId().equals(user.getId())) {
            throw new SecurityException("forbidden-appointment");
        }

        appt.setStatus(Appointment.AppointmentStatus.CANCELLED);
        appointmentRepository.save(appt);
    }

    private BranchResponseDto toBranchDto(Branch branch) {
        return BranchResponseDto.builder()
                .id(branch.getId())
                .name(branch.getName())
                .address(branch.getAddress())
                .city(branch.getCity())
                .lat(branch.getLat())
                .lng(branch.getLng())
                .build();
    }

    private AppointmentResponseDto toAppointmentDto(Appointment appt, boolean includeUserContext) {
        Branch b = appt.getBranch();
        AppointmentResponseDto.AppointmentResponseDtoBuilder builder = AppointmentResponseDto.builder()
                .id(appt.getId())
                .branchId(b == null ? null : b.getId())
                .branchName(b == null ? null : b.getName())
                .branchAddress(b == null ? null : b.getAddress())
                .branchCity(b == null ? null : b.getCity())
                .branchLat(b == null ? null : b.getLat())
                .branchLng(b == null ? null : b.getLng())
                .datetimeLocal(appt.getAppointmentTime() == null ? null : appt.getAppointmentTime().toString())
                .type(appt.getType())
                .status(appt.getStatus() == null ? null : appt.getStatus().name());
        if (includeUserContext && appt.getUser() != null) {
            builder.userId(appt.getUser().getId());
            builder.userEmail(appt.getUser().getEmail());
        }
        return builder.build();
    }
}

