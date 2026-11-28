package com.hospital.scheduling.core.domain.repository;

import com.hospital.scheduling.core.domain.entity.Appointment;
import com.hospital.scheduling.core.domain.entity.AppointmentStatus;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository {
    Appointment save(Appointment appointment);
    Optional<Appointment> findById(String id);
    List<Appointment> findByDoctorId(String doctorId);
    List<Appointment> findByPatientId(String patientId);
    List<Appointment> findByStatus(AppointmentStatus status);
    /** Appointments whose startTime lies in [from, to). */
    List<Appointment> findByStartTimeBetween(LocalDateTime from, LocalDateTime to);
    /** A doctor's appointments starting strictly after the given time. */
    List<Appointment> findByDoctorIdAndStartTimeAfter(String doctorId, LocalDateTime time);
    void deleteById(String id);
}
