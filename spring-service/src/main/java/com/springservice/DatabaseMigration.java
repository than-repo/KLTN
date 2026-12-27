package com.springservice;

import org.flywaydb.core.Flyway;

/** Runs only Flyway, without starting the web server or background jobs. */
public final class DatabaseMigration {
    private DatabaseMigration() {}

    public static void main(String[] args) {
        Flyway.configure()
                .dataSource(required("SPRING_DATASOURCE_URL"),
                        required("SPRING_DATASOURCE_USERNAME"),
                        required("SPRING_DATASOURCE_PASSWORD"))
                .locations("classpath:db/migration")
                .load()
                .migrate();
    }

    private static String required(String key) {
        String value = System.getenv(key);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("Missing " + key);
        }
        return value;
    }
}
