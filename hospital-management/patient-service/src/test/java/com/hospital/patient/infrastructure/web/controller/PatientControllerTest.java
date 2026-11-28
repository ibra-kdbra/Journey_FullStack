package com.hospital.patient.infrastructure.web.controller;

import com.hospital.patient.core.domain.exception.DuplicateEmailException;
import com.hospital.patient.core.domain.exception.PatientNotFoundException;
import com.hospital.patient.core.usecase.PatientUseCase;
import org.springframework.dao.DataIntegrityViolationException;
import com.hospital.patient.infrastructure.web.dto.PatientRequestDTO;
import com.hospital.patient.core.domain.entity.Patient;
import com.hospital.patient.infrastructure.web.mapper.PatientWebMapperImpl;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hospital.patient.infrastructure.config.SecurityConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.util.List;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(PatientController.class)
@Import({SecurityConfig.class, PatientWebMapperImpl.class})
class PatientControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private PatientUseCase patientUseCase;


    @Test
    void registerPatient_ShouldReturnCreated() throws Exception {
        PatientRequestDTO request = new PatientRequestDTO();
        request.setFirstName("John");
        request.setLastName("Doe");
        request.setEmail("john.doe@example.com");
        request.setDateOfBirth(LocalDate.of(1990, 1, 1));

        when(patientUseCase.registerPatient(any())).thenAnswer(i -> {
            Patient p = i.getArgument(0, Patient.class);
            p.setId("generated-id");
            return p;
        });

        mockMvc.perform(post("/api/v1/patients")
                .with(httpBasic("test-user", "test-password-only"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value("generated-id"))
                .andExpect(jsonPath("$.firstName").value("John"))
                .andExpect(jsonPath("$.lastName").value("Doe"))
                .andExpect(jsonPath("$.email").value("john.doe@example.com"));
    }

    @Test
    void registerPatient_ShouldPassMappedDomainObjectToUseCase() throws Exception {
        when(patientUseCase.registerPatient(any())).thenAnswer(i -> i.getArgument(0, Patient.class));

        mockMvc.perform(post("/api/v1/patients")
                .with(httpBasic("test-user", "test-password-only"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(validRequestJson()))
                .andExpect(status().isCreated());

        var captor = org.mockito.ArgumentCaptor.forClass(Patient.class);
        org.mockito.Mockito.verify(patientUseCase).registerPatient(captor.capture());
        org.junit.jupiter.api.Assertions.assertEquals("john.doe@example.com", captor.getValue().getEmail());
        org.junit.jupiter.api.Assertions.assertEquals(LocalDate.of(1990, 1, 1), captor.getValue().getDateOfBirth());
    }

    @Test
    void getById_ShouldReturnPatientBody() throws Exception {
        when(patientUseCase.getPatientById("p-1")).thenReturn(patient("p-1", "Jane"));

        mockMvc.perform(get("/api/v1/patients/p-1").with(httpBasic("test-user", "test-password-only")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value("p-1"))
                .andExpect(jsonPath("$.firstName").value("Jane"));
    }

    @Test
    void list_ShouldDefaultToFirstPageOfTwenty() throws Exception {
        when(patientUseCase.getActivePatients(0, 20)).thenReturn(List.of(patient("a", "Ann"), patient("b", "Bob")));

        mockMvc.perform(get("/api/v1/patients").with(httpBasic("test-user", "test-password-only")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].firstName").value("Ann"))
                .andExpect(jsonPath("$[1].firstName").value("Bob"));
    }

    @Test
    void list_ShouldPassPageAndSizeToUseCase() throws Exception {
        when(patientUseCase.getActivePatients(3, 5)).thenReturn(List.of(patient("c", "Cy")));

        mockMvc.perform(get("/api/v1/patients?page=3&size=5").with(httpBasic("test-user", "test-password-only")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value("c"));
    }

    @Test
    void list_ShouldRejectInvalidPaging() throws Exception {
        for (String query : new String[] {"page=-1", "size=0", "size=101", "page=abc"}) {
            mockMvc.perform(get("/api/v1/patients?" + query).with(httpBasic("test-user", "test-password-only")))
                    .andExpect(status().isBadRequest());
        }
        verifyNoInteractions(patientUseCase);
    }

    private static Patient patient(String id, String firstName) {
        return Patient.builder().id(id).firstName(firstName).lastName("Roe")
                .email(id + "@example.com").dateOfBirth(LocalDate.of(1990, 1, 1)).build();
    }

    @Test
    void anonymousCannotListPatients() throws Exception {
        mockMvc.perform(get("/api/v1/patients")).andExpect(status().isUnauthorized());
        verifyNoInteractions(patientUseCase);
    }

    @Test
    void anonymousCannotReadPatientById() throws Exception {
        mockMvc.perform(get("/api/v1/patients/abc")).andExpect(status().isUnauthorized());
        verifyNoInteractions(patientUseCase);
    }

    @Test
    void anonymousCannotRegisterPatient() throws Exception {
        mockMvc.perform(post("/api/v1/patients")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(patientUseCase);
    }

    @Test
    void wrongPasswordIsRejected() throws Exception {
        mockMvc.perform(get("/api/v1/patients").with(httpBasic("test-user", "nope")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void authenticatedUserCanListPatients() throws Exception {
        when(patientUseCase.getActivePatients(0, 20)).thenReturn(List.of());
        mockMvc.perform(get("/api/v1/patients").with(httpBasic("test-user", "test-password-only")))
                .andExpect(status().isOk());
    }

    @Test
    void anonymousCannotReachActuatorEnvOrHeapdump() throws Exception {
        mockMvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/actuator/heapdump")).andExpect(status().isUnauthorized());
    }

    @Test
    void unknownPatientReturnsNotFound() throws Exception {
        when(patientUseCase.getPatientById("missing")).thenThrow(new PatientNotFoundException("missing"));

        mockMvc.perform(get("/api/v1/patients/missing").with(httpBasic("test-user", "test-password-only")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404));
    }

    @Test
    void duplicateEmailReturnsConflict() throws Exception {
        when(patientUseCase.registerPatient(any())).thenThrow(new DuplicateEmailException("john.doe@example.com"));

        mockMvc.perform(post("/api/v1/patients")
                .with(httpBasic("test-user", "test-password-only"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(validRequestJson()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    @Test
    void uniqueConstraintViolationReturnsConflict() throws Exception {
        when(patientUseCase.registerPatient(any())).thenThrow(new DataIntegrityViolationException("uk_patients_email"));

        mockMvc.perform(post("/api/v1/patients")
                .with(httpBasic("test-user", "test-password-only"))
                .contentType(MediaType.APPLICATION_JSON)
                .content(validRequestJson()))
                .andExpect(status().isConflict());
    }

    @Test
    void invalidBodyReturnsBadRequest() throws Exception {
        mockMvc.perform(post("/api/v1/patients")
                .with(httpBasic("test-user", "test-password-only"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(patientUseCase);
    }

    @Test
    void invalidEmailAndMissingFieldsAreRejected() throws Exception {
        mockMvc.perform(post("/api/v1/patients")
                .with(httpBasic("test-user", "test-password-only"))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"firstName\":\"John\",\"lastName\":\"\",\"email\":\"not-an-email\"}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(patientUseCase);
    }

    private String validRequestJson() throws Exception {
        PatientRequestDTO request = new PatientRequestDTO();
        request.setFirstName("John");
        request.setLastName("Doe");
        request.setEmail("john.doe@example.com");
        request.setDateOfBirth(LocalDate.of(1990, 1, 1));
        return objectMapper.writeValueAsString(request);
    }
}
