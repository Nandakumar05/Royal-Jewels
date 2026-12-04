
package com.royaljewels.back_end.repository;

import com.royaljewels.back_end.entity.User;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository
        extends JpaRepository<User, Long> {

    // ==========================================
    // LOGIN AND REGISTRATION
    // ==========================================

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    // ==========================================
    // ADMIN CUSTOMER MANAGEMENT
    // ==========================================

    // Retrieve all users with a specific role

    List<User> findByRole(String role);

    // Retrieve customers ordered by newest ID

    List<User> findByRoleOrderByIdDesc(String role);

    // Retrieve a specific customer

    Optional<User> findByIdAndRole(
            Long id,
            String role
    );

    // Count registered customers

    long countByRole(String role);

    // Search customers by name or email

    List<User>
    findByRoleAndNameContainingIgnoreCaseOrRoleAndEmailContainingIgnoreCase(
            String nameRole,
            String name,
            String emailRole,
            String email
    );
}
