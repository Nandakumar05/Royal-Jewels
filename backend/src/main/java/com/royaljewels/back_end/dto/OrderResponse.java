
package com.royaljewels.back_end.dto;

import com.royaljewels.back_end.entity.Order;
import com.royaljewels.back_end.entity.OrderItem;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public class OrderResponse {

    private final Long id;
    private final Long userId;
    private final String customerName;
    private final String email;
    private final String phone;
    private final String address;
    private final String city;
    private final String state;
    private final String pincode;
    private final String country;
    private final BigDecimal totalAmount;
    private final String paymentMethod;
    private final String paymentStatus;
    private final String orderStatus;
    private final LocalDateTime orderDate;
    private final List<ItemResponse> items;

    public OrderResponse(Order order) {

        this.id = order.getId();
        this.userId = order.getUser().getId();
        this.customerName = order.getCustomerName();
        this.email = order.getEmail();
        this.phone = order.getPhone();
        this.address = order.getAddress();
        this.city = order.getCity();
        this.state = order.getState();
        this.pincode = order.getPincode();
        this.country = order.getCountry();
        this.totalAmount = order.getTotalAmount();
        this.paymentMethod = order.getPaymentMethod();
        this.paymentStatus = order.getPaymentStatus();
        this.orderStatus = order.getOrderStatus();
        this.orderDate = order.getOrderDate();

        this.items = order.getItems()
                .stream()
                .map(ItemResponse::new)
                .toList();
    }

    // Getters

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public String getCustomerName() {
        return customerName;
    }

    public String getEmail() {
        return email;
    }

    public String getPhone() {
        return phone;
    }

    public String getAddress() {
        return address;
    }

    public String getCity() {
        return city;
    }

    public String getState() {
        return state;
    }

    public String getPincode() {
        return pincode;
    }

    public String getCountry() {
        return country;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public String getPaymentStatus() {
        return paymentStatus;
    }

    public String getOrderStatus() {
        return orderStatus;
    }

    public LocalDateTime getOrderDate() {
        return orderDate;
    }

    public List<ItemResponse> getItems() {
        return items;
    }

    // Nested DTO for individual order items

    public static class ItemResponse {

        private final Long id;
        private final Long productId;
        private final String productName;
        private final String category;
        private final String imageUrl;
        private final BigDecimal price;
        private final int quantity;
        private final BigDecimal subtotal;

        public ItemResponse(OrderItem item) {

            this.id = item.getId();
            this.productId = item.getProductId();
            this.productName = item.getProductName();
            this.category = item.getCategory();
            this.imageUrl = item.getImageUrl();
            this.price = item.getPrice();
            this.quantity = item.getQuantity();
            this.subtotal = item.getSubtotal();
        }

        public Long getId() {
            return id;
        }

        public Long getProductId() {
            return productId;
        }

        public String getProductName() {
            return productName;
        }

        public String getCategory() {
            return category;
        }

        public String getImageUrl() {
            return imageUrl;
        }

        public BigDecimal getPrice() {
            return price;
        }

        public int getQuantity() {
            return quantity;
        }

        public BigDecimal getSubtotal() {
            return subtotal;
        }
    }
}
