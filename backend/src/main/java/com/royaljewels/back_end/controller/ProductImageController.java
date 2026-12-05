package com.royaljewels.back_end.controller;

import java.nio.file.*;
import java.util.*;
import java.io.*;

import javax.imageio.ImageIO;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/products/images")
public class ProductImageController {

    private final Path root = Path.of("uploads", "products")
            .toAbsolutePath()
            .normalize();

    private final String backendUrl;

    // ==========================================
    // CONSTRUCTOR
    // ==========================================

    public ProductImageController(
            @Value("${BACKEND_URL:http://localhost:8080}")
            String backendUrl) {

        this.backendUrl = backendUrl.replaceAll("/+$", "");
    }

    // ==========================================
    // UPLOAD PRODUCT IMAGE
    // ==========================================

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Map<String, String> upload(
            @RequestParam("file") MultipartFile file)
            throws IOException {

        if (file.isEmpty() ||
                file.getSize() > 5 * 1024 * 1024) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Image must be under 5 MB");
        }

        try (var input = ImageIO.createImageInputStream(
                file.getInputStream())) {

            if (input == null) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid image");
            }

            var readers = ImageIO.getImageReaders(input);

            if (!readers.hasNext()) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Use JPEG or PNG");
            }

            var reader = readers.next();

            try {

                reader.setInput(input);

                String format = reader.getFormatName()
                        .toLowerCase(Locale.ROOT);

                if (!Set.of("jpeg", "jpg", "png").contains(format)
                        || (long) reader.getWidth(0)
                        * reader.getHeight(0) > 16000000) {

                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Use JPEG or PNG under 16 megapixels");
                }

                var image = reader.read(0);

                Files.createDirectories(root);

                String name = UUID.randomUUID() + ".png";

                if (!ImageIO.write(
                        image,
                        "png",
                        root.resolve(name).toFile())) {

                    throw new IOException(
                            "Image encoding failed");
                }

                return Map.of(
                        "url",
                        backendUrl + "/api/products/images/" + name
                );

            } finally {

                reader.dispose();
            }
        }
    }

    // ==========================================
    // GET PRODUCT IMAGE
    // ==========================================

    @GetMapping("/{name}")
    public ResponseEntity<org.springframework.core.io.Resource> get(
            @PathVariable("name") String name) {

        if (!name.matches("[a-f0-9-]{36}\\.png")) {

            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND);
        }

        Path path = root.resolve(name);

        if (!Files.isRegularFile(path)) {

            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND);
        }

        return ResponseEntity.ok()
                .contentType(MediaType.IMAGE_PNG)
                .body(
                        new org.springframework.core.io.FileSystemResource(path)
                );
    }
}