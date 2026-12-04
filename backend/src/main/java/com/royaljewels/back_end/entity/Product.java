
package com.royaljewels.back_end.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String category;

    @Column(length = 1000)
    private String description;

    private double price;
    @Column(length=2000)
    private String imageUrl;
    private int stock;
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name="product_images", joinColumns=@JoinColumn(name="product_id"))
    @OrderColumn(name="image_position")
    @Column(name="image_url", length=2000)
    private java.util.List<String> imageUrls = new java.util.ArrayList<>();
    public java.util.List<String> getImageUrls() { return imageUrls; }
    public void setImageUrls(java.util.List<String> urls) { imageUrls = urls == null ? new java.util.ArrayList<>() : new java.util.ArrayList<>(urls); }


    public Product() {
    }

    public Product(String name, String category,
                   String description, double price,
                   String imageUrl, int stock) {
        this.name = name;
        this.category = category;
        this.description = description;
        this.price = price;
        this.imageUrl = imageUrl;
        this.stock = stock;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public double getPrice() { return price; }
    public void setPrice(double price) { this.price = price; }

    public String getImageUrl() { return imageUrl; }
    public void setImageUrl(String imageUrl) { this.imageUrl = imageUrl; }

    public int getStock() { return stock; }
    public void setStock(int stock) { this.stock = stock; }
}

