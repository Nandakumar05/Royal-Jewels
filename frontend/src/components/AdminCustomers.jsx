
import { API_BASE_URL } from "../api";
import { useEffect, useState } from "react";
import "./AdminCustomers.css";

const API = `${API_BASE_URL}/api/admin/customers`;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const formatPrice = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));
};

const formatDate = (date) => {
  if (!date) return "No orders yet";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Unavailable";
  }

  return parsedDate.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const statusLabel = (status) => {
  return String(status || "UNKNOWN").replaceAll("_", " ");
};

const statusClass = (status) => {
  return String(status || "unknown")
    .toLowerCase()
    .replaceAll("_", "-");
};

const getInitials = (name) => {
  return (
    String(name || "Customer")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => word.charAt(0).toUpperCase())
      .join("") || "C"
  );
};

const fetchData = async (url, authorization, signal) => {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: authorization,
    },
    signal,
  });

  if (response.status === 401) {
    throw new Error(
      "Authentication required. Please sign in again."
    );
  }

  if (response.status === 403) {
    throw new Error("Administrator access required.");
  }

  if (response.status === 404) {
    throw new Error("Customer not found.");
  }

  if (!response.ok) {
    throw new Error("Unable to retrieve customer information.");
  }

  return response.json();
};

// ==========================================
// ADMIN CUSTOMERS COMPONENT
// ==========================================

