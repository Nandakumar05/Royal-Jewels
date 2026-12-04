
package com.royaljewels.back_end.service;

import com.royaljewels.back_end.dto.CustomerResponse;
import com.royaljewels.back_end.dto.OrderResponse;
import com.royaljewels.back_end.entity.User;
import com.royaljewels.back_end.entity.Order;
import com.royaljewels.back_end.repository.UserRepository;
import com.royaljewels.back_end.repository.OrderRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Comparator;
import java.util.Map;
import java.util.Locale;
import java.util.Set;
import java.util.Objects;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class CustomerService {

    private final UserRepository userRepository;
    private final OrderRepository orderRepository;

    private static final Set<String> PENDING_STATUSES =
            Set.of(
                    "PLACED",
                    "CONFIRMED",
                    "PROCESSING",
                    "SHIPPED",
                    "OUT_FOR_DELIVERY"
            );

    // ==========================================
    // CONSTRUCTOR
    // ==========================================

    public CustomerService(
            UserRepository userRepository,
            OrderRepository orderRepository) {

        this.userRepository = userRepository;
        this.orderRepository = orderRepository;
    }

    // ==========================================
    // GET ALL CUSTOMERS
    // ==========================================

    public List<CustomerResponse> getAllCustomers(
            String adminEmail,
            String search) {

        validateAdmin(adminEmail);

        List<User> customers;

        if (search == null || search.isBlank()) {

            customers =
                    userRepository
                            .findByRoleOrderByIdDesc(
                                    "CUSTOMER"
                            );

        } else {

            String keyword = search.trim();

            customers = userRepository
                    .findByRoleAndNameContainingIgnoreCaseOrRoleAndEmailContainingIgnoreCase(
                            "CUSTOMER",
                            keyword,
                            "CUSTOMER",
                            keyword
                    );
        }

        // Group orders by customer ID

        Map<Long, List<Order>> ordersByCustomer =
                orderRepository.findAll()
                        .stream()
                        .collect(
                                Collectors.groupingBy(
                                        order ->
                                                order.getUser().getId()
                                )
                        );

        return customers.stream()
                .sorted(
                        Comparator.comparing(User::getId)
                                .reversed()
                )
                .map(customer ->
                        buildCustomerResponse(
                                customer,
                                ordersByCustomer.getOrDefault(
                                        customer.getId(),
                                        List.of()
                                )
                        )
                )
                .toList();
    }

    // ==========================================
    // GET CUSTOMER BY ID
    // ==========================================

    public CustomerResponse getCustomerById(
            String adminEmail,
            Long customerId) {

        validateAdmin(adminEmail);

        User customer = findCustomer(customerId);

        List<Order> orders =
                orderRepository
                        .findByUserIdOrderByOrderDateDesc(
                                customerId
                        );

        return buildCustomerResponse(
                customer,
                orders
        );
    }

    // ==========================================
    // GET CUSTOMER ORDER HISTORY
    // ==========================================

    public List<OrderResponse> getCustomerOrders(
            String adminEmail,
            Long customerId) {

        validateAdmin(adminEmail);

        findCustomer(customerId);

        return orderRepository
                .findByUserIdOrderByOrderDateDesc(
                        customerId
                )
                .stream()
                .map(OrderResponse::new)
                .toList();
    }

    // ==========================================
    // BUILD CUSTOMER RESPONSE
    // ==========================================

    private CustomerResponse buildCustomerResponse(
            User customer,
            List<Order> orders) {

        // Total number of orders

        long totalOrders = orders.size();

        // Active orders awaiting delivery

        long pendingOrders = orders.stream()
                .filter(order ->
                        order.getOrderStatus() != null &&
                        PENDING_STATUSES.contains(
                                order.getOrderStatus()
                        )
                )
                .count();

        // Delivered orders

        long deliveredOrders = orders.stream()
                .filter(order ->
                        "DELIVERED".equals(
                                order.getOrderStatus()
                        )
                )
                .count();

        // Cancelled orders

        long cancelledOrders = orders.stream()
                .filter(order ->
                        "CANCELLED".equals(
                                order.getOrderStatus()
                        )
                )
                .count();

        // Total order value excluding cancellations

        BigDecimal totalOrderValue = orders.stream()
                .filter(order ->
                        !"CANCELLED".equals(
                                order.getOrderStatus()
                        )
                )
                .map(Order::getTotalAmount)
                .filter(Objects::nonNull)
                .reduce(
                        BigDecimal.ZERO,
                        BigDecimal::add
                );

        // Actual recorded paid amount

        BigDecimal totalSpent = orders.stream()
                .filter(order ->
                        !"CANCELLED".equals(
                                order.getOrderStatus()
                        )
                )
                .filter(order ->
                        "PAID".equals(
                                order.getPaymentStatus()
                        )
                )
                .map(Order::getTotalAmount)
                .filter(Objects::nonNull)
                .reduce(
                        BigDecimal.ZERO,
                        BigDecimal::add
                );

        // Most recent order date

        LocalDateTime lastOrderDate = orders.stream()
                .map(Order::getOrderDate)
                .filter(Objects::nonNull)
                .max(Comparator.naturalOrder())
                .orElse(null);

        // Return safe customer information

        return new CustomerResponse(
                customer.getId(),
                customer.getName(),
                customer.getEmail(),
                customer.getRole(),
                totalOrders,
                pendingOrders,
                deliveredOrders,
                cancelledOrders,
                totalOrderValue,
                totalSpent,
                lastOrderDate
        );
    }

    // ==========================================
    // FIND CUSTOMER
    // ==========================================

    private User findCustomer(Long customerId) {

        if (customerId == null || customerId <= 0) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid customer ID"
            );
        }

        return userRepository
                .findByIdAndRole(
                        customerId,
                        "CUSTOMER"
                )
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.NOT_FOUND,
                                "Customer not found"
                        )
                );
    }

    // ==========================================
    // VALIDATE ADMINISTRATOR
    // ==========================================

    private void validateAdmin(String adminEmail) {

        if (adminEmail == null ||
                adminEmail.isBlank()) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        User admin = userRepository
                .findByEmail(
                        adminEmail.trim()
                                .toLowerCase(Locale.ROOT)
                )
                .orElseThrow(() ->
                        new ResponseStatusException(
                                HttpStatus.UNAUTHORIZED,
                                "User not found"
                        )
                );

        if (!"ADMIN".equals(admin.getRole())) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Administrator access required"
            );
        }
    }
}

