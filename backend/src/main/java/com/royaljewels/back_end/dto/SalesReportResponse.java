package com.royaljewels.back_end.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public record SalesReportResponse(
    LocalDate startDate, LocalDate endDate,
    long totalOrders, long totalCustomers, long totalProducts,
    long pendingOrders, long deliveredOrders, long cancelledOrders,
    BigDecimal totalOrderValue, BigDecimal collectedRevenue,
    BigDecimal pendingPayments, BigDecimal averageOrderValue,
    Map<String, Long> orderStatusCounts,
    List<CategorySalesResponse> categories,
    List<DailySalesResponse> dailySales,
    List<DailySalesResponse> monthlySales,
    List<TopProductResponse> topProducts,
    List<OrderResponse> recentOrders
) {}
