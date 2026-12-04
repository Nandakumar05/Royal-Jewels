
import { useState, useEffect } from "react";
import "./ProductDetails.css";

function ProductDetails({
  product,
  onClose,
  onAddToCart,
  onToggleWishlist,
  onBuyNow,
  wishlist = [],
}) {
  const [quantity, setQuantity] = useState(1);
  const [activeImage,setActiveImage] = useState(0);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [onClose]);

  if (!product) return null;

  const images = [...new Set([product.imageUrl || product.image,...(product.imageUrls || [])].filter(Boolean))];
  const stock = Number(product.stock || 0);
  const inStock = stock > 0;

  const isWishlisted = wishlist.some(
    (item) => item.id === product.id
  );

  const increaseQuantity = () => {
    if (quantity < stock) {
      setQuantity((previous) => previous + 1);
    }
  };

  const decreaseQuantity = () => {
    if (quantity > 1) {
      setQuantity((previous) => previous - 1);
    }
  };

  const totalPrice = Number(product.price) * quantity;

  return (
    <div
      className="pd-overlay"
      onClick={onClose}
    >
      <div
        className="pd-container"
        role="dialog"
        aria-modal="true"
        aria-label="Product details"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          className="pd-close"
          onClick={onClose}
          aria-label="Close product details"
        >
          ×
        </button>

        {/* Product Image */}

        <div className="pd-image-section">
          <img
            className="pd-main-image"
            src={images[activeImage] || images[0]}
            alt={product.name}
          />

          {images.length > 1 && <div className="pd-thumbnails">{images.map((url,i)=><button key={url} type="button" aria-label={`View image ${i+1}`} aria-pressed={activeImage===i} onClick={()=>setActiveImage(i)} style={{padding:3,border:activeImage===i?"2px solid #b18a38":"1px solid #ddd",background:"white"}}><img src={url} alt={`${product.name} ${i+1}`} style={{width:64,height:64,objectFit:"cover"}}/></button>)}</div>}
          <div className="pd-image-caption">
            ROYAL JEWELS
          </div>
        </div>

        {/* Product Information */}

        <div className="pd-information">

          <p className="pd-brand">
            THE ART OF FINE JEWELLERY
          </p>

          <p className="pd-category">
            {product.category} Jewellery
          </p>

          <h1>{product.name}</h1>

          <h2 className="pd-price">
            ₹{Number(product.price).toLocaleString("en-IN")}
          </h2>

          <p className="pd-tax">
            Inclusive of all taxes
          </p>

          <div className="pd-divider"></div>

          <p className="pd-description">
            {product.description}
          </p>

          {/* Stock Availability */}

          <p
            className={
              inStock
                ? "pd-in-stock"
                : "pd-out-stock"
            }
          >
            {inStock
              ? `✓ In Stock — ${stock} available`
              : "Out of Stock"}
          </p>

          {/* Quantity Selection */}

          <div className="pd-quantity-section">

            <label>Quantity</label>

            <div className="pd-quantity">

              <button
                onClick={decreaseQuantity}
                disabled={quantity <= 1 || !inStock}
                aria-label="Decrease quantity"
              >
                −
              </button>

              <span>{quantity}</span>

              <button
                onClick={increaseQuantity}
                disabled={quantity >= stock || !inStock}
                aria-label="Increase quantity"
              >
                +
              </button>

            </div>

          </div>

          <div className="pd-total">
            <span>Total Price</span>

            <strong>
              ₹{totalPrice.toLocaleString("en-IN")}
            </strong>
          </div>

          {/* Action Buttons */}

          <div className="pd-actions">

            <button
              className="pd-cart-btn"
              disabled={!inStock}
              onClick={() =>
                onAddToCart(product, quantity)
              }
            >
              ADD TO CART
            </button>

            <button
              className="pd-buy-btn"
              disabled={!inStock}
              onClick={() =>
                onBuyNow(product, quantity)
              }
            >
              BUY NOW
            </button>

          </div>

          <button
            className={`pd-wishlist-btn ${
              isWishlisted ? "pd-wishlist-active" : ""
            }`}
            onClick={() => onToggleWishlist(product)}
          >
            {isWishlisted
              ? "♥ Remove from Wishlist"
              : "♡ Add to Wishlist"}
          </button>

          {/* Product Details */}

          <div className="pd-extra-details">

            <h3>Product Details</h3>

            <div>
              <span>Product ID</span>
              <strong>RJ-{product.id}</strong>
            </div>

            <div>
              <span>Category</span>
              <strong>{product.category}</strong>
            </div>

            <div>
              <span>Availability</span>
              <strong>
                {inStock ? "Available" : "Unavailable"}
              </strong>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}

export default ProductDetails;
