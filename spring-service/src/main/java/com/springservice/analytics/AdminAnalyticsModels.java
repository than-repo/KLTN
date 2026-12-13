package com.springservice.analytics;

import java.time.LocalDate;
import java.util.List;

final class AdminAnalyticsModels {
    private AdminAnalyticsModels() {}

    enum Granularity { DAY, MONTH }
    enum CourseSort { REVENUE, ENROLLMENTS }

    record Period(LocalDate from, LocalDate to) {}

    record Metrics(long revenue, long paidTransactions, long newLearners, long enrollments) {
        static final Metrics ZERO = new Metrics(0, 0, 0, 0);
    }

    record Overview(Period period, Period previousPeriod, String timeZone, String currency,
                    Metrics current, Metrics previous) {}

    record TrendPoint(LocalDate periodStart, Metrics metrics) {}
    record Trends(Granularity granularity, List<TrendPoint> items) {}

    record CourseMetrics(String courseId, String title, long revenue, long enrollments, long fullProgressEnrollments) {}
    record TopCourses(List<CourseMetrics> items, int page, int size, boolean hasNext) {}
}
