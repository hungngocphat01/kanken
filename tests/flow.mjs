import assert from "node:assert/strict";
import { webkit } from "playwright";
const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const open = async () => {
    await page.goto("http://localhost:5173/", { waitUntil: "networkidle" });
  };
  const profile = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("kanken.v1.1")));
  await open();
  await page.getByText("Lớp 6").click();
  await click("Tiếp tục");
  await click("5");
  await click("Bắt đầu luyện viết");
  await button("Xem đáp án").waitFor();
  const first = (await profile()).queue[0].ids[0];
  assert.ok(!(await page.locator("body").innerText()).includes(first));
  const pad = page.locator("canvas").first();
  const ink = () =>
    pad.evaluate((c) =>
      c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height)
        .data.some((n) => n),
    );
  await page.getByRole("img", { name: "Ô viết 1" }).tap();
  await page.waitForTimeout(120);
  assert.ok(await ink());
  await click("Hoàn tác");
  assert.ok(!(await ink()));
  const box = await pad.boundingBox();
  await page.mouse.move(box.x + 50, box.y + 50);
  await page.mouse.down();
  await page.mouse.move(box.x + 120, box.y + 120, { steps: 12 });
  await page.mouse.up();
  await click("Xem đáp án");
  await page.getByText(first, { exact: true }).waitFor();
  await page.waitForTimeout(100);
  assert.ok(await ink());
  await click("Không nhớ");
  await click("Tiếp tục");
  await open();
  await click("Tiếp tục");
  for (let i = 0; i < 4; i++) {
    await click("Xem đáp án");
    await click("Nhớ");
    await click("Tiếp tục");
  }
  await page.getByText("Bạn nhớ 4/5 chữ").waitFor();
  await click("Về hôm nay");
  await click("Hồ sơ 1");
  await click("Hồ sơ 2");
  await page.getByText("Bắt đầu từ lớp nào?").waitFor();
  assert.equal((await profile()).events.length, 5);
  assert.equal(
    await page.evaluate(() => localStorage.getItem("kanken.v1.2")),
    null,
  );
  console.log(
    "Phone setup, tap, undo, stroke, comparison, resume, results and profile separation passed",
  );
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.evaluate(() => {
    const p = {
      settings: { grade: 1, budget: 5, revisit: false, mode: "compound" },
      session: 0,
      queue: [],
      events: ["学", "校"].map((id) => ({
        ids: [id],
        word: "",
        session: 0,
        at: Date.now() - 86400000,
        answers: [true],
      })),
    };
    localStorage.setItem("kanken.v1.2", JSON.stringify(p));
  });
  await open();
  await click("Bắt đầu luyện viết");
  await click("Xem đáp án");
  await button("Nhớ").first().click();
  assert.ok(await button("Tiếp tục").isDisabled());
  await button("Không nhớ").last().click();
  await click("Tiếp tục");
  await page.getByText("Bạn nhớ 1/2 chữ").waitFor();
  assert.deepEqual(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("kanken.v1.2")).events.at(-1).answers,
    ),
    [true, false],
  );
  assert.deepEqual(errors, []);
  console.log("Tablet compound grading passed");
} finally {
  await browser.close();
}
