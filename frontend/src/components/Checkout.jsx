
import { API_BASE_URL } from "../api";
import { useState } from "react";
import "./Checkout.css";

const API = `${API_BASE_URL}/api/orders`;

const formatPrice = (amount) =>
  Number(amount).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

function Checkout({
  cart = [],
  user,
  authorization,
  onClose,
  onOrderSuccess,
}) {
  const [form, setForm] = useState({
    customerName: user?.name || "",
    email: user?.email || "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    country: "India",
    paymentMethod: "COD",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState(null);
  const pendingKey = `royaljewels.pending.${user?.id}`;
  const [payment, setPayment] = useState(()=>{try{return JSON.parse(sessionStorage.getItem(pendingKey)||"null");}catch{return null;}});

  const finishPayment = async () => {
    if (!payment || loading) return;
    setLoading(true); setError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/payments/${payment.paymentId}/capture`, {
        method: "POST", headers: { Authorization: authorization }
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.paymentStatus !== "PAID" || !data?.orderId) {
        throw new Error(data?.message || "Payment not confirmed. Approve on PayPal and retry this same payment. If already charged, contact support.");
      }
      const detail = await fetch(`${API}/${data.orderId}`, {headers: {Authorization: authorization}});
      if (!detail.ok) throw new Error("Payment captured. Retry confirmation to retrieve your order.");
      const confirmed = await detail.json();
      sessionStorage.removeItem(pendingKey);
      setOrder(confirmed);
      onOrderSuccess?.(confirmed);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  // Combine duplicate products in the cart

  const groupedCart = new Map();

  cart.forEach((item) => {
    const product = item.product || item;
    const id = product.id;
    const quantity = Number(item.quantity ?? 1);

    if (!groupedCart.has(id)) {
      groupedCart.set(id, {
        ...product,
        quantity: 0,
      });
    }

    groupedCart.get(id).quantity += quantity;
  });

  const cartItems = Array.from(groupedCart.values());

  // Calculate estimated total

  const subtotal = cartItems.reduce(
    (total, item) =>
      total + Number(item.price) * item.quantity,
    0
  );

  const deliveryCharge = 0;
  const totalAmount = subtotal + deliveryCharge;

  // Handle form changes

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };

  // Validate checkout form

  const validateForm = () => {
    if (!user || !authorization) {
      return "Please log in before placing an order.";
    }

    if (user.role !== "CUSTOMER") {
      return "Only customers can place orders.";
    }

    if (cartItems.length === 0) {
      return "Your shopping cart is empty.";
    }

    if (
      cartItems.some(
        (item) =>
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          !Number.isInteger(Number(item.id)) ||
          Number(item.id) < 1
      )
    ) {
      return "Your cart contains an invalid product or quantity.";
    }

    if (!form.customerName.trim()) {
      return "Please enter your full name.";
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      return "Please enter a valid email address.";
    }

    if (!/^[6-9][0-9]{9}$/.test(form.phone)) {
      return "Please enter a valid 10-digit mobile number.";
    }

    if (!form.address.trim()) {
      return "Please enter your delivery address.";
    }

    if (!form.city.trim()) {
      return "Please enter your city.";
    }

    if (!form.state.trim()) {
      return "Please select your state.";
    }

    if (!/^[1-9][0-9]{5}$/.test(form.pincode)) {
      return "Please enter a valid 6-digit PIN code.";
    }

    return "";
  };

  // Place order using Spring Boot API

  const handlePlaceOrder = async (event) => {
    event.preventDefault();

    if (loading || order || payment) {
      return;
    }

    setError("");

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      return;
    }

    const orderRequest = {
      customerName: form.customerName.trim(),
      email: form.email.trim(),
      phone: form.phone,
      address: form.address.trim(),
      city: form.city.trim(),
      state: form.state,
      pincode: form.pincode,
      country: "India",
      paymentMethod: form.paymentMethod,
      items: cartItems.map((item) => ({
        productId: Number(item.id),
        quantity: item.quantity,
      })),
    };

    setLoading(true);

    let result;

    try {
      const response = await fetch(form.paymentMethod === "PAYPAL" ? `${API_BASE_URL}/api/payments/create` : API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: authorization,
        },
        body: JSON.stringify(orderRequest),
      });

      const data = await response.json().catch(() => null);

      if (response.status === 401) {
        throw new Error(
          "Authentication failed. Please log in again."
        );
      }

      if (response.status === 403) {
        throw new Error(
          "You do not have permission to place orders."
        );
      }

      if (response.status === 409) {
        throw new Error(
          data?.message ||
            "Some products are unavailable. Please check your cart."
        );
      }

      if (response.status === 400) {
        throw new Error(
          data?.message ||
            "Please check your delivery information."
        );
      }

      if (!response.ok) {
        throw new Error(
          data?.message ||
            "Unable to confirm your order. Check order history before retrying."
        );
      }

      if (form.paymentMethod === "PAYPAL") {
        if (!data?.paymentId || !data?.approvalUrl) throw new Error("Invalid payment session.");
        const url = new URL(data.approvalUrl);
        if (url.protocol !== "https:" || url.hostname !== "www.sandbox.paypal.com") throw new Error("Unexpected PayPal URL.");
        sessionStorage.setItem(pendingKey, JSON.stringify(data));
        setPayment(data);
        setLoading(false);
        return;
      }
      if (!data?.id) {
        throw new Error(
          "Order confirmation could not be read. Check order history before retrying."
        );
      }

      result = data;

    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Connection interrupted. Check your order history before retrying."
          : err.message
      );

      setLoading(false);
      return;
    }

    setOrder(result);
    setLoading(false);

    // Notify App.jsx after successful order placement

    if (onOrderSuccess) {
      onOrderSuccess(result);
    }
  };

  // Order confirmation screen

  if (order) {
    return (
      <div className="checkout-overlay">
        <div className="checkout-success">

          <div className="checkout-success-icon">
            ✓
          </div>

          <p className="checkout-brand">
            ROYAL JEWELS
          </p>

          <h1>Order Placed Successfully!</h1>

          <p className="checkout-success-text">
            Thank you, {order.customerName}.
            Your order has been received.
          </p>

          <div className="checkout-confirmation">

            <div>
              <span>Order ID</span>
              <strong>#{order.id}</strong>
            </div>

            <div>
              <span>Order Status</span>
              <strong className="checkout-status">
                {order.orderStatus}
              </strong>
            </div>

            <div>
              <span>Payment Method</span>
              <strong>{order.paymentMethod === "PAYPAL" ? "PayPal (Sandbox)" : "Cash on Delivery"}</strong>
            </div>

            <div>
              <span>Payment Status</span>
              <strong>{order.paymentStatus}</strong>
            </div>

            <div>
              <span>Total Amount</span>
              <strong>
                {formatPrice(order.totalAmount)}
              </strong>
            </div>

          </div>

          <div className="checkout-delivery-confirmation">

            <h3>Delivery Address</h3>

            <p>{order.customerName}</p>
            <p>{order.address}</p>

            <p>
              {order.city}, {order.state} - {order.pincode}
            </p>

            <p>{order.country}</p>
            <p>Phone: {order.phone}</p>

          </div>

          <button
            type="button"
            className="checkout-primary-btn"
            onClick={onClose}
          >
            Continue Shopping
          </button>

        </div>
      </div>
    );
  }

  if (payment) return (
    <div className="checkout-overlay"><div className="checkout-success checkout-paypal-panel">
      <p className="checkout-brand">ROYAL JEWELS</p>
      <h1>PayPal Sandbox Payment</h1>
      <p>Payment #{payment.paymentId} · {formatPrice(payment.amountInr)} · USD {Number(payment.amountUsd).toFixed(2)}</p>
      <p>Open PayPal in a new tab, approve using your sandbox buyer account, then return to THIS checkout tab.</p>
      <p><a href={payment.approvalUrl} target="_blank" rel="noopener noreferrer">Open PayPal Sandbox ↗</a></p>
      {error && <div className="checkout-error" role="alert">{error}</div>}
      <button type="button" className="checkout-primary-btn" disabled={loading} onClick={finishPayment}>{loading ? "Verifying payment..." : "Verify and complete payment"}</button>
      <p>Keep this tab open. Do not create a new payment if confirmation fails. Retry this same payment.</p>
    </div></div>
  );

  // Main checkout screen

  return (
    <div className="checkout-overlay">

      <div className="checkout-container">

        <div className="checkout-header">

          <div>
            <p className="checkout-brand">
              ROYAL JEWELS
            </p>

            <h1>Secure Checkout</h1>

            <p>
              Complete your order with confidence.
            </p>
          </div>

          <button
            type="button"
            className="checkout-close"
            onClick={onClose}
            disabled={loading}
            aria-label="Close checkout"
          >
            ×
          </button>

        </div>

        <form
          className="checkout-layout"
          onSubmit={handlePlaceOrder}
        >

          {/* LEFT SIDE - DELIVERY INFORMATION */}

          <div className="checkout-left">

            <section className="checkout-section">

              <h2>
                <span className="checkout-step">1</span>
                Delivery Information
              </h2>

              <div className="checkout-form-grid">

                <div className="checkout-field">
                  <label htmlFor="checkout-name">
                    Full Name *
                  </label>

                  <input
                    id="checkout-name"
                    type="text"
                    name="customerName"
                    placeholder="Enter full name"
                    value={form.customerName}
                    onChange={handleChange}
                    maxLength={255}
                    autoComplete="name"
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="checkout-email">
                    Email Address *
                  </label>

                  <input
                    id="checkout-email"
                    type="email"
                    name="email"
                    value={form.email}
                    readOnly
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="checkout-phone">
                    Mobile Number *
                  </label>

                  <input
                    id="checkout-phone"
                    type="tel"
                    name="phone"
                    placeholder="10-digit mobile number"
                    value={form.phone}
                    onChange={handleChange}
                    maxLength={10}
                    autoComplete="tel"
                    required
                  />
                </div>

                <div className="checkout-field">
                  <label htmlFor="checkout-pincode">
                    PIN Code *
                  </label>

                  <input
                    id="checkout-pincode"
                    type="text"
                    inputMode="numeric"
                    name="pincode"
                    placeholder="6-digit PIN code"
                    value={form.pincode}
                    onChange={handleChange}
                    maxLength={6}
                    autoComplete="postal-code"
                    required
                  />
                </div>

                <div className="checkout-field checkout-full-width">

                  <label htmlFor="checkout-address">
                    Delivery Address *
                  </label>

                  <textarea
                    id="checkout-address"
                    name="address"
                    placeholder="House number, street, area and landmark"
                    value={form.address}
                    onChange={handleChange}
                    maxLength={500}
                    rows={4}
                    autoComplete="street-address"
                    required
                  />

                </div>

                <div className="checkout-field">

                  <label htmlFor="checkout-city">
                    City *
                  </label>

                  <input
                    id="checkout-city"
                    type="text"
                    name="city"
                    placeholder="Enter city"
                    value={form.city}
                    onChange={handleChange}
                    maxLength={255}
                    required
                  />

                </div>

                <div className="checkout-field">

                  <label htmlFor="checkout-state">
                    State / Union Territory *
                  </label>

                  <select
                    id="checkout-state"
                    name="state"
                    value={form.state}
                    onChange={handleChange}
                    required
                  >

                    <option value="">
                      Select State
                    </option>

                    {[
                      "Andaman and Nicobar Islands",
                      "Andhra Pradesh",
                      "Arunachal Pradesh",
                      "Assam",
                      "Bihar",
                      "Chandigarh",
                      "Chhattisgarh",
                      "Dadra and Nagar Haveli and Daman and Diu",
                      "Delhi",
                      "Goa",
                      "Gujarat",
                      "Haryana",
                      "Himachal Pradesh",
                      "Jammu and Kashmir",
                      "Jharkhand",
                      "Karnataka",
                      "Kerala",
                      "Ladakh",
                      "Lakshadweep",
                      "Madhya Pradesh",
                      "Maharashtra",
                      "Manipur",
                      "Meghalaya",
                      "Mizoram",
                      "Nagaland",
                      "Odisha",
                      "Puducherry",
                      "Punjab",
                      "Rajasthan",
                      "Sikkim",
                      "Tamil Nadu",
                      "Telangana",
                      "Tripura",
                      "Uttar Pradesh",
                      "Uttarakhand",
                      "West Bengal",
                    ].map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}

                  </select>

                </div>

                <div className="checkout-field checkout-full-width">

                  <label htmlFor="checkout-country">
                    Country
                  </label>

                  <input
                    id="checkout-country"
                    type="text"
                    value="India"
                    readOnly
                  />

                </div>

              </div>

            </section>

            {/* PAYMENT METHOD */}

            <section className="checkout-section">

              <h2>
                <span className="checkout-step">2</span>
                Payment Method
              </h2>

              <label className="checkout-payment-option">

                <input
                  type="radio"
                  name="paymentMethod"
                  value="COD"
                  checked={form.paymentMethod === "COD"}
                  onChange={handleChange}
                />

                <span className="checkout-payment-icon">
                  ₹
                </span>

                <div>
                  <strong>Cash on Delivery</strong>
                  <p>
                    Pay when your order is delivered.
                  </p>
                </div>

              </label>

              <label className="checkout-payment-option">
                <input type="radio" name="paymentMethod" value="PAYPAL" checked={form.paymentMethod === "PAYPAL"} onChange={handleChange} />
                <span className="checkout-payment-icon">P</span>
                <div><strong>PayPal (Sandbox)</strong><p>Test payment in USD. No real money.</p></div>
              </label>

            </section>

          </div>

          {/* RIGHT SIDE - ORDER SUMMARY */}

          <aside className="checkout-right">

            <section className="checkout-summary">

              <h2>Order Summary</h2>

              <p className="checkout-item-count">
                {cartItems.reduce(
                  (count, item) => count + item.quantity,
                  0
                )} item(s) in your order
              </p>

              <div className="checkout-products">

                {cartItems.length === 0 && (
                  <p>Your cart is empty.</p>
                )}

                {cartItems.map((item) => (

                  <div
                    className="checkout-product"
                    key={item.id}
                  >

                    <img
                      src={item.imageUrl || item.image}
                      alt={item.name}
                    />

                    <div className="checkout-product-info">

                      <span className="checkout-product-category">
                        {item.category}
                      </span>

                      <h4>{item.name}</h4>

                      <p>
                        Quantity: {item.quantity}
                      </p>

                      <strong>
                        {formatPrice(
                          Number(item.price) * item.quantity
                        )}
                      </strong>

                    </div>

                  </div>

                ))}

              </div>

              <div className="checkout-price-details">

                <div>
                  <span>Subtotal</span>
                  <strong>
                    {formatPrice(subtotal)}
                  </strong>
                </div>

                <div>
                  <span>Delivery Charges</span>
                  <strong className="checkout-free">
                    FREE
                  </strong>
                </div>

              </div>

              <div className="checkout-total">

                <span>Estimated Total</span>

                <strong>
                  {formatPrice(totalAmount)}
                </strong>

              </div>

              <p className="checkout-price-note">
                Final prices and stock are verified by the
                server when you place your order.
              </p>

              {error && (
                <div
                  className="checkout-error"
                  role="alert"
                >
                  {error}
                </div>
              )}

              {!user && (
                <div className="checkout-error">
                  Please log in before checking out.
                </div>
              )}

              <button
                type="submit"
                className="checkout-primary-btn"
                disabled={
                  loading ||
                  cartItems.length === 0 ||
                  !user ||
                  !authorization ||
                  user.role !== "CUSTOMER"
                }
              >

                {loading
                  ? "Placing Your Order..."
                  : form.paymentMethod === "PAYPAL" ? "Continue to PayPal" : "Place Order"}

              </button>

              <p className="checkout-secure-text">
                Your order is verified by our backend.
              </p>

              <button
                type="button"
                className="checkout-back-btn"
                onClick={onClose}
                disabled={loading}
              >
                ← Back to Shopping
              </button>

            </section>

          </aside>

        </form>

      </div>

    </div>
  );
}

export default Checkout;
