
import { API_BASE_URL } from "../api";
import AdminReports from "./AdminReports";
import AdminCustomers from "./AdminCustomers";
import AdminOrders from "./AdminOrders";
import { useState, useEffect, useCallback } from "react";
import "./AdminDashboard.css";

const API = `${API_BASE_URL}/api/products`;

const emptyProduct = {
  name: "",
  category: "Gold",
  description: "",
  price: "",
  stock: "",
  imageUrl: "",
  imageUrls: [],
};

function AdminDashboard({ user, authorization, onClose }) {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ ...emptyProduct });
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  
  const [activeSection, setActiveSection] = useState("products");
  const [navigationTarget, setNavigationTarget] = useState(null);

  const loadProducts = useCallback(async () => {
    try {
      const response = await fetch(API);

      if (!response.ok) {
        throw new Error("Failed to load products");
      }

      setProducts(await response.json());
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Navigate to an existing product dashboard section after rendering it.
  const navigateProducts = (event, sectionId) => {
    event.preventDefault();
    setActiveSection("products");
    setNavigationTarget(sectionId);
  };

  useEffect(() => {
    if (activeSection === "products" && navigationTarget) {
      document.getElementById(navigationTarget)?.scrollIntoView({ block: "start" });
      setNavigationTarget(null);
    }
  }, [activeSection, navigationTarget]);

  const handleChange = (e) => {
    setForm(previous => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  const resetForm = () => {
    setForm({ ...emptyProduct });
    setEditingId(null);
    setShowForm(false);
  };

  const addProduct = () => {
    setForm({ ...emptyProduct });
    setEditingId(null);
    setShowForm(true);
    setError("");
    setMessage("");
  };

  const editProduct = (product) => {
    setForm({
      name: product.name,
      category: product.category,
      description: product.description,
      price: product.price,
      stock: product.stock,
      imageUrl: product.imageUrl,
      imageUrls: product.imageUrls || [],
    });

    setEditingId(product.id);
    setShowForm(true);
    setError("");
    setMessage("");
  };

  const [uploading, setUploading] = useState(false);
  const uploadImages = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (files.length + form.imageUrls.length + (form.imageUrl ? 1 : 0) > 7) { setError("Maximum seven images total"); return; }
    setUploading(true); setError("");
    try {
      for (const file of files) {
        if (file.size > 5 * 1024 * 1024) throw new Error("Maximum 5 MB per image");
        const body = new FormData(); body.append("file", file);
        const res = await fetch(`${API}/images`, {method:"POST", headers:{Authorization:authorization}, body});
        if (!res.ok) throw new Error(`Upload failed (${res.status}). Use JPEG or PNG.`);
        const {url} = await res.json();
        setForm(old => old.imageUrl ? {...old,imageUrls:[...old.imageUrls,url]} : {...old,imageUrl:url});
      }
    } catch (err) {setError(err.message);} finally {setUploading(false);}
  };
  const saveProduct = async (e) => {
    e.preventDefault();
    if (uploading) return;
    setError("");
    setMessage("");
    setSaving(true);

    try {
      const response = await fetch(
        editingId ? `${API}/${editingId}` : API,
        {
          method: editingId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: authorization,
          },
          body: JSON.stringify({
            ...form,
            price: Number(form.price),
            stock: Number(form.stock),
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          `Unable to save product (${response.status})`
        );
      }

      setMessage(
        editingId
          ? "Product updated successfully!"
          : "Product added successfully!"
      );

      resetForm();
      await loadProducts();

    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteProduct = async (id) => {
    if (!window.confirm("Delete this jewellery product?")) {
      return;
    }

    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API}/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: authorization,
        },
      });

      if (!response.ok) {
        throw new Error(
          `Unable to delete product (${response.status})`
        );
      }

      setMessage("Product deleted successfully!");
      await loadProducts();

    } catch (err) {
      setError(err.message);
    }
  };

  const totalStock = products.reduce(
    (total, product) => total + Number(product.stock || 0),
    0
  );

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(search.toLowerCase())
  );

  if (user?.role !== "ADMIN" || !authorization) {
    return <p>Administrator access required.</p>;
  }

  return (
    <div className="admin-layout">

      <aside className="admin-sidebar">

        <h2>♛ ROYAL JEWELS</h2>
        <p>ADMIN PANEL</p>

        <nav>
          <a href="#admin-overview" onClick={(event) => navigateProducts(event, "admin-overview")}>▦ Dashboard</a>
          <a href="#admin-products" onClick={(event) => navigateProducts(event, "admin-products")}>◇ Products</a>
          <a href="#admin-categories" onClick={(event) => navigateProducts(event, "admin-categories")}>▤ Categories</a>

          <a
            href="#admin-orders"
            aria-current={activeSection === "orders" ? "page" : undefined}
            onClick={(event) => {
              event.preventDefault();
              setNavigationTarget(null);
              setActiveSection("orders");
              window.scrollTo(0, 0);
            }}
          >
            ▤ Orders
          </a>

          <a
            href="#admin-customers"
            aria-current={activeSection === "customers" ? "page" : undefined}
            onClick={(event) => {
              event.preventDefault();
              setNavigationTarget(null);
              setActiveSection("customers");
              window.scrollTo(0, 0);
            }}
          >
            ♙ Customers
          </a>

          <a
            href="#admin-reports"
            aria-current={activeSection === "reports" ? "page" : undefined}
            onClick={(event) => {
              event.preventDefault();
              setNavigationTarget(null);
              setActiveSection("reports");
              window.scrollTo(0, 0);
            }}
          >
            ▥ Sales Reports
          </a>

          <button type="button" onClick={onClose}>
            ← Back to Store
          </button>
        </nav>

      </aside>

      <main className="admin-main">
        {activeSection === "reports" ? (
          <div id="admin-reports" style={{ width: "100%", minWidth: 0 }}>
            <AdminReports user={user} authorization={authorization} />
          </div>
        ) : activeSection === "customers" ? (
          <AdminCustomers user={user} authorization={authorization} />
        ) : activeSection === "orders" ? (
          <div id="admin-orders">
            <AdminOrders user={user} authorization={authorization} />
          </div>
        ) : (
          <>
            <div className="admin-header">
              <div>
                <h1>Admin Dashboard</h1>
                <p>Welcome, {user.name}</p>
              </div>

              <button
                className="admin-primary-btn"
                onClick={addProduct}
              >
                + Add Product
              </button>
            </div>

            {message && (
              <p className="admin-success">{message}</p>
            )}

            {error && (
              <p className="admin-error">{error}</p>
            )}

            <section
              className="admin-stats"
              id="admin-overview"
            >

              <div className="admin-stat-card">
                <p>Total Products</p>
                <h2>{products.length}</h2>
              </div>

              <div className="admin-stat-card">
                <p>Total Stock</p>
                <h2>{totalStock}</h2>
              </div>

              <div className="admin-stat-card">
                <p>Categories</p>
                <h2>3</h2>
              </div>

              <div className="admin-stat-card">
                <p>Out of Stock</p>
                <h2>
                  {products.filter(p => p.stock <= 0).length}
                </h2>
              </div>

            </section>

            <section
              className="admin-category-stats"
              id="admin-categories"
            >

              {["Gold", "Silver", "Diamond"].map(category => (
                <div className="admin-stat-card" key={category}>
                  <p>{category} Jewellery</p>
                  <h2>
                    {products.filter(
                      p => p.category === category
                    ).length}
                  </h2>
                  <span>Products</span>
                </div>
              ))}

            </section>

            {showForm && (

              <section className="admin-form-card">

                <h2>
                  {editingId ? "Edit Product" : "Add New Product"}
                </h2>

                <form onSubmit={saveProduct}>

                  <div className="admin-form-grid">

                    <div>
                      <label>Product Name</label>
                      <input
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div>
                      <label>Category</label>
                      <select
                        name="category"
                        value={form.category}
                        onChange={handleChange}
                      >
                        <option>Gold</option>
                        <option>Silver</option>
                        <option>Diamond</option>
                      </select>
                    </div>

                    <div>
                      <label>Price (₹)</label>
                      <input
                        type="number"
                        name="price"
                        min="1"
                        step="0.01"
                        value={form.price}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div>
                      <label>Stock Quantity</label>
                      <input
                        type="number"
                        name="stock"
                        min="0"
                        step="1"
                        value={form.stock}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="admin-full-width">
                      <label>Main image URL</label>
                      <input
                        type="url"
                        name="imageUrl"
                        value={form.imageUrl}
                        onChange={handleChange}
                        required
                      />
                    </div>

                    <div className="admin-full-width">
                      <label>Upload JPEG / PNG images (up to 7 total)</label>
                      <input type="file" accept="image/jpeg,image/png" multiple disabled={uploading || saving} onChange={uploadImages}/>
                      {uploading && <p>Uploading images...</p>}
                      <div className="admin-image-previews">
                        {[form.imageUrl,...form.imageUrls].filter(Boolean).map((url,i)=><div key={i}><img src={url} alt={`Preview ${i+1}`} style={{width:85,height:85,objectFit:"cover"}}/><button type="button" disabled={uploading} onClick={()=>setForm(old=> i===0 ? {...old,imageUrl:old.imageUrls[0]||"",imageUrls:old.imageUrls.slice(1)} : {...old,imageUrls:old.imageUrls.filter((_,n)=>n!==i-1)})}>Remove</button></div>)}
                      </div>
                    </div>
                    <div className="admin-full-width">
                      <label>Description</label>
                      <textarea
                        name="description"
                        rows="4"
                        value={form.description}
                        onChange={handleChange}
                        required
                      />
                    </div>

                  </div>

                  <div className="admin-form-actions">

                    <button
                      type="submit"
                      className="admin-primary-btn"
                      disabled={saving || uploading}
                    >
                      {saving
                        ? "Saving..."
                        : editingId
                        ? "Update Product"
                        : "Save Product"}
                    </button>

                    <button
                      type="button"
                      className="admin-cancel-btn"
                      onClick={resetForm}
                    >
                      Cancel
                    </button>

                  </div>

                </form>

              </section>

            )}

            <section
              className="admin-table-card"
              id="admin-products"
            >

              <div className="admin-table-heading">
                <h2>Manage Products</h2>

                <input
                  type="search"
                  placeholder="Search products..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              <div className="admin-table-wrapper">

                <table className="admin-table">

                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Image</th>
                      <th>Product Name</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Stock</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>

                    {filteredProducts.map(product => (

                      <tr key={product.id}>

                        <td>{product.id}</td>

                        <td>
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                          />
                        </td>

                        <td>{product.name}</td>

                        <td>{product.category}</td>

                        <td>
                          ₹{product.price.toLocaleString("en-IN")}
                        </td>

                        <td>{product.stock}</td>

                        <td>
                          <div className="admin-actions">

                            <button
                              className="admin-edit-btn"
                              onClick={() => editProduct(product)}
                            >
                              Edit
                            </button>

                            <button
                              className="admin-delete-btn"
                              onClick={() => deleteProduct(product.id)}
                            >
                              Delete
                            </button>

                          </div>
                        </td>

                      </tr>

                    ))}

                    {filteredProducts.length === 0 && (
                      <tr>
                        <td colSpan="7">No products found.</td>
                      </tr>
                    )}

                  </tbody>

                </table>

              </div>

            </section>
          </>
        )}

      </main>

    </div>
  );
}

export default AdminDashboard;
