package com.springservice.directory;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

record DirectoryQuery(String search, int page, int size) {
    DirectoryQuery {
        search = search == null ? "" : search.strip();
        if (page < 0 || size < 1 || size > 100 || search.length() > 150) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid search or pagination");
        }
    }

    // Prisma stores UTC wall-clock values in MySQL DATETIME columns.
    static Instant utc(ResultSet rs, String column) throws SQLException {
        LocalDateTime value = rs.getObject(column, LocalDateTime.class);
        return value == null ? null : value.toInstant(ZoneOffset.UTC);
    }

    long offset() {
        return (long) page * size;
    }

    record Page<T>(List<T> items, long total, int page, int size) {}
    record Option(String id, String name) {}
}
