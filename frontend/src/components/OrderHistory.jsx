
import { API_BASE_URL } from "../api";
import { useState, useEffect, useCallback } from "react";
import "./OrderHistory.css";

const API = `${API_BASE_URL}/api/orders`;

const ORDER_STAGES = [
  "PLACED",
  "CONFIRMED",
  "SHIPPED",
  "DELIVERED",
];

const formatPrice = (amount) =>
  Number(amount).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
  });

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

function OrderHistory({ user, authorization, onClose }) {

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");

  // Fetch customer orders from Spring Boot

  const loadOrders = useCallback(async (signal) => {

    if (!authorization || user?.role !== "CUSTOMER") {
      setOrders([]);
      setError("Please log in with a customer account.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    try {

      const response = await fetch(`${API}/my-orders`, {
        method: "GET",
        headers: {
          Authorization: authorization,
        },
        signal,
      });

      if (response.status === 401) {
        throw new Error(
          "Authentication failed. Please log in again."
        );
      }

      if (response.status === 403) {
        throw new Error(
          "You do not have permission to view these orders."
        );
      }

      if (!response.ok) {
        throw new Error("Unable to load your orders.");
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Invalid order history response.");
      }

      if (!signal?.aborted) {
        setOrders(data);
      }

    } catch (err) {

      if (err.name !== "AbortError" && !signal?.aborted) {
        setError(
          err instanceof TypeError
            ? "Unable to connect to the backend."
            : err.message
        );
      }

    } finally {

      if (!signal?.aborted) {
        setLoading(false);
      }

    }

  }, [authorization, user?.role]);

  useEffect(() => {

    const controller = new AbortController();

    loadOrders(controller.signal);

    return () => controller.abort();

  }, [loadOrders]);

  // Fetch individual order details

  const viewOrderDetails = async (orderId) => {

    if (!authorization || detailsLoading) return;

    setDetailsLoading(true);
    setDetailsError("");
    setSelectedOrder(null);

    try {

      const response = await fetch(`${API}/${orderId}`, {
        method: "GET",
        headers: {
          Authorization: authorization,
        },
      });

      if (response.status === 401) {
        throw new Error("Please log in again.");
      }

      if (response.status === 403) {
        throw new Error("Access denied.");
      }

      if (response.status === 404) {
        throw new Error("Order not found.");
      }

      if (!response.ok) {
        throw new Error("Unable to load order details.");
      }

      const data = await response.json();

      setSelectedOrder(data);

    } catch (err) {

      setDetailsError(
        err instanceof TypeError
          ? "Unable to connect to the backend."
          : err.message
      );

    } finally {

      setDetailsLoading(false);

    }

  };

  // Calculate dashboard statistics

  const totalOrders = orders.length;

  const activeOrders = orders.filter((order) =>
    ["PLACED", "CONFIRMED", "PROCESSING", "SHIPPED",
      "OUT_FOR_DELIVERY"].includes(order.orderStatus)
  ).length;

  const deliveredOrders = orders.filter(
    (order) => order.orderStatus === "DELIVERED"
  ).length;

  const cancelledOrders = orders.filter(
    (order) => order.orderStatus === "CANCELLED"
  ).length;

  // Filter customer orders

  const filteredOrders = orders.filter(
    (order) =>
      statusFilter === "ALL" ||
      order.orderStatus === statusFilter
  );

  const availableStatuses = [
    ...new Set(orders.map((order) => order.orderStatus)),
  ].filter(Boolean);

  // Display payment method

  const paymentLabel = (method) => {

    if (method === "COD") {
      return "Cash on Delivery";
    }

    if (method === "ONLINE") {
      return "Online Payment";
    }

    return method || "Not available";

  };

  // Display order status

  const statusLabel = (status) =>
    (status || "UNKNOWN").replaceAll("_", " ");

  // Order tracking timeline

  const renderTimeline = (status) => {

    if (status === "CANCELLED") {
      return (
        <div className="oh-cancelled-message">
          This order has been cancelled.
        </div>
      );
    }

    let currentStage = ORDER_STAGES.indexOf(status);

    if (status === "PROCESSING") {
      currentStage = 1;
    }

    if (status === "OUT_FOR_DELIVERY") {
      currentStage = 2;
    }

    if (currentStage === -1) {
      return (
        <p className="oh-muted">
          Current status: {statusLabel(status)}
        </p>
      );
    }

    return (
      <div className="oh-timeline">

        {ORDER_STAGES.map((stage, index) => (

          <div
            key={stage}
            className={`oh-timeline-step ${
              index <= currentStage ? "completed" : ""
            }`}
          >

            <div className="oh-timeline-circle">
              {index <= currentStage ? "✓" : index + 1}
            </div>

            <span>{statusLabel(stage)}</span>

          </div>

        ))}

      </div>
    );

  };

  // Render product information

  const renderItems = (items = []) => (

    <div className="oh-items">

      {items.map((item, index) => (

        <div
          className="oh-product"
          key={item.id ?? `${item.productId}-${index}`}
        >

          {item.imageUrl ? (

            <img
              src={item.imageUrl}
              alt={item.productName}
              loading="lazy"
              onError={(event) => {
                event.currentTarget.style.visibility = "hidden";
              }}
            />

          ) : (

            <div className="oh-image-placeholder">
              ♢
            </div>

          )}

          <div className="oh-product-info">

            <span className="oh-category">
              {item.category} Jewellery
            </span>

            <h3>{item.productName}</h3>

            <p>
              Unit Price: {formatPrice(item.price)}
            </p>

            <p>Quantity: {item.quantity}</p>

          </div>

          <strong className="oh-product-price">

            {formatPrice(
              item.subtotal ??
              Number(item.price) * item.quantity
            )}

          </strong>

        </div>

      ))}

    </div>

  );

  return (

    <div className="oh-page">

      {/* PAGE HEADER */}

      <header className="oh-header">

        <div className="oh-logo">
          ROYAL <span>JEWELS</span>
        </div>

        <button
          type="button"
          className="oh-outline-btn"
          onClick={onClose}
        >
          ← Back to Store
        </button>

      </header>

      <main className="oh-main">

        {/* PAGE TITLE */}

        <div className="oh-heading">

          <p>YOUR PRECIOUS PURCHASES</p>

          <h1>My Orders</h1>

          <span>
            View your purchases and track your order status.
          </span>

        </div>

        {/* CUSTOMER INFORMATION */}

        <div className="oh-customer">

          <div className="oh-avatar">

            {user?.name?.charAt(0).toUpperCase() || "U"}

          </div>

          <div>

            <h3>{user?.name || "Customer"}</h3>

            <p>{user?.email}</p>

          </div>

        </div>

        {/* ORDER STATISTICS */}

        <div className="oh-stats">

          <div className="oh-stat-card">

            <span className="oh-stat-icon">▤</span>

            <h2>{totalOrders}</h2>

            <p>Total Orders</p>

          </div>

          <div className="oh-stat-card">

            <span className="oh-stat-icon">◷</span>

            <h2>{activeOrders}</h2>

            <p>Active Orders</p>

          </div>

          <div className="oh-stat-card">

            <span className="oh-stat-icon">✓</span>

            <h2>{deliveredOrders}</h2>

            <p>Delivered</p>

          </div>

          <div className="oh-stat-card">

            <span className="oh-stat-icon">×</span>

            <h2>{cancelledOrders}</h2>

            <p>Cancelled</p>

          </div>

        </div>

        {/* FILTER AND REFRESH */}

        <div className="oh-controls">

          <div>

            <h2>Order History</h2>

            <p>
              Showing {filteredOrders.length} of {totalOrders} orders
            </p>

          </div>

          <div className="oh-control-buttons">

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              aria-label="Filter orders by status"
            >

              <option value="ALL">All Orders</option>

              {availableStatuses.map((status) => (

                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>

              ))}

            </select>

            <button
              type="button"
              className="oh-outline-btn"
              onClick={() => loadOrders()}
              disabled={loading}
            >

              ↻ {loading ? "Loading..." : "Refresh"}

            </button>

          </div>

        </div>

        {/* LOADING STATE */}

        {loading && (

          <div className="oh-loading" role="status">

            <div className="oh-spinner"></div>

            <p>Loading your orders...</p>

          </div>

        )}

        {/* ERROR STATE */}

        {error && (

          <div className="oh-error" role="alert">
            {error}
          </div>

        )}

        {detailsError && (

          <div className="oh-error" role="alert">
            {detailsError}
          </div>

        )}

        {/* EMPTY ORDER HISTORY */}

        {!loading && !error && orders.length === 0 && (

          <div className="oh-empty">

            <div className="oh-empty-icon">🛍</div>

            <h2>No Orders Yet</h2>

            <p>
              Discover our beautiful jewellery collection
              and place your first order.
            </p>

            <button
              type="button"
              className="oh-primary-btn"
              onClick={onClose}
            >
              Start Shopping
            </button>

          </div>

        )}

        {!loading &&
          !error &&
          orders.length > 0 &&
          filteredOrders.length === 0 && (

            <div className="oh-empty">

              <h2>No Matching Orders</h2>

              <p>Try selecting a different order status.</p>

              <button
                type="button"
                className="oh-outline-btn"
                onClick={() => setStatusFilter("ALL")}
              >
                Show All Orders
              </button>

            </div>

          )}

        {/* ORDER LIST */}

        {!loading && !error && (

          <div className="oh-order-list">

            {filteredOrders.map((order) => (

              <article
                className="oh-order-card"
                key={order.id}
              >

                <div className="oh-order-header">

                  <div>

                    <h3>Order #{order.id}</h3>

                    <p>{formatDate(order.orderDate)}</p>

                  </div>

                  <span
                    className={`oh-status ${(
                      order.orderStatus || "unknown"
                    ).toLowerCase()}`}
                  >

                    {statusLabel(order.orderStatus)}

                  </span>

                </div>

                {renderItems(order.items)}

                {/* ORDER PAYMENT INFORMATION */}

                <div className="oh-payment-summary">

                  <div>

                    <span>Payment Method</span>

                    <strong>
                      {paymentLabel(order.paymentMethod)}
                    </strong>

                  </div>

                  <div>

                    <span>Payment Status</span>

                    <strong>
                      {statusLabel(order.paymentStatus)}
                    </strong>

                  </div>

                  <div>

                    <span>Total Amount</span>

                    <strong className="oh-total-price">
                      {formatPrice(order.totalAmount)}
                    </strong>

                  </div>

                </div>

                {/* ORDER TRACKING */}

                <div className="oh-tracking">

                  <h4>Order Tracking</h4>

                  {renderTimeline(order.orderStatus)}

                </div>

                <div className="oh-order-footer">

                  <span>

                    {(order.items || []).reduce(
                      (total, item) =>
                        total + Number(item.quantity),
                      0
                    )} item(s)

                  </span>

                  <button
                    type="button"
                    className="oh-outline-btn"
                    onClick={() => viewOrderDetails(order.id)}
                    disabled={detailsLoading}
                  >

                    {detailsLoading
                      ? "Loading..."
                      : "View Order Details →"}

                  </button>

                </div>

              </article>

            ))}

          </div>

        )}

      </main>

      {/* ORDER DETAILS MODAL */}

      {selectedOrder && (

        <div
          className="oh-modal-overlay"
          onClick={() => setSelectedOrder(null)}
        >

          <div
            className="oh-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="oh-modal-title"
            onClick={(event) => event.stopPropagation()}
          >

            <div className="oh-modal-header">

              <div>

                <p>ROYAL JEWELS</p>

                <h2 id="oh-modal-title">
                  Order #{selectedOrder.id}
                </h2>

                <span>
                  {formatDate(selectedOrder.orderDate)}
                </span>

              </div>

              <button
                type="button"
                className="oh-modal-close"
                aria-label="Close order details"
                onClick={() => setSelectedOrder(null)}
              >
                ×
              </button>

            </div>

            <div className="oh-modal-body">

              <section className="oh-detail-section">

                <h3>Order Status</h3>

                {renderTimeline(selectedOrder.orderStatus)}

              </section>

              <section className="oh-detail-section">

                <h3>Ordered Products</h3>

                {renderItems(selectedOrder.items)}

              </section>

              <section className="oh-detail-section">

                <h3>Delivery Information</h3>

                <div className="oh-address">

                  <strong>{selectedOrder.customerName}</strong>

                  <p>{selectedOrder.address}</p>

                  <p>
                    {selectedOrder.city}, {selectedOrder.state}
                    {" - "}
                    {selectedOrder.pincode}
                  </p>

                  <p>{selectedOrder.country}</p>

                  <p>Phone: {selectedOrder.phone}</p>

                  <p>Email: {selectedOrder.email}</p>

                </div>

              </section>

              <section className="oh-detail-section">

                <h3>Payment Information</h3>

                <div className="oh-detail-row">

                  <span>Payment Method</span>

                  <strong>
                    {paymentLabel(selectedOrder.paymentMethod)}
                  </strong>

                </div>

                <div className="oh-detail-row">

                  <span>Payment Status</span>

                  <strong>
                    {statusLabel(selectedOrder.paymentStatus)}
                  </strong>

                </div>

                <div className="oh-detail-row">

                  <span>Order Status</span>

                  <strong>
                    {statusLabel(selectedOrder.orderStatus)}
                  </strong>

                </div>

                <div className="oh-detail-total">

                  <span>Total Amount</span>

                  <strong>
                    {formatPrice(selectedOrder.totalAmount)}
                  </strong>

                </div>

              </section>

              <button
                type="button"
                className="oh-primary-btn oh-full-btn"
                onClick={() => setSelectedOrder(null)}
              >
                Close Order Details
              </button>

            </div>

          </div>

        </div>

      )}

      <footer className="oh-footer">

        <h3>ROYAL JEWELS</h3>

        <p>Elegance in Every Detail.</p>

        <span>
          © 2026 Royal Jewels. All Rights Reserved.
        </span>

      </footer>

    </div>

  );

}

export default OrderHistory;
