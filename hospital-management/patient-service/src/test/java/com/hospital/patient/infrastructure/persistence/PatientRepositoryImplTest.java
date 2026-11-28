package com.hospital.patient.infrastructure.persistence;

import com.hospital.patient.core.domain.entity.EmergencyContact;
import com.hospital.patient.core.domain.entity.InsuranceDetails;
import com.hospital.patient.core.domain.entity.Patient;
import com.hospital.patient.core.usecase.PatientUseCase;
import com.hospital.patient.infrastructure.persistence.mapper.PatientPersistenceMapperImpl;
import com.hospital.patient.infrastructure.persistence.repository.JpaPatientRepository;
import com.hospital.patient.infrastructure.persistence.repository.PatientRepositoryImpl;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.context.annotation.Import;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest
@Import({PatientRepositoryImpl.class, PatientPersistenceMapperImpl.class})
class PatientRepositoryImplTest {

    @Autowired
    private PatientRepositoryImpl repository;

    @Autowired
    private JpaPatientRepository jpaRepository;

    private PatientUseCase useCase() {
        return new PatientUseCase(repository);
    }

    private Patient register() {
        return useCase().registerPatient(Patient.builder()
                .firstName("John")
                .lastName("Doe")
                .email("john.doe@example.com")
                .dateOfBirth(LocalDate.of(1990, 1, 1))
                .build());
    }

    @Test
    void archivedFlagSurvivesReload() {
        Patient saved = register();
        useCase().archivePatient(saved.getId());
        jpaRepository.flush();

        assertTrue(repository.findById(saved.getId()).orElseThrow().isArchived());
        assertTrue(useCase().getAllActivePatients().isEmpty());
        assertEquals(1, useCase().getArchivedPatients().size());

        useCase().restorePatient(saved.getId());
        assertFalse(repository.findById(saved.getId()).orElseThrow().isArchived());
    }

    @Test
    void insuranceAndEmergencyContactSurviveRoundTrip() {
        Patient saved = register();
        useCase().updateInsurance(saved.getId(), InsuranceDetails.builder()
                .providerName("Acme Health")
                .policyNumber("P-123")
                .groupNumber("G-9")
                .isActive(true)
                .build());
        useCase().updateEmergencyContact(saved.getId(), EmergencyContact.builder()
                .name("Jane Doe")
                .relationship("Spouse")
                .phoneNumber("555-0100")
                .email("jane@example.com")
                .build());
        jpaRepository.flush();

        Patient loaded = repository.findById(saved.getId()).orElseThrow();
        assertEquals("Acme Health", loaded.getInsuranceDetails().getProviderName());
        assertEquals("P-123", loaded.getInsuranceDetails().getPolicyNumber());
        assertEquals("G-9", loaded.getInsuranceDetails().getGroupNumber());
        assertTrue(loaded.getInsuranceDetails().isActive());
        assertTrue(useCase().isInsuranceValid(saved.getId()));
        assertEquals("Jane Doe", loaded.getEmergencyContact().getName());
        assertEquals("Spouse", loaded.getEmergencyContact().getRelationship());
        assertEquals("555-0100", loaded.getEmergencyContact().getPhoneNumber());
        assertEquals("jane@example.com", loaded.getEmergencyContact().getEmail());
    }

    @Test
    void updatedAtSurvivesRoundTrip() {
        Patient saved = register();
        LocalDateTime stamp = LocalDateTime.of(2026, 1, 2, 3, 4, 5);
        saved.setUpdatedAt(stamp);
        repository.save(saved);
        jpaRepository.flush();

        assertEquals(stamp, repository.findById(saved.getId()).orElseThrow().getUpdatedAt());
    }

    private Patient registerNamed(String first, String last, String email) {
        return useCase().registerPatient(Patient.builder()
                .firstName(first).lastName(last).email(email)
                .dateOfBirth(LocalDate.of(1990, 1, 1)).build());
    }

    @Test
    void roundTripPreservesBasicFields() {
        Patient saved = register();
        jpaRepository.flush();

        Patient loaded = repository.findByEmail("john.doe@example.com").orElseThrow();
        assertEquals(saved.getId(), loaded.getId());
        assertEquals("John", loaded.getFirstName());
        assertEquals("Doe", loaded.getLastName());
        assertEquals(LocalDate.of(1990, 1, 1), loaded.getDateOfBirth());
        assertNotNull(loaded.getCreatedAt());
        assertTrue(repository.findByEmail("nobody@example.com").isEmpty());
    }

    @Test
    void findByArchivedSeparatesActiveFromArchived() {
        Patient a = registerNamed("Ann", "A", "a@example.com");
        registerNamed("Bob", "B", "b@example.com");
        useCase().archivePatient(a.getId());
        jpaRepository.flush();

        assertEquals(1, repository.findByArchived(true).size());
        assertEquals("Bob", repository.findByArchived(false).get(0).getFirstName());
    }

    @Test
    void findByArchivedPaginatesInStableOrder() {
        for (int i = 0; i < 5; i++) {
            Patient p = registerNamed("P" + i, "X", "p" + i + "@example.com");
            p.setCreatedAt(LocalDateTime.of(2026, 1, 1, 0, 0).plusMinutes(i));
            repository.save(p);
        }
        jpaRepository.flush();

        var first = repository.findByArchived(false, 0, 2);
        var second = repository.findByArchived(false, 1, 2);
        var last = repository.findByArchived(false, 2, 2);
        assertEquals(List.of("P0", "P1"), first.stream().map(Patient::getFirstName).toList());
        assertEquals(List.of("P2", "P3"), second.stream().map(Patient::getFirstName).toList());
        assertEquals(List.of("P4"), last.stream().map(Patient::getFirstName).toList());
        assertTrue(repository.findByArchived(false, 3, 2).isEmpty());
    }

    @Test
    void searchByNameMatchesFirstOrLastNameIgnoringCase() {
        registerNamed("Alice", "Smith", "alice@example.com");
        registerNamed("Bob", "Alison", "bob@example.com");
        registerNamed("Carol", "Jones", "carol@example.com");
        jpaRepository.flush();

        assertEquals(2, repository.searchByName("ALI").size());
        assertEquals(1, repository.searchByName("jones").size());
        assertTrue(repository.searchByName("zzz").isEmpty());
        assertTrue(repository.searchByName("%").isEmpty()); // wildcard is escaped, not a match-all
    }
}
