
package com.royaljewels.back_end.repository;

import com.royaljewels.back_end.entity.Payment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import jakarta.persistence.LockModeType;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentRepository
        extends JpaRepository<Payment, Long> {

    Optional<Payment> findByPaypalOrderId(
            String paypalOrderId);

    Optional<Payment> findByPaypalCaptureId(
            String paypalCaptureId);

    Optional<Payment> findByOrderId(Long orderId);

    Optional<Payment> findByRequestId(String requestId);

    List<Payment> findByUserIdOrderByCreatedAtDesc(
            Long userId);

    List<Payment> findByPaymentStatus(
            String paymentStatus);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.id = :id")
    Optional<Payment> findByIdForUpdate(
            @Param("id") Long id);
}

