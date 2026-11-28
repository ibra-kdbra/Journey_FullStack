package com.hospital.patient.core.usecase;

import com.hospital.patient.core.domain.entity.EmergencyContact;
import com.hospital.patient.core.domain.entity.InsuranceDetails;
import com.hospital.patient.core.domain.entity.Patient;
import com.hospital.patient.core.domain.exception.DuplicateEmailException;
import com.hospital.patient.core.domain.exception.PatientNotFoundException;
import com.hospital.patient.core.domain.repository.PatientRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PatientUseCaseTest {

    @Mock
    private PatientRepository patientRepository;

    private PatientUseCase patientUseCase;

    @BeforeEach
    void setUp() {
        patientUseCase = new PatientUseCase(patientRepository);
    }

    @Test
    void registerPatient_ShouldSucceed_WhenEmailIsUnique() {
        // Given
        Patient patient = Patient.builder()
                .firstName("John")
                .lastName("Doe")
                .email("john.doe@example.com")
                .dateOfBirth(LocalDate.of(1990, 1, 1))
                .build();

        when(patientRepository.findByEmail(patient.getEmail())).thenReturn(Optional.empty());
        when(patientRepository.save(any(Patient.class))).thenAnswer(i -> i.getArguments()[0]);

        // When
        Patient registered = patientUseCase.registerPatient(patient);

        // Then
        assertNotNull(registered.getId());
        assertEquals("John", registered.getFirstName());
        verify(patientRepository).save(any(Patient.class));
    }

    @Test
    void registerPatient_ShouldThrowException_WhenEmailExists() {
        // Given
        Patient patient = Patient.builder().email("existing@example.com").build();
        when(patientRepository.findByEmail(patient.getEmail())).thenReturn(Optional.of(patient));

        // When & Then
        assertThrows(DuplicateEmailException.class, () -> patientUseCase.registerPatient(patient));
        verify(patientRepository, never()).save(any());
    }

    @Test
    void getPatientById_ShouldThrowNotFound_WhenMissing() {
        when(patientRepository.findById("nope")).thenReturn(Optional.empty());
        assertThrows(PatientNotFoundException.class, () -> patientUseCase.getPatientById("nope"));
    }

    @Test
    void changeEmail_ShouldThrowDuplicate_WhenTaken() {
        when(patientRepository.findByEmail("taken@example.com"))
                .thenReturn(Optional.of(Patient.builder().build()));
        assertThrows(DuplicateEmailException.class, () -> patientUseCase.changeEmail("id", "taken@example.com"));
    }

    @Test
    void getPatientById_ShouldReturnPatient_WhenExists() {
        // Given
        String id = "test-id";
        Patient patient = Patient.builder().id(id).firstName("Jane").build();
        when(patientRepository.findById(id)).thenReturn(Optional.of(patient));

        // When
        Patient found = patientUseCase.getPatientById(id);

        // Then
        assertEquals("Jane", found.getFirstName());
    }

    @Test
    void updateProfile_ShouldUpdateFirstAndLastNameIndependently() {
        // Given
        String id = "test-id";
        Patient patient = Patient.builder().id(id).firstName("Jane").lastName("Roe").build();
        when(patientRepository.findById(id)).thenReturn(Optional.of(patient));
        when(patientRepository.save(any(Patient.class))).thenAnswer(i -> i.getArguments()[0]);

        // When
        Patient updated = patientUseCase.updateProfile(id, "Janet", "Roe", "555-0100");

        // Then: first name changed, last name untouched
        assertEquals("Janet", updated.getFirstName());
        assertEquals("Roe", updated.getLastName());
        assertEquals("555-0100", updated.getPhoneNumber());

        // When: only the last name changes
        updated = patientUseCase.updateProfile(id, "Janet", "Smith", "555-0100");

        // Then
        assertEquals("Janet", updated.getFirstName());
        assertEquals("Smith", updated.getLastName());
    }

    private Patient existing(String id) {
        Patient p = Patient.builder().id(id).firstName("Jane").lastName("Roe").email("jane@example.com")
                .dateOfBirth(LocalDate.of(1990, 1, 1)).build();
        lenient().when(patientRepository.findById(id)).thenReturn(Optional.of(p));
        lenient().when(patientRepository.save(any(Patient.class))).thenAnswer(i -> i.getArguments()[0]);
        return p;
    }

    @Test
    void registerPatient_ShouldStampIdTimestampsAndNotArchived() {
        Patient patient = Patient.builder().email("a@example.com").isArchived(true).build();
        when(patientRepository.findByEmail("a@example.com")).thenReturn(Optional.empty());
        when(patientRepository.save(any(Patient.class))).thenAnswer(i -> i.getArguments()[0]);

        Patient registered = patientUseCase.registerPatient(patient);

        assertNotNull(registered.getId());
        assertNotNull(registered.getCreatedAt());
        assertNotNull(registered.getUpdatedAt());
        assertFalse(registered.isArchived());
    }

    @Test
    void getAllActivePatients_ShouldAskRepositoryForNonArchived() {
        Patient p = Patient.builder().id("1").build();
        when(patientRepository.findByArchived(false)).thenReturn(List.of(p));

        assertEquals(List.of(p), patientUseCase.getAllActivePatients());
        verify(patientRepository, never()).findByArchived(true);
    }

    @Test
    void getActivePatients_ShouldPassPageAndSize_AndRejectBadValues() {
        Patient p = Patient.builder().id("1").build();
        when(patientRepository.findByArchived(false, 2, 10)).thenReturn(List.of(p));

        assertEquals(List.of(p), patientUseCase.getActivePatients(2, 10));
        assertThrows(IllegalArgumentException.class, () -> patientUseCase.getActivePatients(-1, 10));
        assertThrows(IllegalArgumentException.class, () -> patientUseCase.getActivePatients(0, 0));
    }

    @Test
    void archiveAndRestore_ShouldToggleFlagAndPersist() {
        Patient p = existing("1");

        patientUseCase.archivePatient("1");
        assertTrue(p.isArchived());
        patientUseCase.restorePatient("1");
        assertFalse(p.isArchived());
        verify(patientRepository, times(2)).save(p);
        assertNotNull(p.getUpdatedAt());
    }

    @Test
    void archive_ShouldThrowNotFound_WhenMissing() {
        when(patientRepository.findById("nope")).thenReturn(Optional.empty());
        assertThrows(PatientNotFoundException.class, () -> patientUseCase.archivePatient("nope"));
        assertThrows(PatientNotFoundException.class, () -> patientUseCase.restorePatient("nope"));
        verify(patientRepository, never()).save(any());
    }

    @Test
    void updateInsurance_ShouldReplaceDetails() {
        Patient p = existing("1");
        InsuranceDetails ins = InsuranceDetails.builder().providerName("Acme").isActive(true).build();

        Patient updated = patientUseCase.updateInsurance("1", ins);

        assertSame(ins, updated.getInsuranceDetails());
        assertSame(p, updated);
    }

    @Test
    void updateEmergencyContact_ShouldReplaceContact() {
        existing("1");
        EmergencyContact contact = EmergencyContact.builder().name("John").phoneNumber("555").build();

        assertSame(contact, patientUseCase.updateEmergencyContact("1", contact).getEmergencyContact());
    }

    @Test
    void searchByName_ShouldDelegateToRepositoryQuery() {
        Patient p = Patient.builder().id("1").firstName("Jane").build();
        when(patientRepository.searchByName("jan")).thenReturn(List.of(p));

        assertEquals(List.of(p), patientUseCase.searchByName("jan"));
    }

    @Test
    void isInsuranceValid_ShouldReflectDetails() {
        Patient p = existing("1");
        assertFalse(patientUseCase.isInsuranceValid("1"));
        p.setInsuranceDetails(InsuranceDetails.builder().isActive(false).build());
        assertFalse(patientUseCase.isInsuranceValid("1"));
        p.setInsuranceDetails(InsuranceDetails.builder().isActive(true).build());
        assertTrue(patientUseCase.isInsuranceValid("1"));
    }

    @Test
    void changeEmail_ShouldUpdateEmail_WhenFree() {
        existing("1");
        when(patientRepository.findByEmail("new@example.com")).thenReturn(Optional.empty());

        assertEquals("new@example.com", patientUseCase.changeEmail("1", "new@example.com").getEmail());
    }

    @Test
    void getArchivedPatients_ShouldAskRepositoryForArchived() {
        Patient p = Patient.builder().id("1").isArchived(true).build();
        when(patientRepository.findByArchived(true)).thenReturn(List.of(p));

        assertEquals(List.of(p), patientUseCase.getArchivedPatients());
    }

    @Test
    void bulkArchive_ShouldArchiveEveryId() {
        Patient a = existing("a");
        Patient b = existing("b");

        patientUseCase.bulkArchive(List.of("a", "b"));

        assertTrue(a.isArchived());
        assertTrue(b.isArchived());
    }

    @Test
    void isAdult_ShouldCompareAgainstEighteenYears() {
        Patient p = existing("1");
        p.setDateOfBirth(LocalDate.now().minusYears(30));
        assertTrue(patientUseCase.isAdult("1"));
        p.setDateOfBirth(LocalDate.now().minusYears(17));
        assertFalse(patientUseCase.isAdult("1"));
    }

    @Test
    void getPatientSummary_ShouldDescribeStatus() {
        Patient p = existing("1");
        assertEquals("Patient: Jane Roe, Email: jane@example.com, Status: Active", patientUseCase.getPatientSummary("1"));
        p.setArchived(true);
        assertTrue(patientUseCase.getPatientSummary("1").endsWith("Status: Archived"));
    }
}
