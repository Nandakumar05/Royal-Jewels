
package com.royaljewels.back_end.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.util.List;

public class OrderRequest {

    @NotBlank(message = "Customer name is required")
    @Size(max = 255)
    private String customerName;

    @NotBlank(message = "Email is required")
    @Email(message = "Enter a valid email address")
    @Size(max = 255)
    private String email;

    @NotBlank(message = "Mobile number is required")
    @Pattern(
        regexp = "^[6-9][0-9]{9}$",
        message = "Enter a valid 10-digit mobile number"
    )
    private String phone;

    @NotBlank(message = "Delivery address is required")
    @Size(
        max = 500,
        message = "Address cannot exceed 500 characters"
    )
    private String address;

    @NotBlank(message = "City is required")
    @Size(max = 255)
    private String city;

    @NotBlank(message = "State is required")
    @Size(max = 255)
    private String state;

    @NotBlank(message = "PIN code is required")
    @Pattern(
        regexp = "^[1-9][0-9]{5}$",
        message = "Enter a valid 6-digit PIN code"
    )
    private String pincode;

    @NotBlank(message = "Country is required")
    @Pattern(
        regexp = "^India$",
        message = "Currently delivery is available only in India"
    )
    private String country = "India";

    @NotBlank(message = "Payment method is required")
    @Pattern(
        regexp = "^(COD|PAYPAL)$",
        message = "Choose COD or PAYPAL"
    )
    private String paymentMethod = "COD";

    @NotEmpty(message = "Your shopping cart is empty")
    @Size(max = 100, message = "Too many order items")
    @Valid
    private List<@NotNull OrderItemRequest> items;

    public OrderRequest() {
    }

    // Getters and Setters

    public String getCustomerName() {
        return customerName;
    }

    public void setCustomerName(String customerName) {
        this.customerName = customerName;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        this.phone = phone;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getPincode() {
        return pincode;
    }

    public void setPincode(String pincode) {
        this.pincode = pincode;
    }

    public String getCountry() {
        return country;
    }

    public void setCountry(String country) {
        this.country = country;
    }

    public String getPaymentMethod() {
        return paymentMethod;
    }

    public void setPaymentMethod(String paymentMethod) {
        this.paymentMethod = paymentMethod;
    }

    public List<OrderItemRequest> getItems() {
        return items;
    }

    public void setItems(List<OrderItemRequest> items) {
        this.items = items;
    }
}
