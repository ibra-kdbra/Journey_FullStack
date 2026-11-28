package com.hospital.clinical.core.domain.repository;

import com.hospital.clinical.core.domain.entity.MedicalRecord;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface MedicalRecordRepository {
    MedicalRecord save(MedicalRecord record);
    Optional<MedicalRecord> findById(String id);
    /** Records dated strictly after the given time. */
    List<MedicalRecord> findByRecordDateAfter(LocalDateTime time);
    List<MedicalRecord> findByDoctorId(String doctorId);
    List<MedicalRecord> findAllByPatientId(String patientId);
    void deleteById(String id);
}
