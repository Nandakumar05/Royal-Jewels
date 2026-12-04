package com.royaljewels.back_end.dto;
import java.math.BigDecimal;
public record TopProductResponse(Long productId, String productName, String category, long quantitySold, BigDecimal totalOrderValue, BigDecimal collectedRevenue) {}
