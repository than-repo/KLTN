package com.springservice.wishlist.entity;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(
        name = "wishlist",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_wishlist_user_course",
                columnNames = { "user_id", "course_id" }),
        indexes = @Index(name = "idx_wishlist_user_id", columnList = "user_id"))
public class Wishlist {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", nullable = false, updatable = false, length = 36)
    private String id;

    @Column(name = "user_id", nullable = false, length = 191)
    private String userId;

    @Column(name = "course_id", nullable = false, length = 191)
    private String courseId;

    // Bind UTC wall time directly to DATETIME without a JVM-zone Timestamp conversion.
    @JdbcTypeCode(SqlTypes.LOCAL_DATE_TIME)
    @Column(name = "created_at", nullable = false, updatable = false, columnDefinition = "DATETIME(6)")
    private LocalDateTime createdAt;

    protected Wishlist() {
    }

    public Wishlist(String userId, String courseId) {
        this.userId = userId;
        this.courseId = courseId;
    }

    @PrePersist
    @SuppressWarnings("PMD.UnusedPrivateMethod") // Invoked by JPA before insert.
    private void assignCreatedAt() {
        createdAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    public String getId() {
        return id;
    }

    public String getUserId() {
        return userId;
    }

    public String getCourseId() {
        return courseId;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
