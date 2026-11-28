package com.hospital.patient.core.domain.repository;

import com.hospital.patient.core.domain.entity.Patient;
import java.util.List;
import java.util.Optional;

public interface PatientRepository {
    Patient save(Patient patient);
    Optional<Patient> findById(String id);
    Optional<Patient> findByEmail(String email);
    /** Patients with the given archived flag, oldest first. */
    List<Patient> findByArchived(boolean archived);
    /** One zero-based page of patients with the given archived flag, oldest first. */
    List<Patient> findByArchived(boolean archived, int page, int size);
    /** Case-insensitive match of the query against first or last name. */
    List<Patient> searchByName(String query);
    void deleteById(String id);
}
