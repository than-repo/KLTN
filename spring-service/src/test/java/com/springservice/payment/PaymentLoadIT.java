package com.springservice.payment;

import static org.junit.jupiter.api.Assertions.*;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import tools.jackson.databind.json.JsonMapper;

// Explicit -Dtest=PaymentLoadIT only. Use an isolated MySQL schema with both sets of migrations.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "server.address=127.0.0.1", "spring.datasource.url=${CHECKOUT_TEST_JDBC_URL}",
    "spring.datasource.username=${CHECKOUT_TEST_DB_USER}", "spring.datasource.password=${CHECKOUT_TEST_DB_PASSWORD}",
    "spring.flyway.enabled=false", "spring.jpa.hibernate.ddl-auto=none", "app.mail.enabled=false",
    "JWT_SECRET=payment-load-integration-test-secret", "jwt.issuer=test", "jwt.audience=test",
    "sepay.merchant-id=test", "sepay.merchant-secret-key=test", "sepay.ipn-secret-key=test",
    "sepay.success-url=http://localhost", "sepay.error-url=http://localhost",
    "sepay.cancel-url=http://localhost", "sepay.ipn-url=http://localhost"
})
class PaymentLoadIT {
    @Autowired JdbcClient db;
    @Value("${local.server.port}") int port;
    private final JsonMapper json = new JsonMapper();
    private final List<String> users = new ArrayList<>();
    private final String course = UUID.randomUUID().toString();
    private final String teacher = UUID.randomUUID().toString();

    @AfterEach
    void cleanup() {
        for (String user : users) {
            db.sql("DELETE FROM email_outbox WHERE recipient_id=?").param(user).update();
            db.sql("DELETE FROM enrollments WHERE userId=?").param(user).update();
            db.sql("DELETE FROM payments WHERE userId=?").param(user).update();
            db.sql("DELETE FROM users WHERE id=?").param(user).update();
        }
        db.sql("DELETE FROM promotion_campaigns WHERE created_by_id=?").param(teacher).update();
        db.sql("DELETE FROM courses WHERE id=?").param(course).update();
        db.sql("DELETE FROM users WHERE id=?").param(teacher).update();
    }

    private String payment() {
        String id = UUID.randomUUID().toString();
        users.add(id);
        db.sql("INSERT INTO users(id,fullName,email,updatedAt) VALUES (?,'Load test',?,NOW())")
                .params(id, id+"@example.test").update();
        db.sql("""
                INSERT INTO payments(id,userId,courseId,amount,paymentMethod,provider,txnRef,updatedAt)
                VALUES (?,?,?,350000,'SEPAY','SEPAY',?,NOW())
                """).params(id,id,course,id).update();
        return id;
    }

