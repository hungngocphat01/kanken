import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 820, height: 1180 },
  });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  await click("Tiếp tục");
  await click("5");
  await click("Bắt đầu luyện viết");
  await click("Dùng ngón tay");
  for (let i = 0; i < 2; i++) {
    await click("Xem đáp án");
    if (i === 0) {
      await click("Không nhớ");
      await click("Tiếp tục");
    } else await click("Nhớ");
  }
  for (let i = 0; i < 3; i++) await click("Để buổi sau");
  const snapshot = () =>
    page.evaluate(() => localStorage.getItem("kanken.v1.1"));
  const before = await snapshot();
  const practice = button("Luyện chữ này");
  await practice.first().waitFor();
  assert.equal(await practice.count(), 2);
  await practice.first().click();
  const cells = page.getByRole("img", { name: /Ô luyện/ });
  await cells.first().waitFor();
  assert.equal(await cells.count(), 10);
  const alpha = await cells.evaluateAll((nodes) =>
    nodes.map((n) =>
      n.querySelector(".guide")
        ? Number(getComputedStyle(n.querySelector(".guide")).opacity)
        : 0,
    ),
  );
  assert.ok(
    alpha.slice(0, 5).every((a, i) => a > 0 && (!i || a < alpha[i - 1])),
  );
  assert.ok(alpha[5] > 0 && alpha.slice(6).every((n) => !n));
  const first = await cells.first().boundingBox();
  const sixth = await cells.nth(5).boundingBox();
  assert.ok(sixth.y > first.y && sixth.x === first.x);
  const input = await page.context().newCDPSession(page);
  const touch = (type, delta) =>
    input.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd"
          ? []
          : [
              { x: 410 - delta, y: 570, id: 1 },
              { x: 410 + delta, y: 570, id: 2 },
            ],
    });
  await touch("touchStart", 40);
  await touch("touchMove", 80);
  await touch("touchEnd");
  await page.waitForTimeout(150);
  assert.ok((await cells.first().boundingBox()).width > first.width * 1.5);
  assert.ok(await button("Hoàn tác nét").isDisabled());
  await click("Vừa trang");
  await cells.first().tap();
  const area = () =>
    cells
      .first()
      .locator("canvas")
      .first()
      .evaluate(
        (c) =>
          c
            .getContext("2d")
            .getImageData(0, 0, c.width, c.height)
            .data.filter((a, i) => i % 4 === 3 && a > 0).length,
      );
  const thin = await area();
  assert.ok(thin > 0);
  await click("Cỡ ngòi bút");
  await page.getByRole("slider", { name: "Cỡ ngòi bút" }).fill("22");
  assert.ok((await area()) > thin);
  await click("Cỡ ngòi bút");
  await click("Phóng to");
  await click("Vừa trang");
  await page.waitForTimeout(100);
  assert.ok((await area()) > 0);
  await click("Hoàn tác nét");
  assert.equal(await area(), 0);
  await click("Quay lại");
  await practice.last().click();
  await cells.last().tap();
  await click("Xóa trang");
  await click("Quay lại");
  assert.equal(await snapshot(), before);
  assert.deepEqual(errors, []);
  console.log("Worksheet layout, zoom, nib, undo and rating isolation passed");
} finally {
  await browser.close();
}
