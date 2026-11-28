package com.hospital.billing.core.domain.repository;

import com.hospital.billing.core.domain.entity.Invoice;
import com.hospital.billing.core.domain.entity.InvoiceStatus;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface InvoiceRepository {
    Invoice save(Invoice invoice);
    Optional<Invoice> findById(String id);
    List<Invoice> findByPatientId(String patientId);
    List<Invoice> findByAppointmentId(String appointmentId);
    List<Invoice> findByStatus(InvoiceStatus status);
    List<Invoice> findByPatientIdAndStatus(String patientId, InvoiceStatus status);
    /** Invoices in the given status whose paidAt lies in [from, to). */
    List<Invoice> findByStatusAndPaidAtBetween(InvoiceStatus status, LocalDateTime from, LocalDateTime to);
    void deleteById(String id);
}
