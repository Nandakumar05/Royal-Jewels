
package com.royaljewels.back_end.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "payments")
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(name = "order_id", unique = true)
    public Long orderId;

    @Column(name = "user_id", nullable = false)
    public Long userId;

    @Column(name = "paypal_order_id", unique = true)
    public String paypalOrderId;

    @Column(name = "paypal_capture_id", unique = true)
    public String paypalCaptureId;

    @Column(nullable = false, precision = 15, scale = 2)
    public BigDecimal amountInr;

    @Column(nullable = false, precision = 15, scale = 2)
    public BigDecimal amountUsd;

    @Column(nullable = false, precision = 12, scale = 4)
    public BigDecimal exchangeRate;

    @Column(nullable = false)
    public String currency = "USD";

    @Column(nullable = false)
    public String paymentStatus = "CREATED";

    @Column(nullable = false)
    public String paymentProvider = "PAYPAL";

    @Column(nullable = false)
    public String paymentMode = "SANDBOX";

    @Column(nullable = false, unique = true)
    public String requestId;

    @Column(columnDefinition = "TEXT")
    public String checkoutSnapshot;

    @Column(nullable = false, updatable = false)
    public LocalDateTime createdAt;

    public LocalDateTime paidAt;

    @PrePersist
    public void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}

