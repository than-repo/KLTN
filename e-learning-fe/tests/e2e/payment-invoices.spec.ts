import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function history(page: Page) {
  const user = {
    id: "learner",
    role: "LEARNER",
    fullName: "Test Student",
    email: "test@example.test",
  };
  const items = ["PAID", "PENDING", "FAILED", "CANCELLED", "PAID"].map(
    (status, i) => ({
      id: "payment-" + i,
      status,
      course: {
        id: "c" + i,
        title: "Course " + i,
        slug: "course-" + i,
        thumbnailUrl: null,
      },
      amount: 350000,
      currency: "VND",
      paymentMethod: i === 4 ? "SIMULATION" : "SEPAY",
      createdAt: "2026-12-20T10:00:00Z",
      paidAt: status === "PAID" ? "2026-12-20T10:10:00Z" : null,
    }),
  );
  await page.route("**/*", (route) => {
    const req = route.request();
    const { origin, pathname } = new URL(req.url());
    if (
      origin === "http://127.0.0.1:31268" &&
      (req.resourceType() === "document" ||
        pathname.startsWith("/_next/") ||
        pathname.startsWith("/assets/"))
    )
      return route.continue();
    if (pathname.endsWith("/auth/refresh"))
      return route.fulfill({ json: { user, accessToken: "test-session" } });
    if (pathname.endsWith("/users/me")) return route.fulfill({ json: user });
    if (pathname.endsWith("/api/payments/me"))
      return route.fulfill({
        json: {
          data: items,
          meta: {
            page: 1,
            total: 5,
            limit: 10,
            totalPages: 1,
            hasNextPage: false,
            hasPreviousPage: false,
          },
        },
      });
    if (pathname.endsWith("/api/payments/sepay/return"))
      return route.fulfill({
        json: {
          status: "already_paid",
          payment: {
            ...items[0],
            courseId: "c0",
            txnRef: "PT-1",
            provider: "SEPAY",
          },
        },
      });
    if (pathname.endsWith("/status"))
      return route.fulfill({ json: { enrolled: true } });
    return route.fulfill({ json: { data: [] } });
  });
}

for (const width of [390, 1440]) {
  test(
    "only paid orders can download an invoice at " + width,
    async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await history(page);
      const body = await page.pdf();
      await page.route("**/api/payments/payment-0/invoice", (route) => {
        expect(route.request().headers().authorization).toBe(
          "Bearer test-session",
        );
        return route.fulfill({ contentType: "application/pdf", body });
      });
      await page.goto("/my-payments");
      const button = page.getByRole("button", {
        name: "Download invoice (PDF)",
      });
      await expect(button).toHaveCount(1);
      await expect(
        page.getByRole("button", { name: "Invoice preview (PDF)" }),
      ).toHaveCount(1);
      const download = page.waitForEvent("download");
      await button.click();
      const saved = await download;
      expect(saved.suggestedFilename()).toBe("invoice-payment-0.pdf");
      expect(await readFile(await saved.path())).toEqual(body);
    },
  );
}
test("unavailable invoice and invalid content cannot be saved as PDFs", async ({
  page,
}) => {
  await history(page);
  let tries = 0;
  await page.route("**/api/payments/payment-0/invoice", (route) =>
    ++tries === 1
      ? route.fulfill({ status: 404 })
      : route.fulfill({ contentType: "application/pdf", body: "bad" }),
  );
  await page.goto("/my-payments");
  const button = page.getByRole("button", { name: "Download invoice (PDF)" });
  await button.click();
  await expect(
    page.getByText("This invoice is unavailable for your account."),
  ).toBeVisible();
  await button.click();
  await expect(
    page.getByText("Invalid PDF. Please retry the download."),
  ).toBeVisible();
});
test("completed SePay return provides an invoice", async ({ page }) => {
  await history(page);
  await page.goto("/payments/sepay/return?order_invoice_number=PT-1");
  await expect(
    page.getByRole("button", { name: "Download invoice (PDF)" }),
  ).toBeVisible();
});
test("pending order can be rechecked without creating another order", async ({
  page,
}) => {
  await history(page);
  let attempts = 0;
  await page.route("**/api/payments/sepay/return?*", (route) => {
    attempts++;
    return route.fulfill({
      json: {
        status: "pending",
        payment: {
          id: "payment-0",
          courseId: "c0",
          status: "PENDING",
          amount: 350000,
          currency: "VND",
          paymentMethod: "SEPAY",
          provider: "SEPAY",
        },
      },
    });
  });
  await page.goto("/payments/sepay/return?order_invoice_number=PT-1");
  const button = page.getByRole("button", { name: "Check payment again" });
  await expect(button).toBeVisible({ timeout: 18000 });
  await expect(
    page.getByRole("button", { name: "Download invoice (PDF)" }),
  ).toHaveCount(0);
  await button.click();
  await expect.poll(() => attempts).toBeGreaterThan(6);
});
