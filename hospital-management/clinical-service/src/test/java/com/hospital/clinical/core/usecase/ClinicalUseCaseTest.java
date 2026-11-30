package com.hospital.clinical.core.usecase;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.hospital.clinical.core.domain.entity.Doctor;
import com.hospital.clinical.core.domain.entity.MedicalRecord;
import com.hospital.clinical.core.domain.repository.DoctorRepository;
import com.hospital.clinical.core.domain.repository.MedicalRecordRepository;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class ClinicalUseCaseTest {

    private InMemoryDoctors doctors;
    private InMemoryRecords records;
    private ClinicalUseCase useCase;

    @BeforeEach
    void setUp() {
        doctors = new InMemoryDoctors();
        records = new InMemoryRecords();
        useCase = new ClinicalUseCase(doctors, records);
    }

    private Doctor doctor(String name, String spec, String dept) {
        return useCase.registerDoctor(Doctor.builder().name(name).specialization(spec).department(dept).build());
    }

    private MedicalRecord record(String patient, String doctor, String diagnosis) {
        return useCase.addMedicalRecord(MedicalRecord.builder()
                .patientId(patient).doctorId(doctor).diagnosis(diagnosis).build());
    }

    @Test
    void registerDoctorAssignsIdAndMarksAvailable() {
        var d = doctor("Who", "Cardiology", "Heart");
        assertNotNull(d.getId());
        assertTrue(d.isAvailable());
        assertEquals(d, doctors.findById(d.getId()).orElseThrow());
    }

    @Test
    void availabilityCanBeToggledAndBulkUpdated() {
        var a = doctor("A", "Cardiology", "Heart");
        var b = doctor("B", "Neurology", "Brain");
        useCase.setAvailability(a.getId(), false);
        assertFalse(doctors.findById(a.getId()).orElseThrow().isAvailable());
        assertEquals(List.of(b.getId()), useCase.getAvailableDoctors().stream().map(Doctor::getId).toList());

        useCase.bulkAvailabilityUpdate(List.of(a.getId(), b.getId()), false);
        assertTrue(useCase.getAvailableDoctors().isEmpty());
        useCase.bulkAvailabilityUpdate(List.of(a.getId(), b.getId()), true);
        assertEquals(2, useCase.getAvailableDoctors().size());
    }

    @Test
    void unknownDoctorOrRecordIsRejected() {
        assertThrows(RuntimeException.class, () -> useCase.setAvailability("nope", true));
        assertThrows(NoSuchElementException.class, () -> useCase.assignDepartment("nope", "Heart"));
        assertThrows(NoSuchElementException.class, () -> useCase.updateDiagnosis("nope", "x"));
        assertFalse(useCase.isSpecialist("nope", "Cardiology"));
    }

    @Test
    void specialistAndDepartmentSearchesIgnoreCase() {
        var a = doctor("A", "Cardiology", "Heart");
        doctor("B", "Neurology", "Brain");
        assertEquals(List.of(a.getId()), useCase.findSpecialists("cardiology").stream().map(Doctor::getId).toList());
        assertEquals(List.of(a.getId()), useCase.getDepartmentDoctors("HEART").stream().map(Doctor::getId).toList());
        assertTrue(useCase.findSpecialists("Dermatology").isEmpty());
        assertTrue(useCase.isSpecialist(a.getId(), "CARDIOLOGY"));
        assertFalse(useCase.isSpecialist(a.getId(), "Neurology"));
    }

    @Test
    void assignDepartmentPersists() {
        var a = doctor("A", "Cardiology", "Heart");
        useCase.assignDepartment(a.getId(), "Surgery");
        assertEquals("Surgery", doctors.findById(a.getId()).orElseThrow().getDepartment());
        assertEquals(1, useCase.getDepartmentDoctors("surgery").size());
    }

    @Test
    void addMedicalRecordStampsIdAndDate() {
        var r = record("p1", "d1", "Flu");
        assertNotNull(r.getId());
        assertNotNull(r.getRecordDate());
    }

    @Test
    void patientHistoryAndCountsAreScopedToPatient() {
        record("p1", "d1", "Flu");
        record("p1", "d2", "Cold");
        record("p2", "d1", "Fracture");
        assertEquals(2, useCase.getPatientHistory("p1").size());
        assertEquals(2, useCase.countRecordsForPatient("p1"));
        assertEquals(0, useCase.countRecordsForPatient("nobody"));
    }

    @Test
    void recordsByDoctorAreScopedToDoctor() {
        record("p1", "d1", "Flu");
        record("p2", "d1", "Cold");
        record("p3", "d2", "Fracture");
        assertEquals(2, useCase.getRecordsByDoctor("d1").size());
        assertTrue(useCase.getRecordsByDoctor("nobody").isEmpty());
    }

    @Test
    void recentRecordsCoverLastThirtyDays() {
        var fresh = record("p1", "d1", "Flu");
        var old = record("p1", "d1", "Old");
        records.findById(old.getId()).orElseThrow().setRecordDate(LocalDateTime.now().minusDays(31));
        assertEquals(List.of(fresh.getId()), useCase.getRecentRecords().stream().map(MedicalRecord::getId).toList());
    }

    @Test
    void updateDiagnosisPersists() {
        var r = record("p1", "d1", "Flu");
        useCase.updateDiagnosis(r.getId(), "Pneumonia");
        assertEquals("Pneumonia", records.findById(r.getId()).orElseThrow().getDiagnosis());
    }

    @Test
    void primaryDiagnosisIsNoneWithoutRecords() {
        assertEquals("None", useCase.getPrimaryDiagnosis("p1"));
        record("p1", "d1", "Flu");
        assertEquals("Flu", useCase.getPrimaryDiagnosis("p1"));
    }

    @Test
    void primaryDiagnosisIsTheMostFrequentOne() {
        record("p1", "d1", "Flu");
        record("p1", "d1", "Cold");
        record("p1", "d2", "Cold");
        record("p1", "d2", "Cold");
        record("p2", "d1", "Fracture");
        assertEquals("Cold", useCase.getPrimaryDiagnosis("p1"));
    }

    @Test
    void primaryDiagnosisTieGoesToTheFirstRecordedAndIgnoresMissingDiagnoses() {
        record("p1", "d1", null);
        record("p1", "d1", "Flu");
        record("p1", "d1", "Cold");
        assertEquals("Flu", useCase.getPrimaryDiagnosis("p1"));
        record("p3", "d1", null);
        assertEquals("None", useCase.getPrimaryDiagnosis("p3"));
    }

    @Test
    void doctorsWithoutDepartmentOrSpecializationDoNotBreakLookups() {
        var bare = doctor("Bare", null, null);
        var full = doctor("Full", "Cardiology", "Heart");
        assertFalse(useCase.isSpecialist(bare.getId(), "Cardiology"));
        assertFalse(useCase.isSpecialist(full.getId(), null));
        assertEquals(List.of(full.getId()), useCase.findSpecialists("cardiology").stream().map(Doctor::getId).toList());
        assertEquals(List.of(full.getId()), useCase.getDepartmentDoctors("heart").stream().map(Doctor::getId).toList());
    }

    private static class InMemoryDoctors implements DoctorRepository {
        private final Map<String, Doctor> store = new LinkedHashMap<>();

        @Override public Doctor save(Doctor d) { store.put(d.getId(), d); return d; }
        @Override public Optional<Doctor> findById(String id) { return Optional.ofNullable(store.get(id)); }
        @Override public List<Doctor> findBySpecializationIgnoreCase(String s) {
            return store.values().stream().filter(d -> s.equalsIgnoreCase(d.getSpecialization())).toList();
        }
        @Override public List<Doctor> findByDepartmentIgnoreCase(String s) {
            return store.values().stream().filter(d -> s.equalsIgnoreCase(d.getDepartment())).toList();
        }
        @Override public List<Doctor> findByAvailable(boolean available) {
            return store.values().stream().filter(d -> d.isAvailable() == available).toList();
        }
        @Override public void deleteById(String id) { store.remove(id); }
    }

    private static class InMemoryRecords implements MedicalRecordRepository {
        private final Map<String, MedicalRecord> store = new LinkedHashMap<>();

        @Override public MedicalRecord save(MedicalRecord r) { store.put(r.getId(), r); return r; }
        @Override public Optional<MedicalRecord> findById(String id) { return Optional.ofNullable(store.get(id)); }
        @Override public List<MedicalRecord> findByRecordDateAfter(LocalDateTime t) {
            return store.values().stream().filter(r -> r.getRecordDate().isAfter(t)).toList();
        }
        @Override public List<MedicalRecord> findByDoctorId(String id) {
            return store.values().stream().filter(r -> r.getDoctorId().equals(id)).toList();
        }
        @Override public List<MedicalRecord> findAllByPatientId(String id) {
            return store.values().stream().filter(r -> r.getPatientId().equals(id)).toList();
        }
        @Override public void deleteById(String id) { store.remove(id); }
    }
}
