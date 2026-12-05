
import { API_BASE_URL } from "../api";
import { useState, useEffect } from "react";
import "./AdminOrders.css";

const API = `${API_BASE_URL}/api/admin/orders`;

const STATUS_TRANSITIONS = {
  PLACED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

const ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];

const PAYMENT_STATUSES = [
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
];

const formatPrice = (amount) =>
  Number(amount || 0).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  });

const formatDate = (date) =>
  date
    ? new Date(date).toLocaleString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Not available";

const statusLabel = (status) =>
  (status || "UNKNOWN").replaceAll("_", " ");

const paymentLabel = (method) => {
  if (method === "COD") return "Cash on Delivery";
  if (method === "ONLINE") return "Online Payment";
  return method || "Unknown";
};

function getAllowedStatuses(order) {
  if (!order) return [];

  const allowed =
    STATUS_TRANSITIONS[order.orderStatus] || [];

  return allowed.filter((status) => {
    if (status !== "CANCELLED") return true;

    return (
      order.paymentMethod === "COD" &&
      order.paymentStatus === "PENDING"
    );
  });
}

function AdminOrders({ user, authorization }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] =
    useState("ALL");
  const [paymentFilter, setPaymentFilter] =
    useState("ALL");
  const [sort, setSort] = useState("newest");

  const [selectedOrder, setSelectedOrder] =
    useState(null);

  const [refreshKey, setRefreshKey] = useState(0);

  // Status update states

  const [statusOrder, setStatusOrder] =
    useState(null);

  const [newStatus, setNewStatus] = useState("");

  const [updating, setUpdating] = useState(false);

  const [updateError, setUpdateError] =
    useState("");

  // ==========================================
  // LOAD ALL CUSTOMER ORDERS
  // ==========================================

  useEffect(() => {
    if (!authorization || user?.role !== "ADMIN") {
      setLoading(false);
      setError("Administrator access required.");
      return;
    }

    const controller = new AbortController();

    async function loadOrders() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(API, {
          headers: {
            Authorization: authorization,
          },
          signal: controller.signal,
        });

        if (response.status === 401) {
          throw new Error(
            "Authentication required. Please sign in again."
          );
        }

        if (response.status === 403) {
          throw new Error(
            "Administrator access required."
          );
        }

        if (!response.ok) {
          throw new Error("Unable to load orders.");
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
          throw new Error("Invalid order response.");
        }

        if (!controller.signal.aborted) {
          setOrders(data);
        }
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(
            err instanceof TypeError
              ? "Unable to connect to the backend."
              : err.message
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadOrders();

    return () => controller.abort();
  }, [authorization, user?.role, refreshKey]);

  // Close modals using Escape

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === "Escape" && !updating) {
        setStatusOrder(null);
        setSelectedOrder(null);
        setUpdateError("");
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () =>
      window.removeEventListener(
        "keydown",
        handleEscape
      );
  }, [updating]);

  // ==========================================
  // ORDER STATISTICS
  // ==========================================

  const totalOrders = orders.length;

  const pendingOrders = orders.filter((order) =>
    ["PLACED", "CONFIRMED", "PROCESSING"].includes(
      order.orderStatus
    )
  ).length;

  const shippedOrders = orders.filter((order) =>
    ["SHIPPED", "OUT_FOR_DELIVERY"].includes(
      order.orderStatus
    )
  ).length;

  const deliveredOrders = orders.filter(
    (order) => order.orderStatus === "DELIVERED"
  ).length;

  const cancelledOrders = orders.filter(
    (order) => order.orderStatus === "CANCELLED"
  ).length;

  const totalOrderValue = orders
    .filter(
      (order) => order.orderStatus !== "CANCELLED"
    )
    .reduce(
      (total, order) =>
        total + Number(order.totalAmount || 0),
      0
    );

  // ==========================================
  // SEARCH, FILTER AND SORT
  // ==========================================

  const searchTerm = search.trim().toLowerCase();

  const filteredOrders = orders
    .filter((order) => {
      const searchableText = [
        order.id,
        order.customerName,
        order.email,
        order.phone,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        searchableText.includes(searchTerm);

      const matchesStatus =
        statusFilter === "ALL" ||
        order.orderStatus === statusFilter;

      const matchesPayment =
        paymentFilter === "ALL" ||
        order.paymentStatus === paymentFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPayment
      );
    })
    .sort((a, b) => {
      if (sort === "oldest") {
        return (
          new Date(a.orderDate) -
          new Date(b.orderDate)
        );
      }

      if (sort === "highest") {
        return (
          Number(b.totalAmount) -
          Number(a.totalAmount)
        );
      }

      if (sort === "lowest") {
        return (
          Number(a.totalAmount) -
          Number(b.totalAmount)
        );
      }

      return (
        new Date(b.orderDate) -
        new Date(a.orderDate)
      );
    });

  const availableOrderStatuses = [
    ...new Set([
      ...ORDER_STATUSES,
      ...orders
        .map((order) => order.orderStatus)
        .filter(Boolean),
    ]),
  ];

  const availablePaymentStatuses = [
    ...new Set([
      ...PAYMENT_STATUSES,
      ...orders
        .map((order) => order.paymentStatus)
        .filter(Boolean),
    ]),
  ];

  function resetFilters() {
    setSearch("");
    setStatusFilter("ALL");
    setPaymentFilter("ALL");
    setSort("newest");
  }

  function refreshOrders() {
    if (updating) return;

    setSelectedOrder(null);
    setStatusOrder(null);
    setSuccess("");
    setUpdateError("");
    setRefreshKey((previous) => previous + 1);
  }

  // ==========================================
  // OPEN STATUS UPDATE MODAL
  // ==========================================

  function openStatusModal(order) {
    const allowed = getAllowedStatuses(order);

    if (allowed.length === 0 || updating) return;

    setSelectedOrder(null);
    setStatusOrder(order);
    setNewStatus(allowed[0]);
    setUpdateError("");
    setSuccess("");
  }

  function closeStatusModal() {
    if (updating) return;

    setStatusOrder(null);
    setNewStatus("");
    setUpdateError("");
  }

  // ==========================================
  // UPDATE ORDER STATUS API
  // ==========================================

  async function handleUpdateStatus(event) {
    event.preventDefault();

    if (updating || !statusOrder || !newStatus) {
      return;
    }

    if (!authorization || user?.role !== "ADMIN") {
      setUpdateError(
        "Administrator access required."
      );
      return;
    }

    if (
      !getAllowedStatuses(statusOrder).includes(
        newStatus
      )
    ) {
      setUpdateError("Invalid status transition.");
      return;
    }

    if (newStatus === "CANCELLED") {
      const confirmed = window.confirm(
        `Cancel Order #${statusOrder.id}?\n\n` +
          "Purchased quantities will be restored " +
          "to product inventory.\n\n" +
          "This action cannot be reversed."
      );

      if (!confirmed) return;
    }

    setUpdating(true);
    setUpdateError("");
    setSuccess("");

    try {
      const response = await fetch(
        `${API}/${statusOrder.id}/status`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: authorization,
          },
          body: JSON.stringify({
            orderStatus: newStatus,
          }),
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (response.status === 401) {
        throw new Error(
          "Please sign in again."
        );
      }

      if (response.status === 403) {
        throw new Error(
          "Administrator permission required."
        );
      }

      if (response.status === 404) {
        throw new Error("Order not found.");
      }

      if (response.status === 409) {
        throw new Error(
          data?.message ||
            "Status update rejected. Refresh orders " +
              "and check the current status or inventory."
        );
      }

      if (!response.ok) {
        throw new Error(
          data?.message ||
            "Unable to update order status."
        );
      }

      if (
        !data ||
        data.id !== statusOrder.id ||
        data.orderStatus !== newStatus
      ) {
        throw new Error(
          "Unexpected response. Refresh orders " +
            "to verify the saved status."
        );
      }

      // Immediately update the order list

      setOrders((previousOrders) =>
        previousOrders.map((order) =>
          order.id === data.id ? data : order
        )
      );

      setSuccess(
        newStatus === "CANCELLED"
          ? `Order #${data.id} cancelled successfully. ` +
              "Product stock has been restored."
          : `Order #${data.id} updated to ` +
              `${statusLabel(data.orderStatus)} successfully.`
      );

      setStatusOrder(null);
      setNewStatus("");

      // Reload latest database records

      setRefreshKey((previous) => previous + 1);
    } catch (err) {
      setUpdateError(
        err instanceof TypeError
          ? "Connection failed. Close this window and " +
              "refresh orders to verify the status before retrying."
          : err.message
      );
    } finally {
      setUpdating(false);
    }
  }

  // ==========================================
  // STATUS BADGE
  // ==========================================

  function renderStatus(status) {
    return (
      <span
        className={`ao-status ${
          (status || "unknown").toLowerCase()
        }`}
      >
        {statusLabel(status)}
      </span>
    );
  }

  // ==========================================
  // ACCESS PROTECTION
  // ==========================================

  if (!authorization || user?.role !== "ADMIN") {
    return (
      <div className="ao-page">
        <div className="ao-error">
          Administrator access required.
        </div>
      </div>
    );
  }

  // ==========================================
  // ADMIN ORDERS UI
  // ==========================================

  return (
    <div className="ao-page">

      {/* PAGE HEADER */}

      <div className="ao-header">
        <div>
          <h1>Order Management</h1>
          <p>
            Manage customer orders, delivery status
            and payments.
          </p>
        </div>

        <button
          type="button"
          className="ao-refresh-btn"
          onClick={refreshOrders}
          disabled={loading || updating}
        >
          ↻ Refresh Orders
        </button>
      </div>

      {/* SUCCESS MESSAGE */}

      {success && (
        <div className="ao-success" role="status">
          <span>✓ {success}</span>

          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Dismiss message"
          >
            ×
          </button>
        </div>
      )}

      {/* ORDER STATISTICS */}

      <div className="ao-stats">

        <div className="ao-stat-card">
          <span>Total Orders</span>
          <h2>{totalOrders}</h2>
        </div>

        <div className="ao-stat-card">
          <span>Pending Orders</span>
          <h2>{pendingOrders}</h2>
        </div>

        <div className="ao-stat-card">
          <span>Shipped Orders</span>
          <h2>{shippedOrders}</h2>
        </div>

        <div className="ao-stat-card">
          <span>Delivered Orders</span>
          <h2>{deliveredOrders}</h2>
        </div>

        <div className="ao-stat-card">
          <span>Cancelled Orders</span>
          <h2>{cancelledOrders}</h2>
        </div>

        <div className="ao-stat-card">
          <span>Total Order Value</span>
          <h2>{formatPrice(totalOrderValue)}</h2>
        </div>

      </div>

      {/* ALL CUSTOMER ORDERS */}

      <section className="ao-orders-section">

        <div className="ao-section-header">
          <h2>All Customer Orders</h2>

          <p>
            Showing {filteredOrders.length} of{" "}
            {orders.length} orders
          </p>
        </div>

        {/* FILTERS */}

        <div className="ao-filters">

          <input
            type="search"
            placeholder="Search ID, name, email or phone..."
            aria-label="Search orders"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />

          <select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(event.target.value)
            }
          >
            <option value="ALL">All Statuses</option>

            {availableOrderStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by payment status"
            value={paymentFilter}
            onChange={(event) =>
              setPaymentFilter(event.target.value)
            }
          >
            <option value="ALL">All Payments</option>

            {availablePaymentStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort orders"
            value={sort}
            onChange={(event) =>
              setSort(event.target.value)
            }
          >
            <option value="newest">
              Newest First
            </option>

            <option value="oldest">
              Oldest First
            </option>

            <option value="highest">
              Highest Amount
            </option>

            <option value="lowest">
              Lowest Amount
            </option>
          </select>

          <button
            type="button"
            className="ao-reset-btn"
            onClick={resetFilters}
          >
            Reset
          </button>

        </div>

        {/* LOADING AND ERROR */}

        {loading ? (
          <div className="ao-loading">
            Loading customer orders...
          </div>
        ) : error ? (
          <div className="ao-error" role="alert">
            <p>{error}</p>

            <button
              type="button"
              onClick={refreshOrders}
            >
              Try Again
            </button>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="ao-empty">
            <h3>No orders found</h3>
            <p>Try changing your search or filters.</p>
          </div>
        ) : (

          /* ORDER TABLE */

          <div className="ao-table-wrapper">

            <table className="ao-table">

              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Order Date</th>
                  <th>Items</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Order Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>

                {filteredOrders.map((order) => {

                  const canUpdate =
                    getAllowedStatuses(order).length > 0;

                  const itemCount = (
                    order.items || []
                  ).reduce(
                    (total, item) =>
                      total + Number(item.quantity || 0),
                    0
                  );

                  return (
                    <tr key={order.id}>

                      <td>
                        <strong>#{order.id}</strong>
                      </td>

                      <td>
                        <div className="ao-customer">
                          <strong>
                            {order.customerName}
                          </strong>
                          <small>{order.email}</small>
                          <small>{order.phone}</small>
                        </div>
                      </td>

                      <td>
                        {formatDate(order.orderDate)}
                      </td>

                      <td>{itemCount}</td>

                      <td>
                        <strong>
                          {formatPrice(order.totalAmount)}
                        </strong>
                      </td>

                      <td>
                        <div className="ao-payment">
                          <span>
                            {paymentLabel(
                              order.paymentMethod
                            )}
                          </span>

                          {renderStatus(
                            order.paymentStatus
                          )}
                        </div>
                      </td>

                      <td>
                        {renderStatus(order.orderStatus)}
                      </td>

                      <td>
                        <div className="ao-action-buttons">

                          <button
                            type="button"
                            className="ao-view-btn"
                            onClick={() =>
                              setSelectedOrder(order)
                            }
                          >
                            View Details
                          </button>

                          <button
                            type="button"
                            className="ao-update-btn"
                            disabled={!canUpdate || updating}
                            onClick={() =>
                              openStatusModal(order)
                            }
                          >
                            {canUpdate
                              ? "Update Status"
                              : "Finalized"}
                          </button>

                        </div>
                      </td>

                    </tr>
                  );
                })}

              </tbody>

            </table>

          </div>
        )}

      </section>

      {/* ORDER DETAILS MODAL */}

      {selectedOrder && (
        <div
          className="ao-modal-overlay"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            className="ao-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Order details"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <div className="ao-modal-header">
              <div>
                <h2>Order #{selectedOrder.id}</h2>
                <p>
                  {formatDate(selectedOrder.orderDate)}
                </p>
              </div>

              <button
                type="button"
                className="ao-close-btn"
                aria-label="Close order details"
                onClick={() =>
                  setSelectedOrder(null)
                }
              >
                ×
              </button>
            </div>

            <div className="ao-modal-body">

              <div className="ao-detail-section">
                <h3>Customer Information</h3>

                <p>
                  <strong>Name:</strong>{" "}
                  {selectedOrder.customerName}
                </p>

                <p>
                  <strong>Email:</strong>{" "}
                  {selectedOrder.email}
                </p>

                <p>
                  <strong>Phone:</strong>{" "}
                  {selectedOrder.phone}
                </p>
              </div>

              <div className="ao-detail-section">
                <h3>Delivery Address</h3>

                <p>{selectedOrder.address}</p>

                <p>
                  {selectedOrder.city},{" "}
                  {selectedOrder.state} -{" "}
                  {selectedOrder.pincode}
                </p>

                <p>{selectedOrder.country}</p>
              </div>

              <div className="ao-detail-section">
                <h3>Ordered Products</h3>

                {(selectedOrder.items || []).map(
                  (item, index) => (
                    <div
                      className="ao-order-item"
                      key={item.id ?? index}
                    >

                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                      />

                      <div>
                        <small>{item.category}</small>
                        <h4>{item.productName}</h4>

                        <p>
                          Unit Price:{" "}
                          {formatPrice(item.price)}
                        </p>

                        <p>
                          Quantity: {item.quantity}
                        </p>
                      </div>

                      <strong>
                        {formatPrice(item.subtotal)}
                      </strong>

                    </div>
                  )
                )}
              </div>

              <div className="ao-detail-section">
                <h3>Payment and Order Status</h3>

                <p>
                  <strong>Payment Method:</strong>{" "}
                  {paymentLabel(
                    selectedOrder.paymentMethod
                  )}
                </p>

                <p>
                  <strong>Payment Status:</strong>{" "}
                  {renderStatus(
                    selectedOrder.paymentStatus
                  )}
                </p>

                <p>
                  <strong>Order Status:</strong>{" "}
                  {renderStatus(
                    selectedOrder.orderStatus
                  )}
                </p>
              </div>

              <div className="ao-order-total">
                <span>Total Amount</span>

                <strong>
                  {formatPrice(
                    selectedOrder.totalAmount
                  )}
                </strong>
              </div>

              <div className="ao-detail-actions">

                <button
                  type="button"
                  className="ao-view-btn"
                  onClick={() =>
                    setSelectedOrder(null)
                  }
                >
                  Close Order Details
                </button>

                {getAllowedStatuses(selectedOrder)
                  .length > 0 && (
                  <button
                    type="button"
                    className="ao-update-btn"
                    onClick={() =>
                      openStatusModal(selectedOrder)
                    }
                  >
                    Update Status
                  </button>
                )}

              </div>

            </div>
          </div>
        </div>
      )}

      {/* UPDATE STATUS MODAL */}

      {statusOrder && (
        <div
          className="ao-modal-overlay"
          onClick={closeStatusModal}
        >

          <div
            className="ao-status-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ao-update-title"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <div className="ao-modal-header">
              <div>
                <h2 id="ao-update-title">
                  Update Order Status
                </h2>

                <p>Order #{statusOrder.id}</p>
              </div>

              <button
                type="button"
                className="ao-close-btn"
                aria-label="Close status update"
                onClick={closeStatusModal}
                disabled={updating}
              >
                ×
              </button>
            </div>

            <form
              className="ao-status-form"
              onSubmit={handleUpdateStatus}
            >

              <div className="ao-status-summary">

                <p>
                  <strong>Customer:</strong>{" "}
                  {statusOrder.customerName}
                </p>

                <p>
                  <strong>Order Amount:</strong>{" "}
                  {formatPrice(
                    statusOrder.totalAmount
                  )}
                </p>

                <p>
                  <strong>Payment Method:</strong>{" "}
                  {paymentLabel(
                    statusOrder.paymentMethod
                  )}
                </p>

                <p>
                  <strong>Payment Status:</strong>{" "}
                  {renderStatus(
                    statusOrder.paymentStatus
                  )}
                </p>

              </div>

              <div className="ao-status-field">
                <label>Current Order Status</label>

                {renderStatus(
                  statusOrder.orderStatus
                )}
              </div>

              <div className="ao-status-field">

                <label htmlFor="ao-new-status">
                  Select New Status
                </label>

                <select
                  id="ao-new-status"
                  value={newStatus}
                  onChange={(event) =>
                    setNewStatus(event.target.value)
                  }
                  disabled={updating}
                  required
                >

                  {getAllowedStatuses(statusOrder).map(
                    (status) => (
                      <option
                        key={status}
                        value={status}
                      >
                        {statusLabel(status)}
                      </option>
                    )
                  )}

                </select>

              </div>

              {newStatus === "CANCELLED" && (
                <div className="ao-cancel-warning">
                  <strong>Cancellation Warning</strong>

                  <p>
                    Cancelling this order will restore
                    the purchased product quantities
                    to inventory.
                  </p>

                  <p>
                    This action cannot be reversed.
                  </p>
                </div>
              )}

              {newStatus === "DELIVERED" && (
                <div className="ao-delivery-note">
                  Marking this order as delivered
                  finalizes its delivery status.
                  Payment status will remain unchanged.
                </div>
              )}

              {updateError && (
                <div
                  className="ao-error"
                  role="alert"
                >
                  {updateError}
                </div>
              )}

              <div className="ao-status-actions">

                <button
                  type="button"
                  className="ao-back-btn"
                  onClick={closeStatusModal}
                  disabled={updating}
                >
                  Go Back
                </button>

                <button
                  type="submit"
                  className={
                    newStatus === "CANCELLED"
                      ? "ao-cancel-order-btn"
                      : "ao-update-btn"
                  }
                  disabled={updating || !newStatus}
                >
                  {updating
                    ? "Updating..."
                    : newStatus === "CANCELLED"
                    ? "Cancel Order"
                    : "Update Status"}
                </button>

              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}

export default AdminOrders;
