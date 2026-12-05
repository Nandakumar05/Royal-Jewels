import { API_BASE_URL } from "./api";
import Checkout from "./components/Checkout";
import { useState, useEffect } from 'react'
import Login from './components/Login'
import Register from './components/Register'
import AdminDashboard from './components/AdminDashboard'
import ProductDetails from './components/ProductDetails'
import OrderHistory from "./components/OrderHistory";
import './App.css'

function App() {

  const [returnToken,setReturnToken] = useState(()=>new URLSearchParams(window.location.search).get("token"));
  const [recoveryMessage,setRecoveryMessage] = useState("");
  const [recovering,setRecovering] = useState(false);
  const recoverPayment = async () => {
    if (!authorization || user?.role !== "CUSTOMER" || recovering) return;
    setRecovering(true); setRecoveryMessage("");
    try {
      const res=await fetch(`${API_BASE_URL}/api/payments/recover?token=${encodeURIComponent(returnToken)}`,{method:"POST",headers:{Authorization:authorization}});
      const data=await res.json();
      if(!res.ok || data.paymentStatus!=="PAID" || !data.orderId) throw new Error(`Confirmation failed (${res.status}). Retry this payment or contact support.`);
      window.history.replaceState(null,"",window.location.pathname);
      setReturnToken(null); setCart([]); setRefreshProducts(n=>n+1); setShowOrderHistory(true);
    } catch(err) {setRecoveryMessage(err.message);} finally {setRecovering(false);}
  };
  // Product States
  const [products, setProducts] = useState([])
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('default')
  const [cart, setCart] = useState([])
  const [wishlist, setWishlist] = useState([])
  const [selectedProduct, setSelectedProduct] = useState(null)

  // Authentication States
  const [authMode, setAuthMode] = useState(null)
  const [user, setUser] = useState(null)
  const [authorization, setAuthorization] = useState(null)
  const [showAdmin, setShowAdmin] = useState(false)
  const [refreshProducts, setRefreshProducts] = useState(0)

  // Loading and Error States
  const [loading, setLoading] = useState(true)
  const [productError, setProductError] = useState('')

  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutAfterLogin, setCheckoutAfterLogin] = useState(false);

  const [showOrderHistory, setShowOrderHistory] = useState(false);

  // Fetch Products from Spring Boot
  useEffect(() => {
    setLoading(true)
    setProductError('')
    fetch(`${API_BASE_URL}/api/products`)
      .then(response => {
        if (!response.ok) {
          throw new Error('Failed to load products')
        }
        return response.json()
      })
      .then(data => {
        setProducts(data.map(product => ({
          ...product,
          image: product.imageUrl
        })))
      })
      .catch(error => {
        console.error(error)
        setProductError('Unable to load jewellery products')
      })
      .finally(() => {
        setLoading(false)
      })
  }, [refreshProducts])

  // Customer and administrator login
  const handleLogin = (userData, authHeader) => {
    setUser(userData)
    setAuthorization(authHeader)
    setAuthMode(null)
    setShowAdmin(userData.role === 'ADMIN')
    if (userData.role === 'ADMIN') {
      setShowCheckout(false)
    } else if (checkoutAfterLogin && userData.role === 'CUSTOMER' && cart.length > 0) {
      setShowCheckout(true)
    }
    setCheckoutAfterLogin(false)
  }

  const handleLogout = () => {
    setUser(null)
    setAuthorization(null)
    setAuthMode(null)
    setShowAdmin(false)
    setShowCheckout(false)
    setCheckoutAfterLogin(false)
    setShowOrderHistory(false)
  }

  const handleCloseAdmin = () => {
    setShowAdmin(false)
    setRefreshProducts(previous => previous + 1)
  }

  const handleCheckout = () => {
    if (cart.length === 0) return
    if (!user || !authorization) {
      setCheckoutAfterLogin(true)
      setAuthMode('login')
      return
    }
    if (user.role !== 'CUSTOMER') {
      alert('Please log in with a customer account.')
      return
    }
    setShowCheckout(true)
  }

  const handleCloseCheckout = () => setShowCheckout(false)

  const handleOrderSuccess = (order) => {
    console.log('Order placed successfully:', order.id)
    setCart([])
    setRefreshProducts(previous => previous + 1)
  }

  const handleOpenOrderHistory = () => {
    if (!user || !authorization) {
      setAuthMode('login')
      return
    }
    if (user.role !== 'CUSTOMER') {
      alert('Please log in with a customer account.')
      return
    }
    setSelectedProduct(null)
    setShowCheckout(false)
    setShowOrderHistory(true)
    window.scrollTo(0, 0)
  }

  const handleCloseOrderHistory = () => {
    setShowOrderHistory(false)
    window.scrollTo(0, 0)
  }

  const handleCloseAuth = () => {
    setAuthMode(null)
    setCheckoutAfterLogin(false)
  }

  // Search, Filter and Sort
  const filteredProducts = products
    .filter(product =>
      category === 'All' || product.category === category
    )
    .filter(product =>
      product.name.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      if (sort === 'low') return a.price - b.price
      if (sort === 'high') return b.price - a.price
      return a.id - b.id
    })

  // Add Product to Cart
  const addToCart = (product, quantity = 1) => {
    const alreadyInCart = cart.filter(item => item.id === product.id).length
    if (!Number.isInteger(quantity) || quantity < 1 ||
        alreadyInCart + quantity > Number(product.stock || 0)) {
      alert('Requested quantity exceeds available stock.')
      return false
    }
    setCart(previous => [...previous, ...Array.from({ length: quantity }, () => product)])
    alert(`${quantity} × ${product.name} added to cart!`)
    return true
  }

  // Buy Now: open cart
  const handleBuyNow = (product, quantity) => {
    if (!addToCart(product, quantity)) return
    setSelectedProduct(null)
    requestAnimationFrame(() => {
      document.getElementById('cart')?.scrollIntoView({ behavior: 'smooth' })
    })
  }

  // Add or Remove Wishlist Product
  const toggleWishlist = (product) => {
    setWishlist(previous =>
      previous.some(item => item.id === product.id)
        ? previous.filter(item => item.id !== product.id)
        : [...previous, product]
    )
  }

  // Calculate Cart Total
  const cartTotal = cart.reduce(
    (total, item) => total + item.price, 0
  )

  if (showAdmin && user?.role === 'ADMIN') {
    return (
      <AdminDashboard
        user={user}
        authorization={authorization}
        onClose={handleCloseAdmin}
      />
    )
  }

  if (showOrderHistory && user?.role === 'CUSTOMER' && authorization) {
    return (
      <OrderHistory
        key={user.id}
        user={user}
        authorization={authorization}
        onClose={handleCloseOrderHistory}
      />
    )
  }

  return (
    <div className="rj-store">

      {/* Announcement Bar */}
      <div className="topbar">
        Complimentary shipping on all orders
      </div>

      {/* Header */}
      <header>

        <div className="logo">
          ROYAL <span>JEWELS</span>
        </div>

        <nav>
          <a href="#home">Home</a>
          <a href="#categories">Collections</a>
          <a href="#products">Shop</a>
          <a href="#about">About Us</a>
        </nav>

        <div className="header-icons">

          <a href="#wishlist" aria-label="View wishlist">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg><span>{wishlist.length}</span>
          </a>

          <a href="#cart" aria-label="View cart">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7h16l1 14H3L4 7Z"/><path d="M8 9V6a4 4 0 0 1 8 0v3"/></svg><span>{cart.length}</span>
          </a>

          {user ? (
            <div className="user-profile">

              <span>Welcome, {user.name}</span>

              {user.role === 'CUSTOMER' && (
                <button
                  type="button"
                  className="my-orders-btn"
                  onClick={handleOpenOrderHistory}
                >
                  My Orders
                </button>
              )}

              {user.role === 'ADMIN' && (
                <button
                  className="admin-panel-btn"
                  onClick={() => setShowAdmin(true)}
                >
                  Admin Dashboard
                </button>
              )}

              <button
                className="logout-btn"
                onClick={handleLogout}
              >
                Logout
              </button>

            </div>
          ) : (
            <button
              className="login-btn"
              onClick={() => setAuthMode('login')}
            >
              Login
            </button>
          )}

        </div>

      </header>

      {/* Hero Section */}
      <section className="hero" id="home">

        <div className="hero-content">

          <p>THE ART OF FINE JEWELLERY</p>

          <h1>
            Elegance That<br />
            Lasts Forever.
          </h1>

          <span>
            Discover jewellery crafted to celebrate your
            most beautiful moments.
          </span>

          <a href="#products" className="shop-btn">
            EXPLORE COLLECTION
          </a>

        </div>

      </section>

      {/* Jewellery Categories */}
      <section className="categories" id="categories">

        <div className="section-heading">

          <p>CURATED FOR YOU</p>

          <h2>Discover Our Collections</h2>

          <span>
            Find something extraordinary for every occasion.
          </span>

        </div>

        <div className="category-grid">

          {[
            ['Gold Jewellery', 'Timeless elegance'],
            ['Silver Jewellery', 'Beauty in simplicity'],
            ['Diamond Jewellery', 'Sparkle forever']
          ].map((item, index) => (

            <div className="category-card" key={item[0]}>

              <img
                src={[
                  'https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=700',
                  'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=700',
                  'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=700'
                ][index]}
                alt={item[0]}
              />

              <div className="category-info">

                <p>{item[1]}</p>

                <h3>{item[0]}</h3>

                <button
                  className="text-btn"
                  onClick={() => {
                    setCategory(
                      ['Gold', 'Silver', 'Diamond'][index]
                    )

                    document
                      .getElementById('products')
                      .scrollIntoView({ behavior: 'smooth' })
                  }}
                >
                  SHOP COLLECTION →
                </button>

              </div>

            </div>

          ))}

        </div>

      </section>

      {/* Products Section */}
      <section className="products-section" id="products">

        <div className="section-heading">

          <p>OUR EXCLUSIVE COLLECTION</p>

          <h2>Explore Our Jewellery</h2>

          <span>
            Handpicked designs for every beautiful moment.
          </span>

        </div>

        {/* Search and Filter */}
        <div className="shop-controls">

          <input
            type="text"
            placeholder="Search jewellery..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            <option value="All">All Categories</option>
            <option value="Gold">Gold</option>
            <option value="Silver">Silver</option>
            <option value="Diamond">Diamond</option>
          </select>

          <select
            value={sort}
            onChange={e => setSort(e.target.value)}
          >
            <option value="default">Sort: Featured</option>
            <option value="low">Price: Low to High</option>
            <option value="high">Price: High to Low</option>
          </select>

        </div>

        {loading && (
          <p className="no-products rj-loading" role="status">
            Loading jewellery collections...
          </p>
        )}

        {productError && (
          <p className="auth-error rj-product-error" role="alert">
            {productError}
          </p>
        )}

        {!loading && !productError && (
          <p className="result-count">
            Showing {filteredProducts.length} products
          </p>
        )}

        {/* Product Cards */}
        <div className="product-grid">

          {filteredProducts.map(product => (

            <div className="product-card" key={product.id}>

              <div className="product-image">

                <button className="product-image-link" onClick={() => setSelectedProduct(product)} aria-label={`View ${product.name}`}>
                  <img src={product.image} alt={product.name} />
                </button>

                <button
                  className={`wishlist-btn ${
                    wishlist.some(item => item.id === product.id)
                      ? 'active'
                      : ''
                  }`}
                  onClick={() => toggleWishlist(product)}
                  aria-label="Toggle wishlist"
                >
                  {wishlist.some(item => item.id === product.id)
                    ? '♥'
                    : '♡'}
                </button>

              </div>

              <div className="product-details">

                <p className="product-category">
                  {product.category} Jewellery
                </p>

                <h3>{product.name}</h3>
                <button className="view-details-btn" onClick={() => setSelectedProduct(product)}>
                  VIEW DETAILS
                </button>

                <p className="product-description">
                  {product.description}
                </p>

                <h4>
                  ₹{product.price.toLocaleString('en-IN')}
                </h4>

                <button
                  className="add-cart-btn"
                  onClick={() => addToCart(product)}
                  disabled={Number(product.stock || 0) <= 0}
                >
                  ADD TO CART
                </button>

              </div>

            </div>

          ))}

        </div>

        {!loading &&
          !productError &&
          filteredProducts.length === 0 && (
            <p className="no-products">
              No products found. Try another search.
            </p>
          )}

      </section>

      {/* Wishlist Section */}
      <section className="cart-section" id="wishlist">

        <h2>Your Wishlist ♡</h2>

        {wishlist.length === 0 ? (
          <p>Your wishlist is empty.</p>
        ) : (

          wishlist.map(item => (

            <div className="cart-item" key={item.id}>

              <span>{item.name}</span>

              <strong>
                ₹{item.price.toLocaleString('en-IN')}
              </strong>

              <button onClick={() => addToCart(item)}>
                Add to Cart
              </button>

              <button onClick={() => toggleWishlist(item)}>
                Remove
              </button>

            </div>

          ))

        )}

      </section>

      {/* Shopping Cart */}
      <section className="cart-section" id="cart">

        <h2>Your Shopping Cart</h2>

        {cart.length === 0 ? (
          <p>Your cart is empty.</p>
        ) : (

          <>

            {cart.map((item, index) => (

              <div
                className="cart-item"
                key={`${item.id}-${index}`}
              >

                <span>{item.name}</span>

                <strong>
                  ₹{item.price.toLocaleString('en-IN')}
                </strong>

                <button
                  onClick={() =>
                    setCart(previous =>
                      previous.filter((_, i) => i !== index)
                    )
                  }
                >
                  Remove
                </button>

              </div>

            ))}

            <h3>
              Cart Total: ₹{cartTotal.toLocaleString('en-IN')}
            </h3>

            <button
              type="button"
              className="proceed-checkout-btn"
              onClick={handleCheckout}
            >
              Proceed to Checkout →
            </button>

          </>

        )}

      </section>

      {/* About Section */}
      <section className="about" id="about">

        <p>OUR PROMISE</p>

        <h2>
          Crafted With Passion.<br />
          Designed For Generations.
        </h2>

        <span>
          Discover the beauty of timeless craftsmanship.
        </span>

      </section>

      {/* Footer */}
      <footer>

        <h2>ROYAL JEWELS</h2>

        <p>Elegance in Every Detail.</p>
        <div className="rj-footer-links"><a href="#home">Home</a><a href="#categories">Collections</a><a href="#products">Shop</a><a href="#about">About Us</a></div>

        <p>© 2026 Royal Jewels. All Rights Reserved.</p>

      </footer>

      {selectedProduct && (
        <ProductDetails
          key={selectedProduct.id}
          product={selectedProduct}
          wishlist={wishlist}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={addToCart}
          onToggleWishlist={toggleWishlist}
          onBuyNow={handleBuyNow}
        />
      )}

      {/* Login Popup */}
      {authMode === 'login' && (

        <Login
          onLogin={handleLogin}
          onSwitch={() => setAuthMode('register')}
          onClose={handleCloseAuth}
        />

      )}

      {/* Registration Popup */}
      {authMode === 'register' && (

        <Register
          onSwitch={() => setAuthMode('login')}
          onClose={handleCloseAuth}
        />

      )}

      {returnToken && !showCheckout && <div className="rj-payment-return">
        <h3>PayPal Sandbox confirmation</h3>
        <p>{user?.role === "CUSTOMER" ? "Confirm your existing payment. Do not create another." : "Log in with the customer account used at checkout."}</p>
        {recoveryMessage && <p role="alert">{recoveryMessage}</p>}
        {user?.role === "CUSTOMER" ? <button disabled={recovering} onClick={recoverPayment}>{recovering?"Verifying...":"Confirm payment"}</button> : <button onClick={()=>setAuthMode("login")}>Customer login</button>}
      </div>}
      {showCheckout && (
        <Checkout
          cart={cart}
          user={user}
          authorization={authorization}
          onClose={handleCloseCheckout}
          onOrderSuccess={handleOrderSuccess}
        />
      )}

    </div>
  )
}

export default App
