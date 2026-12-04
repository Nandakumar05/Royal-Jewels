package com.royaljewels.back_end.repository;

import com.royaljewels.back_end.entity.Order;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface OrderRepository
        extends JpaRepository<Order, Long> {

    List<Order> findByUserIdOrderByOrderDateDesc(
        Long userId
    );

    Optional<Order> findByIdAndUserId(
        Long id,
        Long userId
    );

    List<Order> findAllByOrderByOrderDateDesc();

    List<Order> findByOrderStatusOrderByOrderDateDesc(
        String orderStatus
    );

    long countByOrderStatus(String orderStatus);

    long countByUserId(Long userId);

    // Lock order during status update

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.id = :id")
    Optional<Order> findByIdForUpdate(
        @Param("id") Long id
    );
}