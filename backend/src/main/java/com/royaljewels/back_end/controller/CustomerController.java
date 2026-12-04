
package com.royaljewels.back_end.controller;

import com.royaljewels.back_end.dto.CustomerResponse;
import com.royaljewels.back_end.dto.OrderResponse;
import com.royaljewels.back_end.service.CustomerService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/admin/customers")
@CrossOrigin(origins = "http://localhost:5173")
public class CustomerController {

    private final CustomerService customerService;

    // ==========================================
    // CONSTRUCTOR
    // ==========================================

    public CustomerController(
            CustomerService customerService) {

        this.customerService = customerService;
    }

    // ==========================================
    // GET ALL CUSTOMERS AND SEARCH
    // ==========================================

    @GetMapping
    public ResponseEntity<List<CustomerResponse>>
    getAllCustomers(

            @RequestParam(
                    name = "search",
                    required = false,
                    defaultValue = ""
            ) String search,

            Authentication authentication) {

        String adminEmail =
                getAuthenticatedEmail(authentication);

        List<CustomerResponse> customers =
                customerService.getAllCustomers(
                        adminEmail,
                        search
                );

        return ResponseEntity.ok(customers);
    }

    // ==========================================
    // GET CUSTOMER DETAILS BY ID
    // ==========================================

    @GetMapping("/{id}")
    public ResponseEntity<CustomerResponse>
    getCustomerById(

            @PathVariable("id") Long id,

            Authentication authentication) {

        String adminEmail =
                getAuthenticatedEmail(authentication);

        CustomerResponse customer =
                customerService.getCustomerById(
                        adminEmail,
                        id
                );

        return ResponseEntity.ok(customer);
    }

    // ==========================================
    // GET CUSTOMER ORDER HISTORY
    // ==========================================

    @GetMapping("/{id}/orders")
    public ResponseEntity<List<OrderResponse>>
    getCustomerOrders(

            @PathVariable("id") Long id,

            Authentication authentication) {

        String adminEmail =
                getAuthenticatedEmail(authentication);

        List<OrderResponse> orders =
                customerService.getCustomerOrders(
                        adminEmail,
                        id
                );

        return ResponseEntity.ok(orders);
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

        boolean isAdmin =
                authentication.getAuthorities()
                        .stream()
                        .anyMatch(authority ->
                                "ROLE_ADMIN".equals(
                                        authority.getAuthority()
                                )
                        );

        if (!isAdmin) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Administrator access required"
            );
        }

        return authentication.getName();
    }
}

