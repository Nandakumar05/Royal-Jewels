package com.royaljewels.back_end.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@Service
public class PayPalService {

    private final RestClient client;
    private final String clientId;
    private final String secret;
    private final String frontendUrl;

    public PayPalService(
            @Value("${paypal.client.id:}") String clientId,
            @Value("${paypal.client.secret:}") String secret,
            @Value("${FRONTEND_URL:http://localhost:5173}") String frontendUrl) {

        this.clientId = clientId;
        this.secret = secret;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");

        this.client = RestClient.builder()
                .baseUrl("https://api-m.sandbox.paypal.com")
                .build();
    }

    // ==========================================
    // GET PAYPAL ACCESS TOKEN
    // ==========================================

    private String accessToken() {

        if (clientId.isBlank() || secret.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "PayPal sandbox credentials are not configured");
        }

        try {

            Map<?, ?> result = client.post()
                    .uri("/v1/oauth2/token")
                    .headers(h -> h.setBasicAuth(clientId, secret))
                    .contentType(
                            MediaType.APPLICATION_FORM_URLENCODED)
                    .body("grant_type=client_credentials")
                    .retrieve()
                    .body(Map.class);

            if (result == null ||
                    !(result.get("access_token") instanceof String token)
                    || token.isBlank()) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "Invalid PayPal response");
            }

            return token;

        } catch (RestClientException ex) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "PayPal sandbox authentication failed");
        }
    }

    // ==========================================
    // CHECK PAYPAL CONNECTION
    // ==========================================

    public Map<String, Object> checkConnection() {

        accessToken();

        return Map.of(
                "connected", true,
                "mode", "SANDBOX");
    }

    // ==========================================
    // CREATE PAYPAL ORDER
    // ==========================================

    public Map<?, ?> createOrder(
            BigDecimal amount,
            String requestId) {

        try {

            return client.post()
                    .uri("/v2/checkout/orders")

                    .headers(h -> {
                        h.setBearerAuth(accessToken());
                        h.set("PayPal-Request-Id", requestId);
                    })

                    .contentType(MediaType.APPLICATION_JSON)

                    .body(Map.of(
                            "intent", "CAPTURE",

                            "purchase_units", List.of(
                                    Map.of(
                                            "reference_id", requestId,
                                            "amount", Map.of(
                                                    "currency_code", "USD",
                                                    "value", amount.toPlainString()
                                            )
                                    )
                            ),

                            "payment_source", Map.of(
                                    "paypal", Map.of(
                                            "experience_context", Map.of(
                                                    "return_url", frontendUrl + "/",
                                                    "cancel_url", frontendUrl + "/",
                                                    "user_action", "PAY_NOW",
                                                    "shipping_preference", "NO_SHIPPING"
                                            )
                                    )
                            )
                    ))

                    .retrieve()
                    .body(Map.class);

        } catch (RestClientException ex) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "PayPal order creation failed");
        }
    }

    // ==========================================
    // GET PAYPAL ORDER
    // ==========================================

    public Map<?, ?> getOrder(String id) {

        try {

            return client.get()
                    .uri("/v2/checkout/orders/{id}", id)
                    .headers(h -> h.setBearerAuth(accessToken()))
                    .retrieve()
                    .body(Map.class);

        } catch (RestClientException ex) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "PayPal order lookup failed");
        }
    }

    // ==========================================
    // CAPTURE PAYPAL PAYMENT
    // ==========================================

    public Map<?, ?> captureOrder(
            String id,
            String requestId) {

        try {

            return client.post()
                    .uri("/v2/checkout/orders/{id}/capture", id)

                    .headers(h -> {
                        h.setBearerAuth(accessToken());
                        h.set("PayPal-Request-Id", requestId);
                        h.set("Prefer", "return=representation");
                    })

                    .contentType(MediaType.APPLICATION_JSON)
                    .body("{}")
                    .retrieve()
                    .body(Map.class);

        } catch (RestClientException ex) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "Capture uncertain; retry the same payment ID");
        }
    }
}