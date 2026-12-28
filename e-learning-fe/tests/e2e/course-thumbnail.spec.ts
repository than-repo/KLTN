import { expect, test } from "@playwright/test";

const defaultCover = "/images/course-default.webp";
const editPath = "/instructor/courses/draft/edit";
const category = { id: "design", name: "Design", children: [] };
const course = {
  id: "draft",
  title: "Design basics",
  shortDescription: "Learn design fundamentals.",
  status: "DRAFT",
  level: "BEGINNER",
  language: "English",
  categories: [category],
  thumbnailUrl: null,
};

test.beforeEach(async ({ page }) => {
  const user = { id: "teacher", role: "INSTRUCTOR", fullName: "Test Teacher" };
  await page.route("**/*", (route) => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname.endsWith("/auth/refresh"))
      return route.fulfill({ json: { user, accessToken: "test" } });
    if (pathname.endsWith("/users/me")) return route.fulfill({ json: user });
    if (pathname.endsWith("/courses/public/category-tree"))
      return route.fulfill({ json: [category] });
    if (
      pathname.endsWith("/instructor/courses/draft") ||
      (pathname.endsWith("/instructor/courses") && request.method() === "POST")
    )
      return route.fulfill({ json: course });
    return route.continue();
  });
});

test("instructors can create and save a draft without uploading a cover", async ({
  page,
}) => {
  const writes: string[] = [];
  page.on("request", (request) => {
    if (
      new URL(request.url()).pathname.includes("/instructor/courses") &&
      ["POST", "PATCH"].includes(request.method())
    ) {
      writes.push(request.method());
      expect(request.postDataJSON()).not.toHaveProperty("thumbnailUrl");
    }
  });
  await page.goto("/instructor/courses/new");
  await expect(page.getByAltText("Default course thumbnail")).toHaveAttribute(
    "src",
    defaultCover,
  );
  await page.getByLabel("Course title").fill(course.title);
  await page.getByLabel("Short description").fill(course.shortDescription);
  await page.locator("#course-category").click();
  await page.getByRole("button", { name: category.name, exact: true }).click();
  await page.getByLabel("Language").selectOption(course.language);
  await page.getByRole("button", { name: "Create draft course" }).click();
  await expect(page).toHaveURL(editPath);
  const preview = page.locator("#course-cover img");
  await expect(preview).toHaveAttribute("src", defaultCover);
  await expect(preview).toBeVisible();
  expect(writes).toEqual(["POST"]);
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByText("Course information saved.")).toBeVisible();
  expect(writes).toEqual(["POST", "PATCH"]);
});

test("instructors can discard a cropped thumbnail and use the default", async ({
  page,
}) => {
  await page.goto("/instructor/courses/new");
  await page
    .locator('input[type="file"]')
    .setInputFiles("public/images/logo.png");
  await page.getByRole("button", { name: "Apply crop" }).click();
  await expect(page.getByAltText("Unsaved course thumbnail")).toBeVisible();
  await page.getByRole("button", { name: "Use default thumbnail" }).click();
  await expect(page.getByAltText("Default course thumbnail")).toHaveAttribute(
    "src",
    defaultCover,
  );
});

for (const [name, thumbnailUrl, expected] of [
  ["blank", "  ", defaultCover],
  ["invalid", "not-a-url", defaultCover],
  ["broken", "https://cdn.example.test/missing.jpg", defaultCover],
  [
    "uploaded",
    "https://cdn.example.test/cover.png",
    "https://cdn.example.test/cover.png",
  ],
]) {
  test(`shows the correct cover for ${name} thumbnails`, async ({ page }) => {
    await page.route("**/instructor/courses/draft", (route) =>
      route.fulfill({ json: { ...course, thumbnailUrl } }),
    );
    await page.route("https://cdn.example.test/*", (route) =>
      name === "broken"
        ? route.fulfill({ status: 404 })
        : route.fulfill({ path: "public/images/logo.png" }),
    );
    await page.goto(editPath);
    const preview = page.locator("#course-cover img");
    await expect(preview).toHaveAttribute("src", expected);
    await expect(preview).toBeVisible();
    await expect
      .poll(() =>
        preview.evaluate((image: HTMLImageElement) => image.naturalWidth),
      )
      .toBeGreaterThan(0);
  });
}
