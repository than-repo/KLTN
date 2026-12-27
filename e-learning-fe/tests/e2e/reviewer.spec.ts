import { expect, test, type Page } from "@playwright/test";

const preview = "/reviewer/courses/task/preview";
const media = (index: number) =>
  "/lesson-media/12345678-1234-4123-8123-01234567890" + index + "/content";

async function mockWorkspace(page: Page, role = "REVIEWER") {
  const user = {
    id: "r",
    fullName: "Test Reviewer",
    email: "r@example.test",
    role,
  };
  const files = ["lesson.pdf", "video.webm", "notes.docx"].map(
    (filename, index) => ({
      filename,
      id: String(index),
      type: index === 1 ? "VIDEO" : "DOCUMENT",
      url: media(index),
    }),
  );
  files.push(
    {
      filename: "Unsafe",
      id: "bad",
      type: "DOCUMENT",
      url: "javascript:void(0)",
    },
    {
      filename: "External",
      id: "ext",
      type: "DOCUMENT",
      url: "https://example.test/external.pdf",
    },
  );
  files.push({
    filename: "Adaptive lesson",
    id: "hls",
    type: "VIDEO",
    url: "https://media.example.test/master.m3u8?asset=1",
  });
  const course = {
    id: "c",
    title: "Test course",
    categories: [],
    instructors: [],
    sections: [
      {
        id: "s",
        title: "Section",
        lessons: [{ id: "l", title: "Lesson", files }],
      },
    ],
  };
  await page.route("**/*", async (route) => {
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
      return route.fulfill({ json: { user, accessToken: "mock" } });
    if (pathname.endsWith("/users/me")) return route.fulfill({ json: user });
    if (pathname.endsWith("/reviewer/courses/task"))
      return route.fulfill({
        json: {
          course,
          reviewStatus: "PENDING",
          submittedAt: "2026-12-01T00:00:00Z",
        },
      });
    if (pathname.endsWith("/api/wishlist")) return route.fulfill({ json: [] });
    return route.fulfill({ json: {} });
  });
}

test("preview fetches local PDF only on demand via the Nest media path", async ({
  page,
}) => {
  await mockWorkspace(page);
  const pdf = await page.pdf();
  let requests = 0;
  await page.route("**" + media(0), async (route) => {
    requests++;
    expect(route.request().headers().authorization).toBeUndefined();
    await route.fulfill({ contentType: "application/pdf", body: pdf });
  });
  await page.goto(preview);
  const toggle = page.getByText("Preview lesson.pdf");
  await expect(toggle).toBeVisible();
  expect(requests).toBe(0);
  await toggle.click();
  await expect(page.locator('iframe[title="lesson.pdf"]')).toBeVisible();
  await toggle.click();
  await expect(page.locator('iframe[title="lesson.pdf"]')).toHaveCount(0);
  expect(requests).toBe(1);
});

for (const [status, message] of [
  [401, "session has expired"],
  [403, "do not have permission"],
  [404, "no longer available"],
] as const) {
  test("Nest rejects PDF with " + status, async ({ page }) => {
    await mockWorkspace(page);
    await page.route("**" + media(0), (route) => route.fulfill({ status }));
    await page.goto(preview);
    await page.getByText("Preview lesson.pdf").click();
    await expect(
      page.getByRole("alert").filter({ hasText: message }),
    ).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
  });
}

test("workspace and preview keep document links and reject unsafe URLs", async ({
  page,
}) => {
  await mockWorkspace(page);
  for (const path of ["/reviewer/courses/task", preview]) {
    await page.goto(path);
    const link = page.getByRole("link", { name: "Open original · notes.docx" });
    await expect(link).toBeVisible();
    expect((await link.getAttribute("href"))?.endsWith(media(2))).toBe(true);
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
    await expect(
      page.locator('a[href="https://example.test/external.pdf"]'),
    ).toHaveCount(1);
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  }
});

test("video uses native streaming URL and handles missing media", async ({
  page,
}) => {
  await mockWorkspace(page);
  await page.route("**" + media(1), (route) => route.fulfill({ status: 404 }));
  await page.goto(preview);
  const request = page.waitForRequest((r) => r.url().endsWith(media(1)));
  await page.getByText("Preview video.webm").click();
  expect((await request).resourceType()).toBe("media");
  await expect(page.getByText(/Preview unavailable/)).toBeVisible();
});

test("learner cannot open reviewer workspace", async ({ page }) => {
  await mockWorkspace(page, "LEARNER");
  await page.goto(preview);
  await expect(page).toHaveURL("http://127.0.0.1:31268/");
  await expect(page.getByText("Preview lesson.pdf")).toHaveCount(0);
});

test("learner sees an empty wishlist", async ({ page }) => {
  await mockWorkspace(page, "LEARNER");
  await page.goto("/wishlist");
  await expect(page.getByText("Your wishlist is empty")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Browse courses" }).first(),
  ).toHaveAttribute("href", "/courses");
});

test("adaptive HLS loads a real video segment and exposes only advertised qualities", async ({
  page,
}) => {
  await mockWorkspace(page);
  await page.route("https://media.example.test/**", (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    const headers = { "Access-Control-Allow-Origin": "*" };
    if (name.endsWith(".bin"))
      return route.fulfill({
        headers,
        contentType: "video/mp2t",
        path: "tests/e2e/fixtures/" + name,
      });
    const master = [
      "#EXTM3U",
      "#EXT-X-STREAM-INF:BANDWIDTH=130000,RESOLUTION=320x180",
      "180.m3u8",
      "#EXT-X-STREAM-INF:BANDWIDTH=450000,RESOLUTION=640x360",
      "360.m3u8",
    ];
    const variant = [
      "#EXTM3U",
      "#EXT-X-TARGETDURATION:3",
      "#EXTINF:3.0,",
      "video-" + name.split(".")[0] + ".bin",
      "#EXT-X-ENDLIST",
    ];
    return route.fulfill({
      headers,
      contentType: "application/vnd.apple.mpegurl",
      body: (name === "master.m3u8" ? master : variant).join("\n") + "\n",
    });
  });
  await page.goto(preview);
  await page.getByText("Preview Adaptive lesson").click();
  const quality = page.getByRole("combobox", { name: "Video quality" });
  await expect(quality).toHaveValue("-1");
  await expect(quality.locator("option")).toHaveText(["Auto", "180p", "360p"]);
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluate((v) => (v as HTMLVideoElement).videoHeight),
    )
    .toBeGreaterThan(0);
  await quality.selectOption({ label: "180p" });
  await expect(quality).toHaveValue("0");
  await quality.selectOption({ label: "Auto" });
  await expect(quality).toHaveValue("-1");
});
