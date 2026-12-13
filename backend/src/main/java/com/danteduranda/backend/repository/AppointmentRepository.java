package com.danteduranda.backend.repository;

import com.danteduranda.backend.entity.appointment.Appointment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findByStatusOrderByAppointmentTimeAsc(Appointment.AppointmentStatus status);

    List<Appointment> findByUser_IdOrderByAppointmentTimeDesc(Long userId);

    List<Appointment> findByUser_IdAndStatusOrderByAppointmentTimeAsc(Long userId, Appointment.AppointmentStatus status);

    boolean existsByUserIdAndStatusAndAppointmentTimeAfter(
            Long userId,
            Appointment.AppointmentStatus status,
            LocalDateTime time
    );
}

