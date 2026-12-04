package com.royaljewels.back_end.dto;
import java.math.BigDecimal;
public record DailySalesResponse(String date, long totalOrders, BigDecimal totalOrderValue, BigDecimal collectedRevenue) {}
