import { login, openApp } from "./browser-account.mjs";
import assert from "node:assert/strict";
import { webkit } from "playwright";

const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 820, height: 1180 },
    hasTouch: true,
  });
  await login(page);
  page.setDefaultTimeout(5000);
  const open = () => openApp(page);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const labels = () =>
    button("Cài đặt bút").evaluate(
      (el) => getComputedStyle(el, "::after").content,
    );
  const slider = (name) => page.getByRole("slider", { name, exact: true });
  const pad = page.getByRole("img", { name: "Ô viết 1" });
  const drawing = () =>
    pad
      .locator("canvas")
      .first()
      .evaluate((c) => c.toDataURL());
  await open();
  await click("Tiếp tục");
  await click("5");
  await click("Bắt đầu luyện viết");
  assert.match(await labels(), /Cài đặt bút/);
  const tool = button("Cài đặt bút");
  assert.ok(
    await tool.evaluate((el) => {
      const label = getComputedStyle(el, "::after");
      return (
        parseFloat(label.left) >= el.clientWidth &&
        el.getBoundingClientRect().left +
          parseFloat(label.left) +
          parseFloat(label.width) <=
          innerWidth
      );
    }),
  );
  await page.waitForTimeout(2100);
  assert.equal(await labels(), "none");
  await click("Hiện tên công cụ");
  assert.match(await labels(), /Cài đặt bút/);
  await click("Tạm dừng");
  await click("Tiếp tục");
  assert.equal(await labels(), "none");
  await click("Dùng ngón tay");
  await click("Cài đặt bút");
  const inkTool = page.getByRole("combobox", { name: "Loại bút" });
  assert.equal(await inkTool.inputValue(), "pen");
  await inkTool.selectOption("brush");
  const box = await pad.boundingBox();
  const panel = await page
    .getByRole("region", { name: "Cài đặt bút" })
    .boundingBox();
  assert.ok(panel.x > box.x + box.width);
  await page.mouse.move(box.x + 50, box.y + 50);
  await page.mouse.down();
  for (let i = 0; i < 50; i++)
    await page.mouse.move(
      box.x + 52 + i * 3,
      box.y + 50 + i * 2 + Math.sin(i) * 2,
    );
  await page.mouse.up();
  const ink = await drawing();
  await slider("Độ mượt").fill("0");
  assert.notEqual(await drawing(), ink);
  await slider("Độ mượt").fill("72");
  assert.equal(await drawing(), ink);
  await slider("Độ mượt").fill("90");
  await slider("Kích thước ô").fill("65");
  const resized = await pad.boundingBox();
  assert.ok(resized.width < box.width);
  await click("Xem đáp án");
  const answer = page.locator(".square.answer");
  assert.equal((await answer.boundingBox()).width, resized.width);
  await click("Nhớ");
  assert.equal(await labels(), "none");
  await open();
  await click("Tiếp tục");
  await click("Cài đặt bút");
  assert.equal(await inkTool.inputValue(), "brush");
  assert.equal(await slider("Độ mượt").inputValue(), "90");
  assert.equal(await slider("Kích thước ô").inputValue(), "65");
  for (let i = 0; i < 4; i++) {
    await click("Xem đáp án");
    await click("Nhớ");
  }
  await page.getByRole("heading", { name: "Chờ đến lượt ôn tiếp theo" }).waitFor();
  await click("Về hôm nay");
  await open();
  await click("Tiếp tục");
  await page.getByRole("heading", { name: "Chờ đến lượt ôn tiếp theo" }).waitFor();
  await page.clock.setFixedTime(Date.now() + 11 * 60000);
  for (let i = 0; i < 5; i++) {
    await click("Xem đáp án");
    await click("Nhớ");
  }
  await click("Về hôm nay");
  await click("Học thêm hôm nay");
  await page.getByLabel("Số chữ mới muốn thêm").fill("1");
  await click("Thêm chữ");
  await click("Bắt đầu luyện viết");
  assert.match(await labels(), /Cài đặt bút/);
  console.log(
    "Live ink, matching squares, device preferences and session labels passed",
  );
} finally {
  await browser.close();
}
