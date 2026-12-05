package com.royaljewels.back_end.controller;

import com.royaljewels.back_end.dto.OrderRequest;
import com.royaljewels.back_end.service.PaymentCreationService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/payments")
public class CustomerPaymentController {

    private final PaymentCreationService service;

    private final com.royaljewels.back_end.repository.PaymentRepository payments;

    private final com.royaljewels.back_end.service.PaymentCaptureService captureService;

    public CustomerPaymentController(
            PaymentCreationService service,
            com.royaljewels.back_end.service.PaymentCaptureService captureService,
            com.royaljewels.back_end.repository.PaymentRepository payments) {

        this.payments = payments;
        this.service = service;
        this.captureService = captureService;
    }

    // ==========================================
    // CREATE PAYMENT
    // ==========================================

    @PostMapping("/create")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(
            Authentication auth,
            @Valid @RequestBody OrderRequest request) {

        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED);
        }

        if (auth.getAuthorities().stream()
                .noneMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN);
        }

        return service.create(auth.getName(), request);
    }

    // ==========================================
    // RECOVER PAYMENT
    // ==========================================

    @PostMapping("/recover")
    public Map<String, Object> recover(
            Authentication auth,
            @RequestParam("token") String token) {

        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED);
        }

        if (auth.getAuthorities().stream()
                .noneMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN);
        }

        var payment = payments.findByPaypalOrderId(token)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND));

        return captureService.capture(
                auth.getName(),
                payment.id);
    }

    // ==========================================
    // CAPTURE PAYMENT
    // ==========================================

    @PostMapping("/{id}/capture")
    public Map<String, Object> capture(
            Authentication auth,
            @PathVariable("id") Long id) {

        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED);
        }

        if (auth.getAuthorities().stream()
                .noneMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN);
        }

        return captureService.capture(auth.getName(), id);
    }
}