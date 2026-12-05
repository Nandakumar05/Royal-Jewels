package com.royaljewels.back_end.controller;

import com.royaljewels.back_end.service.PayPalService;

import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Map;

@RestController
@RequestMapping("/api/admin/payments")
public class PaymentController {

    private final PayPalService service;

    public PaymentController(PayPalService service) {
        this.service = service;
    }

    // ==========================================
    // ADMIN - CHECK PAYPAL CONNECTION
    // ==========================================

    @GetMapping("/connection")
    public Map<String, Object> connection(
            Authentication auth) {

        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED);
        }

        if (auth.getAuthorities().stream()
                .noneMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN);
        }

        return service.checkConnection();
    }
}