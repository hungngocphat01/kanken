import { login, openApp } from "./browser-account.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 820, height: 1180 },
  });
  await login(page);
  await openApp(page);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await click("Tiếp tục");
  await click("Bắt đầu luyện viết");
  const pad = page.getByRole("img", { name: "Ô viết 1" });
  const { x, y } = await pad.boundingBox();
  const input = await page.context().newCDPSession(page);
  const touch = (type, dx = 50, dy = 50) =>
    input.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: type === "touchEnd" ? [] : [{ x: x + dx, y: y + dy }],
    });
  const pen = (type, offset) =>
    input.send("Input.dispatchMouseEvent", {
      type,
      pointerType: "pen",
      button: "left",
      buttons: type === "mouseReleased" ? 0 : 1,
      x: x + offset,
      y: y + 150,
      force: 0.6,
    });
  const stroke = async () => {
    await pen("mousePressed", 100);
    await pen("mouseMoved", 200);
    await pen("mouseReleased", 250);
  };
  const hasInk = (px, py) =>
    pad
      .locator("canvas")
      .first()
      .evaluate(
        (canvas, [x, y]) => {
          const scale = canvas.width / canvas.clientWidth;
          return (
            canvas.getContext("2d").getImageData(x * scale, y * scale, 1, 1)
              .data[3] > 0
          );
        },
        [px, py],
      );
  await click("Dùng ngón tay");
  const nativeTouch = () =>
    pad.evaluate((el) =>
      ["touchstart", "touchmove"].map((type) =>
        el.dispatchEvent(
          new TouchEvent(type, { bubbles: true, cancelable: true }),
        ),
      ),
    );
  assert.deepEqual(await nativeTouch(), [false, false]);
  await touch("touchStart");
  await touch("touchMove", 130, 50);
  await touch("touchMove", 180, 50);
  await touch("touchEnd");
  assert.ok(
    await hasInk(100, 50),
    "Finger drag should leave ink on the study pad",
  );
  await click("Hoàn tác");
  await touch("touchStart");
  await stroke();
  await touch("touchEnd");
  assert.ok(await hasInk(160, 150), "Pencil should write over a resting touch");
  assert.ok(!(await hasInk(50, 50)), "Resting touch left a mark");
  await click("Hoàn tác");
  assert.ok(!(await hasInk(160, 150)));
  await click("Dùng ngón tay");
  await stroke();
  assert.ok(
    await hasInk(160, 150),
    "Pencil should still work in pen-only mode",
  );
  await click("Hoàn tác");
  await pad.evaluate((el) =>
    el.addEventListener("pointerdown", (e) => e.stopImmediatePropagation(), {
      once: true,
      capture: true,
    }),
  );
  await pen("mousePressed", 100);
  await pen("mouseMoved", 150);
  await pen("mouseMoved", 200);
  await pen("mouseReleased", 250);
  assert.ok(
    await hasInk(175, 150),
    "Missing pointerdown should recover on contact move",
  );
  await click("Hoàn tác");
  await pad.evaluate((el) => {
    const box = el.getBoundingClientRect();
    for (const [type, dx] of [
      ["touchstart", 100],
      ["touchmove", 200],
      ["touchend", 250],
    ]) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.defineProperty(event, "changedTouches", {
        value: [
          {
            touchType: "stylus",
            identifier: 9,
            clientX: box.x + dx,
            clientY: box.y + 150,
            force: 0.6,
          },
        ],
      });
      el.dispatchEvent(event);
    }
  });
  assert.ok(
    await hasInk(160, 150),
    "Stylus touch should work independently of pointer type",
  );
  await click("Xem đáp án");
  assert.deepEqual(
    await nativeTouch(),
    [true, true],
    "Locked pad allows native touch",
  );
  console.log(
    "Finger drag, pen priority, missed down recovery and stylus touch passed",
  );
} finally {
  await browser.close();
}
