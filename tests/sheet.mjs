import { login, openApp, progress } from "./browser-account.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 820, height: 1180 },
  });
  const account = await login(page);
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await openApp(page);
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
  const ratedAt = Date.now();
  await page.getByRole("heading", { name: "Chờ đến lượt ôn tiếp theo" }).waitFor();
  const counters = page.getByRole("group", { name: "Tiến độ buổi học" });
  assert.match(await counters.innerText(), /Chữ mới\s*0\s*Đang học\s*2\s*Cần ôn\s*0/);
  await page.clock.setFixedTime(ratedAt + 121000);
  await click("Xem đáp án");
  await click("Nhớ");
  await page.getByRole("heading", { name: "Chờ đến lượt ôn tiếp theo" }).waitFor();
  await page.clock.setFixedTime(ratedAt + 13 * 60000);
  for (let i = 0; i < 2; i++) {
    await click("Xem đáp án");
    await click("Nhớ");
  }
  assert.match(await counters.innerText(), /Chữ mới\s*0\s*Đang học\s*0\s*Cần ôn\s*0/);
  const snapshot = async () => await progress(page, account);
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
  assert.ok(alpha[4] > 0 && alpha[4] <= 0.05);
  assert.equal(alpha[5], alpha[4]);
  assert.ok(alpha.slice(6).every((n) => !n));
  const first = await cells.first().boundingBox();
  const sixth = await cells.nth(5).boundingBox();
  assert.ok(sixth.y > first.y && sixth.x === first.x);
  const top = page.getByRole("group", { name: "Công cụ phía trên" });
  const bottom = page.getByRole("group", { name: "Công cụ phía dưới" });
  const topButton = (name) => top.getByRole("button", { name, exact: true });
  const bottomButton = (name) =>
    bottom.getByRole("button", { name, exact: true });
  const viewport = page.getByRole("group", { name: "Giấy luyện viết" });
  const paper = await viewport.boundingBox();
  const nativeTouch = (target) =>
    target.evaluate((el) =>
      ["touchstart", "touchmove"].map((type) =>
        el.dispatchEvent(
          new TouchEvent(type, { bubbles: true, cancelable: true }),
        ),
      ),
    );
  assert.deepEqual(await nativeTouch(viewport), [false, false]);
  assert.deepEqual(await nativeTouch(cells.first()), [false, false]);
  assert.deepEqual(await nativeTouch(topButton("Thu nhỏ")), [true, true]);
  assert.ok((await top.boundingBox()).y < paper.y);
  assert.ok((await bottom.boundingBox()).y >= paper.y + paper.height);
  await topButton("Thu nhỏ").click();
  assert.ok((await cells.first().boundingBox()).width < first.width);
  const zoomedOut = await cells.first().boundingBox();
  await viewport.focus();
  await page.keyboard.press("ArrowRight");
  assert.ok((await cells.first().boundingBox()).x < zoomedOut.x);
  await bottomButton("Thu nhỏ").click();
  await topButton("Thu nhỏ").click();
  assert.ok(await bottomButton("Thu nhỏ").isDisabled());
  assert.equal(await bottomButton("Vừa trang").textContent(), "50%");
  await bottomButton("Vừa trang").click();
  await viewport.focus();
  await page.keyboard.press("ArrowDown");
  assert.ok((await cells.first().boundingBox()).y < first.y);
  await topButton("Vừa trang").click();
  const input = await page.context().newCDPSession(page);
  await topButton("Dùng ngón tay").click();
  for (const [type, points] of [
    ["touchStart", [{ x: first.x + 30, y: first.y + 40 }]],
    ["touchMove", [{ x: first.x + 90, y: first.y + 40 }]],
    ["touchEnd", []],
  ])
    await input.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  assert.ok((await cells.first().boundingBox()).x > first.x);
  assert.ok(await topButton("Hoàn tác nét").isDisabled());
  await topButton("Dùng ngón tay").click();
  await topButton("Vừa trang").click();
  await topButton("Phóng to").click();
  await topButton("Phóng to").click();
  const beforePan = await cells.first().boundingBox();
  await viewport.focus();
  await page.keyboard.press("ArrowRight");
  assert.ok((await cells.first().boundingBox()).x < beforePan.x);
  await topButton("Vừa trang").click();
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
  assert.ok(await topButton("Hoàn tác nét").isDisabled());
  await topButton("Vừa trang").click();
  await touch("touchStart", 80);
  await touch("touchMove", 40);
  await touch("touchEnd");
  assert.ok((await cells.first().boundingBox()).width < first.width * 0.75);
  await topButton("Vừa trang").click();
  for (const [type, points] of [
    ["touchStart", [{ x: first.x + 20, y: first.y + 40 }]],
    ["touchMove", [{ x: first.x + 80, y: first.y + 40 }]],
    ["touchEnd", []],
  ])
    await input.send("Input.dispatchTouchEvent", { type, touchPoints: points });
  const area = (cell = cells.first()) =>
    cell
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
  await topButton("Cài đặt bút").click();
  await page.getByRole("slider", { name: "Cỡ ngòi bút" }).fill("22");
  assert.ok((await area()) > thin);
  await bottomButton("Cài đặt bút").click();
  const tool = page.getByRole("combobox", { name: "Loại bút" });
  const penArea = await area();
  await tool.selectOption("pencil");
  assert.equal(await area(), penArea);
  assert.equal(
    await page.evaluate(() => localStorage.getItem("kanken.inkTool")),
    "pencil",
  );
  await bottomButton("Cài đặt bút").click();
  await topButton("Phóng to").click();
  await bottomButton("Vừa trang").click();
  await page.waitForTimeout(100);
  assert.ok((await area()) > 0);
  await bottomButton("Hoàn tác nét").click();
  assert.equal(await area(), 0);
  await click("Quay lại");
  await practice.last().click();
  await page.setViewportSize({ width: 320, height: 700 });
  const centered = async (bar) => {
    const controls = await bar.getByRole("button").all();
    const boxes = await Promise.all(controls.map((item) => item.boundingBox()));
    assert.ok(boxes.every((box) => box.y === boxes[0].y));
    const midpoint = (boxes[0].x + boxes.at(-1).x + boxes.at(-1).width) / 2;
    assert.ok(Math.abs(midpoint - 160) < 1);
  };
  await centered(top);
  await centered(bottom);
  await topButton("Cài đặt bút").click();
  assert.equal(await tool.inputValue(), "pencil");
  await topButton("Cài đặt bút").click();
  await cells.last().tap();
  const pencilArea = await area(cells.last());
  assert.ok(pencilArea > 0);
  await topButton("Hoàn tác nét").click();
  await topButton("Cài đặt bút").click();
  await tool.selectOption("brush");
  await topButton("Cài đặt bút").click();
  await cells.last().tap();
  assert.ok((await area(cells.last())) > pencilArea);
  assert.ok(await topButton("Xóa trang").isEnabled());
  await bottomButton("Xóa trang").click();
  assert.ok(await topButton("Xóa trang").isDisabled());
  await click("Quay lại");
  assert.deepEqual(await snapshot(), before);
  await click("Về hôm nay");
  await click("Luyện chữ đã học hôm nay");
  assert.equal(await practice.count(), 2);
  await practice.first().click();
  assert.equal(await cells.count(), 10);
  await click("Quay lại");
  assert.deepEqual(await snapshot(), before);
  assert.deepEqual(errors, []);
  console.log(
    "Worksheet layout, zoom, ink tools, undo and rating isolation passed",
  );
} finally {
  await browser.close();
}
