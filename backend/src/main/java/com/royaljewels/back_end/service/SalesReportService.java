package com.royaljewels.back_end.service;

import com.royaljewels.back_end.dto.*;
import com.royaljewels.back_end.entity.Order;
import com.royaljewels.back_end.entity.OrderItem;
import com.royaljewels.back_end.repository.OrderRepository;
import com.royaljewels.back_end.repository.ProductRepository;
import com.royaljewels.back_end.repository.UserRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class SalesReportService {
    private final OrderRepository orders;
    private final ProductRepository products;
    private final UserRepository users;
    private static final Set<String> ACTIVE = Set.of("PLACED", "CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY");

    public SalesReportService(OrderRepository orders, ProductRepository products, UserRepository users) {
        this.orders = orders;
        this.products = products;
        this.users = users;
    }

    private static class Totals {
        long count;
        BigDecimal value = BigDecimal.ZERO;
        BigDecimal paid = BigDecimal.ZERO;
        void add(long quantity, BigDecimal amount, boolean isPaid) {
            count += quantity;
            value = value.add(amount);
            if (isPaid) paid = paid.add(amount);
        }
    }
    private static class ProductTotals extends Totals {
        final String name;
        final String category;
        ProductTotals(String name, String category) { this.name = name; this.category = category; }
    }
    private static BigDecimal money(BigDecimal value) {
        return value == null ? BigDecimal.ZERO : value;
    }
    private static List<DailySalesResponse> periods(Map<String, Totals> map) {
        return map.entrySet().stream().map(e -> new DailySalesResponse(e.getKey(), e.getValue().count, e.getValue().value, e.getValue().paid)).toList();
    }

    public SalesReportResponse getReport(String email, LocalDate start, LocalDate end) {
        if (email == null || email.isBlank()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        var admin = users.findByEmail(email.trim().toLowerCase(Locale.ROOT))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!"ADMIN".equals(admin.getRole())) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        if (start != null && end != null && start.isAfter(end))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "startDate must not be after endDate");

        List<Order> selected = orders.findAllByOrderByOrderDateDesc().stream().filter(o -> {
            if (o.getOrderDate() == null) return false;
            LocalDate date = o.getOrderDate().toLocalDate();
            return (start == null || !date.isBefore(start)) && (end == null || !date.isAfter(end));
        }).toList();
        Map<String, Long> statuses = new LinkedHashMap<>();
        for (String status : List.of("PLACED", "CONFIRMED", "PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED")) statuses.put(status, 0L);
        Map<String, Totals> categories = new LinkedHashMap<>();
        for (String category : List.of("Gold", "Silver", "Diamond")) categories.put(category, new Totals());
        Map<String, Totals> daily = new TreeMap<>(), monthly = new TreeMap<>();
        Map<Long, ProductTotals> top = new HashMap<>();
        Totals overall = new Totals();
        BigDecimal pending = BigDecimal.ZERO;
        long active = 0;
        for (Order order : selected) {
            String status = Objects.toString(order.getOrderStatus(), "UNKNOWN");
            statuses.merge(status, 1L, Long::sum);
            if (ACTIVE.contains(status)) active++;
            if ("CANCELLED".equals(status)) continue;
            boolean paid = "PAID".equals(order.getPaymentStatus());
            BigDecimal amount = money(order.getTotalAmount());
            overall.add(1, amount, paid);
            if ("PENDING".equals(order.getPaymentStatus())) pending = pending.add(amount);
            LocalDate date = order.getOrderDate().toLocalDate();
            daily.computeIfAbsent(date.toString(), k -> new Totals()).add(1, amount, paid);
            monthly.computeIfAbsent(YearMonth.from(date).toString(), k -> new Totals()).add(1, amount, paid);
            for (OrderItem item : order.getItems()) {
                String category = Objects.toString(item.getCategory(), "Other");
                category = switch (category.toLowerCase(Locale.ROOT)) {
                    case "gold" -> "Gold"; case "silver" -> "Silver"; case "diamond" -> "Diamond"; default -> category;
                };
                BigDecimal subtotal = money(item.getSubtotal());
                categories.computeIfAbsent(category, k -> new Totals()).add(item.getQuantity(), subtotal, paid);
                if (item.getProductId() != null) {
                    String cat = category;
                    top.computeIfAbsent(item.getProductId(), k -> new ProductTotals(item.getProductName(), cat)).add(item.getQuantity(), subtotal, paid);
                }
            }
        }
        List<CategorySalesResponse> categoryRows = categories.entrySet().stream().map(e -> new CategorySalesResponse(e.getKey(), e.getValue().count, e.getValue().value, e.getValue().paid)).toList();
        List<TopProductResponse> topRows = top.entrySet().stream().map(e -> new TopProductResponse(e.getKey(), e.getValue().name, e.getValue().category, e.getValue().count, e.getValue().value, e.getValue().paid))
            .sorted(Comparator.comparingLong(TopProductResponse::quantitySold).reversed().thenComparing(TopProductResponse::totalOrderValue, Comparator.reverseOrder()).thenComparing(TopProductResponse::productId)).limit(10).toList();
        BigDecimal average = overall.count == 0 ? BigDecimal.ZERO : overall.value.divide(BigDecimal.valueOf(overall.count), 2, RoundingMode.HALF_UP);
        return new SalesReportResponse(start, end, selected.size(), users.countByRole("CUSTOMER"), products.count(), active,
            statuses.get("DELIVERED"), statuses.get("CANCELLED"), overall.value, overall.paid, pending, average,
            statuses, categoryRows, periods(daily), periods(monthly), topRows,
            selected.stream().limit(10).map(OrderResponse::new).toList());
    }
}