    private HttpRequest.Builder endpoint(String path) {
        return HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(30));
    }

    private HttpRequest ipn(String id) {
        return endpoint("/api/payments/sepay/ipn").header("X-Secret-Key","test")
                .header("Content-Type","application/json").POST(HttpRequest.BodyPublishers.ofString("""
                {"notification_type":"ORDER_PAID",
                 "order":{"order_invoice_number":"%s","order_status":"CAPTURED","order_amount":350000,"order_currency":"VND"},
                 "transaction":{"transaction_id":"%s","transaction_status":"APPROVED","transaction_type":"PAYMENT",
                 "transaction_amount":350000,"transaction_currency":"VND","payment_method":"BANK_TRANSFER"}}
                """.formatted(id,id))).build();
    }

    record Sample(int status, long micros, String body) {}

    private Sample send(HttpClient client, HttpRequest request) {
        long start = System.nanoTime();
        try {
            var res = client.send(request, HttpResponse.BodyHandlers.ofString());
            return new Sample(res.statusCode(), (System.nanoTime()-start)/1000, res.body());
        } catch (Exception e) {
            if (e instanceof InterruptedException) Thread.currentThread().interrupt();
            return new Sample(0, (System.nanoTime()-start)/1000, e.toString());
        }
    }

    private List<Sample> burst(HttpClient client, HttpRequest request, int n) throws Exception {
        var barrier = new CyclicBarrier(n);
        try (var pool = Executors.newFixedThreadPool(n)) {
            var futures = new ArrayList<Future<Sample>>();
            for (int i=0; i<n; i++) {
                futures.add(pool.submit(() -> {
                    barrier.await(30,TimeUnit.SECONDS);
                    return send(client,request);
                }));
            }
            var samples = new ArrayList<Sample>();
            for (var f : futures) samples.add(f.get(45,TimeUnit.SECONDS));
            return samples;
        }
    }

    private void report(String name, List<Sample> samples, int limitMs) throws Exception {
        var lines = new ArrayList<String>();
        lines.add("request,http_status,elapsed_us");
        int i=0;
        for (var sample : samples) lines.add(++i+","+sample.status()+","+sample.micros());
        Files.write(Path.of("target",name+".csv"),lines);
        long[] times = samples.stream().mapToLong(Sample::micros).sorted().toArray();
        System.out.printf(Locale.ROOT,"BENCH %s n=%d p50=%.2f p95=%.2f max=%.2f ms under_%dms=%d errors=%d%n",
                name,i,times[(i-1)/2]/1000d,times[(int)Math.ceil(i*.95)-1]/1000d,times[i-1]/1000d,limitMs,
                samples.stream().filter(s->s.status()==200 && s.micros()<limitMs*1000L).count(),
                samples.stream().filter(s->s.status()!=200).count());
    }

    private void verifySettlement(String id) {
        for (String sql : List.of(
                "SELECT COUNT(*) FROM payments WHERE id=? AND status='PAID' AND amount=350000",
                "SELECT COUNT(*) FROM enrollments WHERE paymentId=? AND status='ACTIVE' AND isActive",
                "SELECT COUNT(*) FROM payment_invoices WHERE payment_id=? AND invoice_id IS NOT NULL AND amount=350000",
                "SELECT COUNT(*) FROM email_outbox WHERE source_id=? AND type='PAYMENT_RECEIPT'")) {
            assertEquals(1, db.sql(sql).param(id).query(Integer.class).single(),sql);
        }
    }

    @Test
    void benchmarkLocalHttp() throws Exception {
        db.sql("""
                INSERT INTO courses(id,slug,title,shortDescription,level,status,price,updatedAt)
                VALUES (?,?,'Benchmark','Local','BEGINNER','PUBLISHED',350000,NOW())
                """).params(course,course).update();
        db.sql("INSERT INTO users(id,fullName,email,role,updatedAt) VALUES (?,'Instructor',?,'INSTRUCTOR',NOW())")
                .params(teacher,teacher+"@example.test").update();
        db.sql("INSERT INTO course_instructors(id,courseId,instructorId,updatedAt) VALUES (UUID(),?,?,NOW())")
                .params(course,teacher).update();
        db.sql("""
                INSERT INTO promotion_campaigns(id,name,created_by_id,discount_percent,starts_at,ends_at,updated_at)
                VALUES (?,'Test offer',?,25,UTC_TIMESTAMP()-INTERVAL 1 DAY,UTC_TIMESTAMP()+INTERVAL 1 DAY,NOW())
                """).params(course,teacher).update();
        db.sql("INSERT INTO promotion_campaign_courses(campaign_id,course_id) VALUES (?,?)").params(course,course).update();
        try (var client=HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build()) {
            var offers = endpoint("/api/public/course-offers?ids="+course).GET().build();
            for (int i=0;i<3;i++) {
                assertEquals(200,send(client,ipn(payment())).status());
                assertEquals(200,send(client,offers).status());
            }
            var fresh = new ArrayList<Sample>();
            for (int i=0;i<30;i++) {
                String id=payment();
                var sample=send(client,ipn(id));
                fresh.add(sample);
                assertEquals("SUCCESS",json.readTree(sample.body()).path("code").asString(),sample.body());
                verifySettlement(id);
            }
            report("ipn-new",fresh,250);
            String id=payment();
            var duplicates=burst(client,ipn(id),100);
            report("ipn-concurrent",duplicates,250);
            var reads=burst(client,offers,200);
            report("offers-concurrent",reads,500);
            verifySettlement(id);
            int successful=0;
            for (var s:duplicates) {
                assertEquals(200,s.status(),s.body());
                var code=json.readTree(s.body()).path("code").asString();
                if ("SUCCESS".equals(code)) successful++;
                else assertEquals("ALREADY_PROCESSED",code);
            }
            assertEquals(1,successful);
            for (var r:reads) {
                assertEquals(200,r.status(),r.body());
                var offer = json.readTree(r.body()).path(0);
                assertEquals(course, offer.path("courseId").asString(), r.body());
                assertEquals(262500, offer.path("salePrice").asInt());
            }
        }
    }
}
