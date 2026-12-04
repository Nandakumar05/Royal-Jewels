
package com.royaljewels.back_end.controller;

import com.royaljewels.back_end.dto.OrderRequest;
import com.royaljewels.back_end.dto.OrderResponse;
import com.royaljewels.back_end.dto.UpdateOrderStatusRequest;

import com.royaljewels.back_end.service.OrderService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import org.springframework.security.core.Authentication;

import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "http://localhost:5173")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    // ==========================================
    // CUSTOMER - PLACE ORDER
    // ==========================================

    @PostMapping("/orders")
    public ResponseEntity<OrderResponse> placeOrder(

            @Valid @RequestBody OrderRequest request,

            Authentication authentication) {

        String email =
            getAuthenticatedEmail(authentication);

        OrderResponse response =
            orderService.placeOrder(email, request);

        return ResponseEntity
            .status(HttpStatus.CREATED)
            .body(response);
    }

    // ==========================================
    // CUSTOMER - GET MY ORDER HISTORY
    // ==========================================

    @GetMapping("/orders/my-orders")
    public ResponseEntity<List<OrderResponse>> getMyOrders(

            Authentication authentication) {

        String email =
            getAuthenticatedEmail(authentication);

        List<OrderResponse> orders =
            orderService.getMyOrders(email);

        return ResponseEntity.ok(orders);
    }

    // ==========================================
    // CUSTOMER - GET SINGLE ORDER DETAILS
    // ==========================================

    @GetMapping("/orders/{id}")
    public ResponseEntity<OrderResponse> getMyOrder(

            @PathVariable("id") Long id,

            Authentication authentication) {

        String email =
            getAuthenticatedEmail(authentication);

        OrderResponse response =
            orderService.getMyOrder(email, id);

        return ResponseEntity.ok(response);
    }

    // ==========================================
    // ADMIN - GET ALL CUSTOMER ORDERS
    // ==========================================

    @GetMapping("/admin/orders")
    public ResponseEntity<List<OrderResponse>> getAllOrders(

            Authentication authentication) {

        String email =
            getAuthenticatedEmail(authentication);

        List<OrderResponse> orders =
            orderService.getAllOrders(email);

        return ResponseEntity.ok(orders);
    }

    // ==========================================
    // ADMIN - UPDATE ORDER STATUS
    // ==========================================

    @PutMapping("/admin/orders/{id}/status")
    public ResponseEntity<OrderResponse> updateOrderStatus(

            @PathVariable("id") Long id,

            @Valid @RequestBody
            UpdateOrderStatusRequest request,

            Authentication authentication) {

        String email =
            getAuthenticatedEmail(authentication);

        OrderResponse response =
            orderService.updateOrderStatus(
                email,
                id,
                request
            );

        return ResponseEntity.ok(response);
    }

    // ==========================================
    // AUTHENTICATION VALIDATION
    // ==========================================

    private String getAuthenticatedEmail(
            Authentication authentication) {

        if (authentication == null ||
                !authentication.isAuthenticated()) {

            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Authentication required"
            );
        }

        return authentication.getName();
    }
}
