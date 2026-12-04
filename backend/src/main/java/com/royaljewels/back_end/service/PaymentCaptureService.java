package com.royaljewels.back_end.service;

import com.royaljewels.back_end.entity.*;
import com.royaljewels.back_end.repository.*;
import com.royaljewels.back_end.dto.OrderRequest;
import jakarta.persistence.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class PaymentCaptureService {
    private final PaymentRepository payments;
    private final UserRepository users;
    private final OrderRepository orders;
    private final EntityManager em;
    private final PayPalService paypal;
    private final JsonMapper mapper = JsonMapper.builder().build();
    public PaymentCaptureService(PaymentRepository payments, UserRepository users,
            OrderRepository orders, EntityManager em, PayPalService paypal) {
        this.payments=payments; this.users=users; this.orders=orders; this.em=em; this.paypal=paypal;
    }
    @Transactional
    public Map<String,Object> capture(String email, Long id) {
        User user=users.findByEmail(email).orElseThrow(() -> fail(HttpStatus.UNAUTHORIZED,"Unknown user"));
        if (!"CUSTOMER".equals(user.getRole())) throw fail(HttpStatus.FORBIDDEN,"Customers only");
        Payment p=payments.findByIdForUpdate(id).orElseThrow(() -> fail(HttpStatus.NOT_FOUND,"Payment not found"));
        if (!Objects.equals(p.userId,user.getId())) throw fail(HttpStatus.NOT_FOUND,"Payment not found");
        if ("PAID".equals(p.paymentStatus) && p.orderId!=null && p.paypalCaptureId!=null) return result(p);
        if (!"CREATED".equals(p.paymentStatus) || !"SANDBOX".equals(p.paymentMode) || !"PAYPAL".equals(p.paymentProvider)) throw conflict("Payment cannot be captured");
        var snapshot=mapper.readTree(p.checkoutSnapshot);
        OrderRequest request=mapper.treeToValue(snapshot.get("checkout"),OrderRequest.class);
        var lines=snapshot.get("pricedItems");
        if (lines==null || !lines.isArray() || lines.isEmpty()) throw conflict("Invalid checkout snapshot");
        Map<Long,Integer> quantities=new TreeMap<>();
        Map<Long,BigDecimal> prices=new HashMap<>();
        BigDecimal total=BigDecimal.ZERO;
        for (var line:lines) {
            long productId=line.get("productId").asLong();
            int qty=line.get("quantity").asInt();
            BigDecimal price=line.get("price").decimalValue();
            if (productId<=0 || qty<=0 || price.signum()<=0 || quantities.putIfAbsent(productId,qty)!=null) throw conflict("Invalid checkout item");
            prices.put(productId,price); total=total.add(price.multiply(BigDecimal.valueOf(qty)));
        }
        if (total.compareTo(p.amountInr)!=0) throw conflict("Checkout total mismatch");
        Map<?,?> remote=paypal.getOrder(p.paypalOrderId);
        Map<?,?> unit=verifyOrder(remote,p);
        boolean alreadyCaptured="COMPLETED".equals(remote.get("status"));
        if (!alreadyCaptured && !"APPROVED".equals(remote.get("status"))) throw conflict("PayPal approval required");
        Order order=new Order();
        order.setUser(user); order.setCustomerName(request.getCustomerName().trim()); order.setEmail(user.getEmail());
        order.setPhone(request.getPhone()); order.setAddress(request.getAddress().trim()); order.setCity(request.getCity().trim());
        order.setState(request.getState().trim()); order.setPincode(request.getPincode()); order.setCountry("India");
        order.setPaymentMethod("PAYPAL"); order.setPaymentStatus("PAID"); order.setOrderStatus("PLACED"); order.setTotalAmount(total);
        for (var entry:quantities.entrySet()) {
            Product product=em.find(Product.class,entry.getKey(),LockModeType.PESSIMISTIC_WRITE);
            int qty=entry.getValue();
            if (product==null || product.getStock()<qty) throw conflict(alreadyCaptured?"Captured payment needs manual reconciliation: stock unavailable":"Insufficient stock; payment not captured");
            OrderItem item=new OrderItem(); item.setProductId(product.getId()); item.setProductName(product.getName());
            item.setCategory(product.getCategory()); item.setImageUrl(product.getImageUrl()); item.setQuantity(qty);
            item.setPrice(prices.get(product.getId())); item.setSubtotal(item.getPrice().multiply(BigDecimal.valueOf(qty)));
            order.addItem(item); product.setStock(product.getStock()-qty);
        }
        // Flush local constraints before making the external capture call; rollback on failure.
        orders.saveAndFlush(order);
        if (!alreadyCaptured) {
            String captureKey=UUID.nameUUIDFromBytes(("capture:"+p.requestId).getBytes(java.nio.charset.StandardCharsets.UTF_8)).toString();
            remote=paypal.captureOrder(p.paypalOrderId,captureKey);
            unit=verifyOrder(remote,p);
        }
        if (!"COMPLETED".equals(remote.get("status"))) throw conflict("Capture not completed; retry same payment ID");
        Map<?,?> capture=single(map(unit.get("payments")).get("captures"));
        if (!"COMPLETED".equals(capture.get("status"))) throw conflict("Capture not completed");
        verifyAmount(map(capture.get("amount")),p);
        if (!(capture.get("id") instanceof String captureId) || captureId.isBlank()) throw conflict("Capture ID missing");
        p.paypalCaptureId=captureId; p.orderId=order.getId(); p.paymentStatus="PAID"; p.paidAt=LocalDateTime.now();
        payments.saveAndFlush(p);
        return result(p);
    }
    private Map<?,?> verifyOrder(Map<?,?> remote,Payment p) {
        if (remote==null || !Objects.equals(p.paypalOrderId,remote.get("id"))) throw conflict("PayPal order mismatch");
        Map<?,?> unit=single(remote.get("purchase_units"));
        if (!Objects.equals(p.requestId,unit.get("reference_id"))) throw conflict("PayPal reference mismatch");
        verifyAmount(map(unit.get("amount")),p); return unit;
    }
    private void verifyAmount(Map<?,?> amount,Payment p) {
        if (!"USD".equals(amount.get("currency_code")) || !(amount.get("value") instanceof String value) || new BigDecimal(value).compareTo(p.amountUsd)!=0) throw conflict("PayPal amount mismatch");
    }
    private Map<?,?> map(Object value) { if (value instanceof Map<?,?> m) return m; throw conflict("Invalid PayPal response"); }
    private Map<?,?> single(Object value) { if (value instanceof List<?> list && list.size()==1) return map(list.get(0)); throw conflict("Unexpected PayPal response"); }
    private Map<String,Object> result(Payment p) { return Map.of("paymentId",p.id,"orderId",p.orderId,"paypalCaptureId",p.paypalCaptureId,"paymentStatus",p.paymentStatus,"amountInr",p.amountInr,"amountUsd",p.amountUsd,"mode",p.paymentMode); }
    private ResponseStatusException conflict(String message) { return fail(HttpStatus.CONFLICT,message); }
    private ResponseStatusException fail(HttpStatus status,String message) { return new ResponseStatusException(status,message); }
}
