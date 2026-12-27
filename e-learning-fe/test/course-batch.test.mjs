import assert from "node:assert/strict";
import test from "node:test";
import { collectCourseBatch } from "../src/app/_components/course-batch.ts";

function catalog(count, discounted) {
  const rows = Array.from({ length: count }, (_, id) => ({
    id: String(id),
    offer: discounted(id) ? { discountPercent: 20 } : undefined,
  }));
  return async (feed, offset, limit) => {
    const list = feed === "sale" ? rows.filter((c) => c.offer) : rows;
    return {
      data: list.slice(offset, offset + limit),
      next: offset + limit < list.length ? offset + limit : null,
      total: count,
    };
  };
}

test("fills six latest courses after skipping sales and resumes mid-page", async () => {
  const read = catalog(16, (id) => id < 5);
  const first = await collectCourseBatch(read, "latest");
  assert.deepEqual(
    first.data.map((c) => c.id),
    ["5", "6", "7", "8", "9", "10"],
  );
  assert.equal(first.next, 11);
  const last = await collectCourseBatch(read, "latest", first.next);
  assert.deepEqual(
    last.data.map((c) => c.id),
    ["11", "12", "13", "14", "15"],
  );
  assert.equal(last.next, null);
});

test("loads more than 24 sale items without duplicates across feeds", async () => {
  const read = catalog(53, (id) => id % 2 === 0);
  const seen = new Set();
  for (const feed of ["sale", "latest"]) {
    let next = 0;
    do {
      const page = await collectCourseBatch(read, feed, next);
      for (const row of page.data) {
        assert.equal(seen.has(row.id), false);
        assert.equal(Number(row.id) % 2, feed === "sale" ? 0 : 1);
        seen.add(row.id);
      }
      next = page.next;
    } while (next !== null);
  }
  assert.equal(seen.size, 53);
});

test("all discounted, empty and already displayed courses", async () => {
  assert.deepEqual(
    (
      await collectCourseBatch(
        catalog(12, () => true),
        "latest",
      )
    ).data,
    [],
  );
  assert.equal(
    (
      await collectCourseBatch(
        catalog(0, () => false),
        "sale",
      )
    ).next,
    null,
  );
  const batch = await collectCourseBatch(
    catalog(8, () => false),
    "latest",
    0,
    ["0", "4"],
  );
  assert.deepEqual(
    batch.data.map((c) => c.id),
    ["1", "2", "3", "5", "6", "7"],
  );
});

test("stops if the server ignores the offset", async () => {
  const read = async () => ({ data: [{ id: "a" }], next: 6 });
  assert.equal((await collectCourseBatch(read, "sale", 6, ["a"])).next, null);
});
