
package com.royaljewels.back_end.service;

import com.royaljewels.back_end.entity.Product;
import com.royaljewels.back_end.repository.ProductRepository;

import org.springframework.stereotype.Service;
import java.util.List;

@Service
public class ProductService {

    private final ProductRepository repository;

    public ProductService(ProductRepository repository) {
        this.repository = repository;
    }

    // Get all products
    public List<Product> getAllProducts() {
        return repository.findAll();
    }

    // Get product by ID
    public Product getProductById(Long id) {
        return repository.findById(id)
                .orElseThrow(() ->
                    new RuntimeException("Product not found"));
    }

    // Add product
    public Product addProduct(Product product) {
        validateImages(product);
        return repository.save(product);
    }

    // Update product
    public Product updateProduct(Long id, Product updatedProduct) {

        validateImages(updatedProduct);
        Product existing = getProductById(id);

        existing.setName(updatedProduct.getName());
        existing.setCategory(updatedProduct.getCategory());
        existing.setDescription(updatedProduct.getDescription());
        existing.setPrice(updatedProduct.getPrice());
        existing.setImageUrl(updatedProduct.getImageUrl());
        existing.setStock(updatedProduct.getStock());
        existing.setImageUrls(updatedProduct.getImageUrls());

        return repository.save(existing);
    }

    private void validateImages(Product p) {
        var urls = new java.util.ArrayList<String>(p.getImageUrls());
        urls.add(p.getImageUrl());
        if (urls.size()>7 || urls.stream().anyMatch(u -> u==null || u.length()>2000 || !(u.startsWith("https://") || u.startsWith("http://"))))
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST,"Invalid image URLs (maximum six additional images)");
    }
    // Delete product
    public void deleteProduct(Long id) {
        repository.delete(getProductById(id));
    }

    // Filter products by category
    public List<Product> getByCategory(String category) {
        return repository.findByCategoryIgnoreCase(category);
    }

    // Search products by name
    public List<Product> searchProducts(String name) {
        return repository.findByNameContainingIgnoreCase(name);
    }
}

