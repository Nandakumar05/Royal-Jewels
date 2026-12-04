package com.royaljewels.back_end.dto;
import java.math.BigDecimal;
public record CategorySalesResponse(String category, long quantitySold, BigDecimal totalOrderValue, BigDecimal collectedRevenue) {}
