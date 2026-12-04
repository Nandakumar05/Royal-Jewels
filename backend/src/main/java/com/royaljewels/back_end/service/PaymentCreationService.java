package com.royaljewels.back_end.service;

import com.royaljewels.back_end.dto.OrderRequest;
import com.royaljewels.back_end.entity.Payment;
import com.royaljewels.back_end.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.math.*;
import java.util.*;
import tools.jackson.databind.json.JsonMapper;

@Service
public class PaymentCreationService {
    private final PaymentRepository payments;
    private final ProductRepository products;
    private final UserRepository users;
    private final PayPalService paypal;
    private final JsonMapper mapper = JsonMapper.builder().build();
    private static final BigDecimal RATE = new BigDecimal("90.0000");

    public PaymentCreationService(PaymentRepository payments, ProductRepository products,
            UserRepository users, PayPalService paypal) {
        this.payments = payments; this.products = products; this.users = users; this.paypal = paypal;
    }

    @Transactional
    public Map<String,Object> create(String email, OrderRequest request) {
        var user = users.findByEmail(email).orElseThrow(() -> error(HttpStatus.UNAUTHORIZED, "Unknown user"));
        if (!"CUSTOMER".equals(user.getRole())) throw error(HttpStatus.FORBIDDEN, "Customers only");
        if (!"PAYPAL".equals(request.getPaymentMethod())) throw error(HttpStatus.BAD_REQUEST, "Select PAYPAL");
        Map<Long,Long> quantities = new TreeMap<>();
        for (var item : request.getItems()) quantities.merge(item.getProductId(), item.getQuantity().longValue(), Long::sum);
        BigDecimal total = BigDecimal.ZERO;
        List<Map<String,Object>> lines = new ArrayList<>();
        for (var entry : quantities.entrySet()) {
            var product = products.findById(entry.getKey()).orElseThrow(() -> error(HttpStatus.NOT_FOUND, "Product not found"));
            long quantity = entry.getValue();
            if (quantity <= 0 || quantity > product.getStock()) throw error(HttpStatus.CONFLICT, "Insufficient stock");
            if (!Double.isFinite(product.getPrice()) || product.getPrice() <= 0) throw error(HttpStatus.CONFLICT, "Invalid product price");
            BigDecimal price = BigDecimal.valueOf(product.getPrice()).setScale(2, RoundingMode.HALF_UP);
            total = total.add(price.multiply(BigDecimal.valueOf(quantity)));
            lines.add(Map.of("productId", product.getId(), "quantity", quantity, "price", price));
        }
        BigDecimal usd = total.divide(RATE, 2, RoundingMode.HALF_UP);
        if (total.precision() > 15 || usd.signum() <= 0) throw error(HttpStatus.BAD_REQUEST, "Invalid payment total");
        request.setEmail(user.getEmail());
        Payment payment = new Payment();
        payment.userId = user.getId(); payment.amountInr = total; payment.amountUsd = usd;
        payment.exchangeRate = RATE; payment.requestId = UUID.randomUUID().toString();
        payment.checkoutSnapshot = mapper.writeValueAsString(Map.of("checkout", request, "pricedItems", lines));
        if (payment.checkoutSnapshot.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 65000) throw error(HttpStatus.BAD_REQUEST, "Checkout too large");
        Map<?,?> remote = paypal.createOrder(usd, payment.requestId);
        if (remote == null || !(remote.get("id") instanceof String id) || id.isBlank()) throw error(HttpStatus.BAD_GATEWAY, "Invalid PayPal order");
        String approval = null;
        if (remote.get("links") instanceof List<?> links) {
            for (Object item : links) if (item instanceof Map<?,?> link && ("approve".equals(link.get("rel")) || "payer-action".equals(link.get("rel"))) && link.get("href") instanceof String href) { approval = href; break; }
        }
        if (approval == null) throw error(HttpStatus.BAD_GATEWAY, "PayPal approval link missing");
        payment.paypalOrderId = id;
        payments.saveAndFlush(payment);
        return Map.of("paymentId", payment.id, "paypalOrderId", id, "approvalUrl", approval,
            "amountInr", total, "amountUsd", usd, "exchangeRate", RATE, "paymentStatus", payment.paymentStatus, "mode", "SANDBOX");
    }
    private ResponseStatusException error(HttpStatus status, String message) { return new ResponseStatusException(status, message); }
}
