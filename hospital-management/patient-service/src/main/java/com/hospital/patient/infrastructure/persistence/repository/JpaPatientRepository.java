package com.hospital.patient.infrastructure.persistence.repository;

import com.hospital.patient.infrastructure.persistence.entity.PatientEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;
import java.util.List;
import java.util.Optional;

public interface JpaPatientRepository extends JpaRepository<PatientEntity, String> {
    Optional<PatientEntity> findByEmail(String email);

    List<PatientEntity> findByArchivedOrderByCreatedAtAscIdAsc(boolean archived);

    List<PatientEntity> findByArchived(boolean archived, Pageable pageable);

    List<PatientEntity> findByFirstNameContainingIgnoreCaseOrLastNameContainingIgnoreCase(
            String firstName, String lastName);
}