function AdminCustomers({ user, authorization }) {
  const [customers, setCustomers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [customerFilter, setCustomerFilter] =
    useState("all");

  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedCustomerId, setSelectedCustomerId] =
    useState(null);

  const [selectedCustomer, setSelectedCustomer] =
    useState(null);

  const [customerOrders, setCustomerOrders] =
    useState([]);

  const [detailsLoading, setDetailsLoading] =
    useState(false);

  const [detailsError, setDetailsError] =
    useState("");

  const [activeTab, setActiveTab] =
    useState("overview");

  const isAdmin =
    user?.role === "ADMIN" && Boolean(authorization);

  // ==========================================
  // LOAD ALL CUSTOMERS
  // ==========================================

  useEffect(() => {
    if (!isAdmin) {
      setCustomers([]);
      setError("Administrator access required.");
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const loadCustomers = async () => {
      setLoading(true);
      setError("");

      try {
        const data = await fetchData(
          API,
          authorization,
          controller.signal
        );

        if (!Array.isArray(data)) {
          throw new Error("Invalid customer response.");
        }

        if (!controller.signal.aborted) {
          setCustomers(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setCustomers([]);
          setError(
            err instanceof TypeError
              ? "Cannot connect to the backend server."
              : err.message
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadCustomers();

    return () => controller.abort();
  }, [isAdmin, authorization, refreshKey]);

  // ==========================================
  // LOAD INDIVIDUAL CUSTOMER DETAILS
  // ==========================================

  useEffect(() => {
    if (!selectedCustomerId || !isAdmin) {
      return;
    }

    const controller = new AbortController();

    const loadCustomerDetails = async () => {
      setDetailsLoading(true);
      setDetailsError("");
      setSelectedCustomer(null);
      setCustomerOrders([]);

      try {
        const [customer, orders] = await Promise.all([
          fetchData(
            `${API}/${selectedCustomerId}`,
            authorization,
            controller.signal
          ),
          fetchData(
            `${API}/${selectedCustomerId}/orders`,
            authorization,
            controller.signal
          ),
        ]);

        if (
          !customer ||
          Number(customer.id) !==
            Number(selectedCustomerId) ||
          !Array.isArray(orders)
        ) {
          throw new Error(
            "Invalid customer details response."
          );
        }

        if (!controller.signal.aborted) {
          setSelectedCustomer(customer);
          setCustomerOrders(orders);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setDetailsError(
            err instanceof TypeError
              ? "Cannot connect to the backend server."
              : err.message
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setDetailsLoading(false);
        }
      }
    };

    loadCustomerDetails();

    return () => controller.abort();
  }, [selectedCustomerId, isAdmin, authorization]);

  // ==========================================
  // CLOSE MODAL USING ESCAPE KEY
  // ==========================================

  useEffect(() => {
    if (!selectedCustomerId) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setSelectedCustomerId(null);
        setSelectedCustomer(null);
        setCustomerOrders([]);
        setDetailsError("");
        setDetailsLoading(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [selectedCustomerId]);

  // ==========================================
  // DASHBOARD STATISTICS
  // ==========================================

  const totalCustomers = customers.length;

  const customersWithOrders = customers.filter(
    (customer) => Number(customer.totalOrders) > 0
  ).length;

  const customersWithoutOrders =
    totalCustomers - customersWithOrders;

  const totalOrders = customers.reduce(
    (sum, customer) =>
      sum + Number(customer.totalOrders || 0),
    0
  );

  const totalOrderValue = customers.reduce(
    (sum, customer) =>
      sum + Number(customer.totalOrderValue || 0),
    0
  );

  const totalPaidAmount = customers.reduce(
    (sum, customer) =>
      sum + Number(customer.totalSpent || 0),
    0
  );

  // ==========================================
  // SEARCH, FILTER AND SORT
  // ==========================================

  const filteredCustomers = customers
    .filter((customer) => {
      const keyword = search.trim().toLowerCase();

      const matchesSearch =
        String(customer.id).includes(keyword) ||
        String(customer.name || "")
          .toLowerCase()
          .includes(keyword) ||
        String(customer.email || "")
          .toLowerCase()
          .includes(keyword);

      let matchesFilter = true;

      if (customerFilter === "with-orders") {
        matchesFilter =
          Number(customer.totalOrders) > 0;
      }

      if (customerFilter === "without-orders") {
        matchesFilter =
          Number(customer.totalOrders) === 0;
      }

      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      switch (sort) {
        case "oldest":
          return Number(a.id) - Number(b.id);

        case "name":
          return String(a.name || "").localeCompare(
            String(b.name || "")
          );

        case "most-orders":
          return (
            Number(b.totalOrders || 0) -
            Number(a.totalOrders || 0)
          );

        case "highest-value":
          return (
            Number(b.totalOrderValue || 0) -
            Number(a.totalOrderValue || 0)
          );

        case "highest-paid":
          return (
            Number(b.totalSpent || 0) -
            Number(a.totalSpent || 0)
          );

        default:
          return Number(b.id) - Number(a.id);
      }
    });

  // ==========================================
  // EVENT HANDLERS
  // ==========================================

  const resetFilters = () => {
    setSearch("");
    setSort("newest");
    setCustomerFilter("all");
  };

  const closeCustomerDetails = () => {
    setSelectedCustomerId(null);
    setSelectedCustomer(null);
    setCustomerOrders([]);
    setDetailsError("");
    setDetailsLoading(false);
    setActiveTab("overview");
  };

  const refreshCustomers = () => {
    closeCustomerDetails();
    setRefreshKey((previous) => previous + 1);
  };

  const openCustomerDetails = (
    customerId,
    tab = "overview"
  ) => {
    setSelectedCustomer(null);
    setCustomerOrders([]);
    setDetailsError("");
    setDetailsLoading(true);
    setActiveTab(tab);
    setSelectedCustomerId(customerId);
  };

  // ==========================================
  // ADMIN ACCESS PROTECTION
  // ==========================================

  if (!isAdmin) {
    return (
      <div className="ac-access-denied">
        <h2>Access Denied</h2>
        <p>
          Only administrators can access customer
          management.
        </p>
      </div>
    );
  }

  // ==========================================
  // MAIN CUSTOMER DASHBOARD
  // ==========================================

  return (
    <div className="ac-page" id="admin-customers">

      {/* PAGE HEADER */}

      <div className="ac-header">
        <div>
          <span className="ac-eyebrow">
            ROYAL JEWELS ADMINISTRATION
          </span>

          <h1>Customer Management</h1>

          <p>
            Manage customer information, order history
            and purchase statistics.
          </p>
        </div>

        <button
          type="button"
          className="ac-refresh-btn"
          onClick={refreshCustomers}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh"}
        </button>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div className="ac-error" role="alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={refreshCustomers}
          >
            Try Again
          </button>
        </div>
      )}

      {/* STATISTICS CARDS */}

      <div className="ac-stats-grid">

        <div className="ac-stat-card">
          <div className="ac-stat-icon">👥</div>
          <span>Total Customers</span>
          <h2>{totalCustomers}</h2>
          <small>Registered customer accounts</small>
        </div>

        <div className="ac-stat-card">
          <div className="ac-stat-icon">🛍</div>
          <span>Customers With Orders</span>
          <h2>{customersWithOrders}</h2>
          <small>Customers who placed orders</small>
        </div>

        <div className="ac-stat-card">
          <div className="ac-stat-icon">👤</div>
          <span>Customers Without Orders</span>
          <h2>{customersWithoutOrders}</h2>
          <small>No orders placed yet</small>
        </div>

        <div className="ac-stat-card">
          <div className="ac-stat-icon">📦</div>
          <span>Total Orders</span>
          <h2>{totalOrders}</h2>
          <small>All customer orders</small>
        </div>

        <div className="ac-stat-card">
          <div className="ac-stat-icon">💎</div>
          <span>Total Order Value</span>
          <h2>{formatPrice(totalOrderValue)}</h2>
          <small>Excluding cancelled orders</small>
        </div>

        <div className="ac-stat-card">
          <div className="ac-stat-icon">₹</div>
          <span>Total Paid Amount</span>
          <h2>{formatPrice(totalPaidAmount)}</h2>
          <small>Recorded paid orders</small>
        </div>

      </div>

      {/* SEARCH AND FILTERS */}

      <div className="ac-filter-panel">

        <div className="ac-filter-group">
          <label htmlFor="ac-search">
            Search Customers
          </label>

          <input
            id="ac-search"
            type="search"
            placeholder="Search name, email or ID..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </div>

        <div className="ac-filter-group">
          <label htmlFor="ac-customer-filter">
            Customer Type
          </label>

          <select
            id="ac-customer-filter"
            value={customerFilter}
            onChange={(event) =>
              setCustomerFilter(event.target.value)
            }
          >
            <option value="all">
              All Customers
            </option>

            <option value="with-orders">
              With Orders
            </option>

            <option value="without-orders">
              Without Orders
            </option>
          </select>
        </div>

        <div className="ac-filter-group">
          <label htmlFor="ac-sort">Sort By</label>

          <select
            id="ac-sort"
            value={sort}
            onChange={(event) =>
              setSort(event.target.value)
            }
          >
            <option value="newest">
              Newest Customer
            </option>

            <option value="oldest">
              Oldest Customer
            </option>

            <option value="name">
              Name A–Z
            </option>

            <option value="most-orders">
              Most Orders
            </option>

            <option value="highest-value">
              Highest Order Value
            </option>

            <option value="highest-paid">
              Highest Paid Amount
            </option>
          </select>
        </div>

        <button
          type="button"
          className="ac-reset-btn"
          onClick={resetFilters}
        >
          Reset Filters
        </button>

      </div>

      {/* CUSTOMER TABLE */}

      <section className="ac-table-section">

        <div className="ac-section-header">
          <div>
            <h2>Registered Customers</h2>

            <p>
              Showing {filteredCustomers.length} of{" "}
              {totalCustomers} customers
            </p>
          </div>
        </div>

        {loading ? (
          <div className="ac-loading">
            <div className="ac-spinner"></div>
            <p>Loading customers...</p>
          </div>
        ) : error ? (
          <div className="ac-empty">
            <h3>Unable to load customers</h3>
            <p>Please refresh and try again.</p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="ac-empty">
            <span>👥</span>
            <h3>No customers found</h3>
            <p>
              Try changing your search or filter
              options.
            </p>

            <button
              type="button"
              className="ac-reset-btn"
              onClick={resetFilters}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="ac-table-wrapper">

            <table className="ac-table">

              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Total Orders</th>
                  <th>Pending</th>
                  <th>Delivered</th>
                  <th>Cancelled</th>
                  <th>Order Value</th>
                  <th>Paid Amount</th>
                  <th>Last Order</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => (
                  <tr key={customer.id}>

                    <td>#{customer.id}</td>

                    <td>
                      <div className="ac-customer-cell">

                        <div className="ac-avatar">
                          {getInitials(customer.name)}
                        </div>

                        <div className="ac-customer-info">
                          <strong>{customer.name}</strong>
                          <small>{customer.email}</small>
                        </div>

                      </div>
                    </td>

                    <td>
                      <strong>
                        {customer.totalOrders}
                      </strong>
                    </td>

                    <td>
                      <span className="ac-count ac-pending">
                        {customer.pendingOrders}
                      </span>
                    </td>

                    <td>
                      <span className="ac-count ac-delivered">
                        {customer.deliveredOrders}
                      </span>
                    </td>

                    <td>
                      <span className="ac-count ac-cancelled">
                        {customer.cancelledOrders}
                      </span>
                    </td>

                    <td className="ac-price">
                      {formatPrice(
                        customer.totalOrderValue
                      )}
                    </td>

                    <td className="ac-paid-price">
                      {formatPrice(customer.totalSpent)}
                    </td>

                    <td className="ac-date">
                      {formatDate(
                        customer.lastOrderDate
                      )}
                    </td>

                    <td>
                      <div className="ac-actions">

                        <button
                          type="button"
                          className="ac-view-btn"
                          onClick={() =>
                            openCustomerDetails(
                              customer.id,
                              "overview"
                            )
                          }
                        >
                          View Details
                        </button>

                        <button
                          type="button"
                          className="ac-orders-btn"
                          onClick={() =>
                            openCustomerDetails(
                              customer.id,
                              "orders"
                            )
                          }
                        >
                          View Orders
                        </button>

                      </div>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>

          </div>
        )}

      </section>

      {/* CUSTOMER DETAILS MODAL */}

      {selectedCustomerId !== null && (
        <div
          className="ac-modal-overlay"
          onClick={closeCustomerDetails}
        >

          <div
            className="ac-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ac-modal-title"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <div className="ac-modal-header">

              <div>
                <span className="ac-eyebrow">
                  CUSTOMER PROFILE
                </span>

                <h2 id="ac-modal-title">
                  Customer #{selectedCustomerId}
                </h2>
              </div>

              <button
                type="button"
                className="ac-close-btn"
                aria-label="Close customer details"
                onClick={closeCustomerDetails}
              >
                ×
              </button>

            </div>

            {detailsLoading ? (
              <div className="ac-loading">
                <div className="ac-spinner"></div>
                <p>Loading customer details...</p>
              </div>
            ) : detailsError ? (
              <div className="ac-error" role="alert">
                {detailsError}
              </div>
            ) : selectedCustomer ? (
              <>

                {/* CUSTOMER PROFILE */}

                <div className="ac-profile">

                  <div className="ac-profile-avatar">
                    {getInitials(
                      selectedCustomer.name
                    )}
                  </div>

                  <div className="ac-profile-info">
                    <h2>{selectedCustomer.name}</h2>

                    <p>{selectedCustomer.email}</p>

                    <span className="ac-role">
                      {selectedCustomer.role}
                    </span>
                  </div>

                </div>

                {/* MODAL TABS */}

                <div
                  className="ac-tabs"
                  aria-label="Customer sections"
                >

                  <button
                    type="button"
                    className={
                      activeTab === "overview"
                        ? "ac-tab active"
                        : "ac-tab"
                    }
                    aria-pressed={
                      activeTab === "overview"
                    }
                    onClick={() =>
                      setActiveTab("overview")
                    }
                  >
                    Overview
                  </button>

                  <button
                    type="button"
                    className={
                      activeTab === "orders"
                        ? "ac-tab active"
                        : "ac-tab"
                    }
                    aria-pressed={
                      activeTab === "orders"
                    }
                    onClick={() =>
                      setActiveTab("orders")
                    }
                  >
                    Order History (
                    {customerOrders.length})
                  </button>

                </div>

                {/* OVERVIEW TAB */}

                {activeTab === "overview" && (
                  <div className="ac-overview">

                    <div className="ac-detail-grid">

                      <div className="ac-detail-card">
                        <span>Total Orders</span>
                        <h3>
                          {selectedCustomer.totalOrders}
                        </h3>
                      </div>

                      <div className="ac-detail-card">
                        <span>Pending Orders</span>
                        <h3 className="ac-text-pending">
                          {selectedCustomer.pendingOrders}
                        </h3>
                      </div>

                      <div className="ac-detail-card">
                        <span>Delivered Orders</span>
                        <h3 className="ac-text-success">
                          {selectedCustomer.deliveredOrders}
                        </h3>
                      </div>

                      <div className="ac-detail-card">
                        <span>Cancelled Orders</span>
                        <h3 className="ac-text-danger">
                          {selectedCustomer.cancelledOrders}
                        </h3>
                      </div>

                      <div className="ac-detail-card">
                        <span>Total Order Value</span>
                        <h3>
                          {formatPrice(
                            selectedCustomer.totalOrderValue
                          )}
                        </h3>
                      </div>

                      <div className="ac-detail-card">
                        <span>Total Paid Amount</span>
                        <h3 className="ac-text-success">
                          {formatPrice(
                            selectedCustomer.totalSpent
                          )}
                        </h3>
                      </div>

                    </div>

                    <div className="ac-information">

                      <h3>Customer Information</h3>

                      <div className="ac-info-row">
                        <span>Customer ID</span>
                        <strong>
                          #{selectedCustomer.id}
                        </strong>
                      </div>

                      <div className="ac-info-row">
                        <span>Full Name</span>
                        <strong>
                          {selectedCustomer.name}
                        </strong>
                      </div>

                      <div className="ac-info-row">
                        <span>Email Address</span>
                        <strong>
                          {selectedCustomer.email}
                        </strong>
                      </div>

                      <div className="ac-info-row">
                        <span>Account Role</span>
                        <strong>
                          {selectedCustomer.role}
                        </strong>
                      </div>

                      <div className="ac-info-row">
                        <span>Last Order</span>
                        <strong>
                          {formatDate(
                            selectedCustomer.lastOrderDate
                          )}
                        </strong>
                      </div>

                    </div>

                  </div>
                )}

                {/* ORDER HISTORY TAB */}

                {activeTab === "orders" && (
                  <div className="ac-order-history">

                    {customerOrders.length === 0 ? (
                      <div className="ac-empty">
                        <span>📦</span>
                        <h3>No Orders Yet</h3>
                        <p>
                          This customer has not placed
                          any orders.
                        </p>
                      </div>
                    ) : (
                      customerOrders.map((order) => (
                        <div
                          className="ac-order-card"
                          key={order.id}
                        >

                          <div className="ac-order-header">

                            <div>
                              <h3>Order #{order.id}</h3>
                              <small>
                                {formatDate(order.orderDate)}
                              </small>
                            </div>

                            <span
                              className={`ac-status ac-status-${statusClass(
                                order.orderStatus
                              )}`}
                            >
                              {statusLabel(
                                order.orderStatus
                              )}
                            </span>

                          </div>

                          {/* ORDER ITEMS */}

                          <div className="ac-order-items">

                            {(order.items || []).map(
                              (item, index) => (
                                <div
                                  className="ac-order-item"
                                  key={item.id ?? index}
                                >

                                  {item.imageUrl && (
                                    <img
                                      src={item.imageUrl}
                                      alt={
                                        item.productName ||
                                        "Jewellery"
                                      }
                                      loading="lazy"
                                      onError={(event) => {
                                        event.currentTarget.hidden =
                                          true;
                                      }}
                                    />
                                  )}

                                  <div className="ac-item-info">
                                    <strong>
                                      {item.productName}
                                    </strong>

                                    <small>
                                      {item.category}
                                    </small>

                                    <small>
                                      Qty: {item.quantity}
                                    </small>

                                    <small>
                                      {formatPrice(
                                        item.price
                                      )}{" "}
                                      per item
                                    </small>
                                  </div>

                                  <strong className="ac-price">
                                    {formatPrice(
                                      item.subtotal
                                    )}
                                  </strong>

                                </div>
                              )
                            )}

                          </div>

                          {/* PAYMENT INFORMATION */}

                          <div className="ac-order-payment">

                            <div>
                              <span>Payment Method</span>
                              <strong>
                                {order.paymentMethod ===
                                "COD"
                                  ? "Cash on Delivery"
                                  : statusLabel(
                                      order.paymentMethod
                                    )}
                              </strong>
                            </div>

                            <div>
                              <span>Payment Status</span>

                              <strong
                                className={`ac-status ac-status-${statusClass(
                                  order.paymentStatus
                                )}`}
                              >
                                {statusLabel(
                                  order.paymentStatus
                                )}
                              </strong>
                            </div>

                            <div>
                              <span>Order Total</span>
                              <strong className="ac-price">
                                {formatPrice(
                                  order.totalAmount
                                )}
                              </strong>
                            </div>

                          </div>

                          {/* DELIVERY ADDRESS */}

                          <div className="ac-order-address">

                            <h4>Delivery Address</h4>

                            <p>{order.customerName}</p>

                            <p>
                              {[
                                order.address,
                                order.city,
                                order.state,
                                order.pincode,
                                order.country,
                              ]
                                .filter(Boolean)
                                .join(", ")}
                            </p>

                            <p>Phone: {order.phone}</p>

                          </div>

                        </div>
                      ))
                    )}

                  </div>
                )}

              </>
            ) : null}

            {/* MODAL FOOTER */}

            <div className="ac-modal-footer">
              <button
                type="button"
                className="ac-close-action"
                onClick={closeCustomerDetails}
              >
                Close
              </button>
            </div>

          </div>

        </div>
      )}

      {/* PAGE FOOTER */}

      <div className="ac-footer">
        Royal Jewels © {new Date().getFullYear()} |
        Customer Management
      </div>

    </div>
  );
}

export default AdminCustomers;
