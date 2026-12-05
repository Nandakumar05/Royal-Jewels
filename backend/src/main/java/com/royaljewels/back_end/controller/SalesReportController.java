package com.royaljewels.back_end.controller;

import com.royaljewels.back_end.dto.*;
import com.royaljewels.back_end.service.SalesReportService;

import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/admin/reports")
public class SalesReportController {

    private final SalesReportService service;

    public SalesReportController(SalesReportService service) {
        this.service = service;
    }

    // ==========================================
    // SALES REPORT SUMMARY
    // ==========================================

    @GetMapping("/summary")
    public SalesReportResponse summary(
            Authentication auth,
            @RequestParam(name = "startDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate start,

            @RequestParam(name = "endDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate end) {

        return service.getReport(adminEmail(auth), start, end);
    }

    // ==========================================
    // CATEGORY SALES
    // ==========================================

    @GetMapping("/categories")
    public List<CategorySalesResponse> categories(
            Authentication auth,
            @RequestParam(name = "startDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate start,

            @RequestParam(name = "endDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate end) {

        return summary(auth, start, end).categories();
    }

    // ==========================================
    // DAILY SALES
    // ==========================================

    @GetMapping("/daily-sales")
    public List<DailySalesResponse> dailySales(
            Authentication auth,
            @RequestParam(name = "startDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate start,

            @RequestParam(name = "endDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate end) {

        return summary(auth, start, end).dailySales();
    }

    // ==========================================
    // MONTHLY SALES
    // ==========================================

    @GetMapping("/monthly-sales")
    public List<DailySalesResponse> monthlySales(
            Authentication auth,
            @RequestParam(name = "startDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate start,

            @RequestParam(name = "endDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate end) {

        return summary(auth, start, end).monthlySales();
    }

    // ==========================================
    // TOP SELLING PRODUCTS
    // ==========================================

    @GetMapping("/top-products")
    public List<TopProductResponse> topProducts(
            Authentication auth,
            @RequestParam(name = "startDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate start,

            @RequestParam(name = "endDate", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate end) {

        return summary(auth, start, end).topProducts();
    }

    // ==========================================
    // ADMIN AUTHENTICATION
    // ==========================================

    private String adminEmail(Authentication auth) {

        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED);
        }

        if (auth.getAuthorities().stream()
                .noneMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()))) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN);
        }

        return auth.getName();
    }
}