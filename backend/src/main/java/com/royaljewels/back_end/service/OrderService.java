
package com.royaljewels.back_end.service;

import com.royaljewels.back_end.dto.OrderRequest;
import com.royaljewels.back_end.dto.OrderItemRequest;
import com.royaljewels.back_end.dto.OrderResponse;
import com.royaljewels.back_end.dto.UpdateOrderStatusRequest;

import com.royaljewels.back_end.entity.Order;
import com.royaljewels.back_end.entity.OrderItem;
import com.royaljewels.back_end.entity.Product;
import com.royaljewels.back_end.entity.User;

import com.royaljewels.back_end.repository.OrderRepository;
import com.royaljewels.back_end.repository.ProductRepository;
import com.royaljewels.back_end.repository.UserRepository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final EntityManager entityManager;

    public OrderService(
            OrderRepository orderRepository,
            ProductRepository productRepository,
            UserRepository userRepository,
            EntityManager entityManager) {

        this.orderRepository = orderRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.entityManager = entityManager;
    }

    // ==========================================
    // ALLOWED ORDER STATUS TRANSITIONS
    // ==========================================

    private static final Map<String, Set<String>>
            ALLOWED_TRANSITIONS = Map.of(

        "PLACED",
        Set.of("CONFIRMED", "CANCELLED"),

        "CONFIRMED",
        Set.of("PROCESSING", "CANCELLED"),

        "PROCESSING",
        Set.of("SHIPPED", "CANCELLED"),

        "SHIPPED",
        Set.of("OUT_FOR_DELIVERY"),

        "OUT_FOR_DELIVERY",
        Set.of("DELIVERED"),

        "DELIVERED",
        Set.of(),

        "CANCELLED",
        Set.of()
    );

    // ==========================================
    // PLACE CUSTOMER ORDER
    // ==========================================

    @Transactional
    public OrderResponse placeOrder(
            String email,
            OrderRequest request) {

        User user = getAuthenticatedUser(email);

        if (!"CUSTOMER".equals(user.getRole())) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Only customers can place orders"
            );
        }

        if (request == null ||
                request.getItems() == null ||
                request.getItems().isEmpty()) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Order items are required"
            );
        }

        if (!"COD".equals(request.getPaymentMethod())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Only Cash on Delivery is currently supported"
            );
        }

        Order order = new Order();

        order.setUser(user);

        order.setCustomerName(
            request.getCustomerName().trim()
        );

        order.setEmail(user.getEmail());
        order.setPhone(request.getPhone());

        order.setAddress(
            request.getAddress().trim()
        );

        order.setCity(
            request.getCity().trim()
        );

        order.setState(
            request.getState().trim()
        );

        order.setPincode(request.getPincode());
        order.setCountry("India");

        order.setPaymentMethod("COD");
        order.setPaymentStatus("PENDING");
        order.setOrderStatus("PLACED");

        // Combine duplicate product quantities

        Map<Long, Long> quantities = new TreeMap<>();

        for (OrderItemRequest item : request.getItems()) {

            if (item == null ||
                    item.getProductId() == null ||
                    item.getProductId() <= 0 ||
                    item.getQuantity() == null ||
                    item.getQuantity() <= 0) {

                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid product or quantity"
                );
            }

            quantities.merge(
                item.getProductId(),
                item.getQuantity().longValue(),
                Long::sum
            );
        }

        BigDecimal totalAmount = BigDecimal.ZERO;

        // Process products in consistent ID order

        for (Map.Entry<Long, Long> entry :
                quantities.entrySet()) {

            Long productId = entry.getKey();
            long requestedQuantity = entry.getValue();

            Product product = entityManager.find(
                Product.class,
                productId,
                LockModeType.PESSIMISTIC_WRITE
            );

            if (product == null) {
                throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Product not found: " + productId
                );
            }

            if (requestedQuantity > product.getStock()) {

                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Insufficient stock for " +
                    product.getName()
                );
            }

            if (!Double.isFinite(product.getPrice()) ||
                    product.getPrice() <= 0) {

                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Invalid price for " +
                    product.getName()
                );
            }

            int quantity = (int) requestedQuantity;

            BigDecimal price = BigDecimal
                .valueOf(product.getPrice())
                .setScale(2, RoundingMode.HALF_UP);

            BigDecimal subtotal = price.multiply(
                BigDecimal.valueOf(quantity)
            );

            OrderItem orderItem = new OrderItem();

            orderItem.setProductId(product.getId());

            orderItem.setProductName(
                product.getName()
            );

            orderItem.setCategory(
                product.getCategory()
            );

            orderItem.setImageUrl(
                product.getImageUrl()
            );

            orderItem.setPrice(price);
            orderItem.setQuantity(quantity);
            orderItem.setSubtotal(subtotal);

            order.addItem(orderItem);

            totalAmount = totalAmount.add(subtotal);

            // Reduce product stock

            product.setStock(
                product.getStock() - quantity
            );

            productRepository.save(product);
        }

        totalAmount = totalAmount.setScale(
            2,
            RoundingMode.HALF_UP
        );

        if (totalAmount.precision() > 15) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Order amount exceeds allowed limit"
            );
        }

        order.setTotalAmount(totalAmount);

        Order savedOrder =
            orderRepository.saveAndFlush(order);

        return new OrderResponse(savedOrder);
    }

    // ==========================================
    // GET CUSTOMER ORDER HISTORY
    // ==========================================

    @Transactional(readOnly = true)
    public List<OrderResponse> getMyOrders(
            String email) {

        User user = getAuthenticatedUser(email);

        return orderRepository
            .findByUserIdOrderByOrderDateDesc(
                user.getId()
            )
            .stream()
            .map(OrderResponse::new)
            .toList();
    }

    // ==========================================
    // GET SINGLE CUSTOMER ORDER
    // ==========================================

    @Transactional(readOnly = true)
    public OrderResponse getMyOrder(
            String email,
            Long orderId) {

        User user = getAuthenticatedUser(email);

        Order order = orderRepository
            .findByIdAndUserId(
                orderId,
                user.getId()
            )
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Order not found"
                )
            );

        return new OrderResponse(order);
    }

    // ==========================================
    // ADMIN - GET ALL CUSTOMER ORDERS
    // ==========================================

    @Transactional(readOnly = true)
    public List<OrderResponse> getAllOrders(
            String email) {

        requireAdmin(email);

        return orderRepository
            .findAllByOrderByOrderDateDesc()
            .stream()
            .map(OrderResponse::new)
            .toList();
    }

    // ==========================================
    // ADMIN - UPDATE ORDER STATUS
    // ==========================================

    @Transactional
    public OrderResponse updateOrderStatus(
            String email,
            Long orderId,
            UpdateOrderStatusRequest request) {

        // Verify administrator permissions

        requireAdmin(email);

        if (request == null ||
                request.getOrderStatus() == null ||
                request.getOrderStatus().isBlank()) {

            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Order status is required"
            );
        }

        // Lock order to prevent concurrent updates

        Order order = orderRepository
            .findByIdForUpdate(orderId)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Order not found: " + orderId
                )
            );

        String currentStatus =
            order.getOrderStatus();

        String newStatus =
            request.getOrderStatus();

        // Repeated request must not restore stock twice

        if (newStatus.equals(currentStatus)) {
            return new OrderResponse(order);
        }

        // Validate allowed status transition

        Set<String> allowedStatuses =
            ALLOWED_TRANSITIONS.getOrDefault(
                currentStatus,
                Set.of()
            );

        if (!allowedStatuses.contains(newStatus)) {

            throw new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Cannot change order status from " +
                currentStatus + " to " + newStatus
            );
        }

        // Handle order cancellation

        if ("CANCELLED".equals(newStatus)) {

            // Paid orders require a refund workflow

            if (!"COD".equals(order.getPaymentMethod()) ||
                !"PENDING".equals(order.getPaymentStatus())) {

                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Only unpaid COD orders can currently be cancelled"
                );
            }

            restoreOrderStock(order);
        }

        // Update order status

        order.setOrderStatus(newStatus);

        Order updatedOrder =
            orderRepository.saveAndFlush(order);

        return new OrderResponse(updatedOrder);
    }

    // ==========================================
    // RESTORE STOCK AFTER CANCELLATION
    // ==========================================

    private void restoreOrderStock(Order order) {

        Map<Long, Long> quantities = new TreeMap<>();

        for (OrderItem item : order.getItems()) {

            if (item.getProductId() == null ||
                    item.getQuantity() <= 0) {

                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Invalid order item"
                );
            }

            quantities.merge(
                item.getProductId(),
                (long) item.getQuantity(),
                Long::sum
            );
        }

        for (Map.Entry<Long, Long> entry :
                quantities.entrySet()) {

            Product product = entityManager.find(
                Product.class,
                entry.getKey(),
                LockModeType.PESSIMISTIC_WRITE
            );

            if (product == null) {

                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Cannot restore stock because product " +
                    entry.getKey() + " no longer exists"
                );
            }

            long restoredStock =
                (long) product.getStock() +
                entry.getValue();

            if (restoredStock > Integer.MAX_VALUE ||
                    restoredStock < 0) {

                throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Invalid stock quantity"
                );
            }

            product.setStock((int) restoredStock);

            productRepository.save(product);
        }
    }

    // ==========================================
    // VERIFY ADMINISTRATOR
    // ==========================================

    private void requireAdmin(String email) {

        User user = getAuthenticatedUser(email);

        if (!"ADMIN".equals(user.getRole())) {

            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Administrator access required"
            );
        }
    }

    // ==========================================
    // GET AUTHENTICATED USER
    // ==========================================

    private User getAuthenticatedUser(String email) {

        if (email == null || email.isBlank()) {

            throw new ResponseStatusException(
                HttpStatus.UNAUTHORIZED,
                "Authentication required"
            );
        }

        return userRepository
            .findByEmail(email)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "User not found"
                )
            );
    }
}
