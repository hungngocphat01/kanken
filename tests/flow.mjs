import { fixture, login, openApp, progress } from "./browser-account.mjs";
import assert from "node:assert/strict";
import { webkit } from "playwright";
const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  let account = await login(page);
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const click = (name) => button(name).click();
  const open = async () => {
    await openApp(page);
  };
  const profile = () => progress(page, account);
  await open();
  await page.getByText("Lớp 6").click();
  await click("Tiếp tục");
  assert.ok(
    await page
      .getByRole("checkbox", {
        name: "Ôn chữ lớp 4 và 5 trong buổi đầu",
        exact: true,
      })
      .isChecked(),
  );
  await click("5");
  await click("Bắt đầu luyện viết");
  await button("Xem đáp án").waitFor();
  const first = (await profile()).queue[0].ids[0];
  assert.ok(!(await page.locator("body").innerText()).includes(first));
  const title = await page.getByRole("heading").boundingBox();
  await page.mouse.move(title.x + 2, title.y + title.height / 2);
  await page.mouse.down();
  await page.mouse.move(title.x + title.width - 2, title.y + title.height / 2, {
    steps: 8,
  });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => getSelection().toString()), "");
  const pad = page.locator("canvas").first();
  const ink = () =>
    pad.evaluate((c) =>
      c
        .getContext("2d")
        .getImageData(0, 0, c.width, c.height)
        .data.some((n) => n),
    );
  await page.getByRole("img", { name: "Ô viết 1" }).tap();
  assert.equal(
    await button("Dùng ngón tay").getAttribute("aria-pressed"),
    "false",
  );
  assert.ok(!(await ink()));
  await click("Dùng ngón tay");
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
  await page
    .getByText(first, { exact: true })
    .filter({ visible: true })
    .waitFor();
  await page.waitForTimeout(100);
  assert.ok(await ink());
  assert.equal(await button("Nhớ").innerText(), "");
  await click("Nhớ");
  await button("Xem đáp án").waitFor();
  await page.getByRole("img", { name: "Ô viết 1" }).tap();
  await click("Quay lại chữ trước");
  await page
    .getByText(first, { exact: true })
    .filter({ visible: true })
    .waitFor();
  await page.waitForTimeout(100);
  assert.ok(await ink());
  assert.equal((await profile()).events.length, 0);
  await click("Không nhớ");
  await click("Xóa hết");
  assert.equal((await pad.boundingBox()).width, box.width);
  assert.ok(!(await ink()));
  await click("Viết đè");
  assert.equal((await pad.boundingBox()).width, box.width);
  await page.getByRole("img", { name: "Ô viết 1" }).tap();
  assert.ok(await ink());
  await click("Cạnh nhau");
  assert.ok(await ink());
  await click("Viết đè");
  await click("Tiếp tục");
  await button("Xem đáp án").waitFor();
  await page.waitForTimeout(100);
  assert.ok(await ink());
  assert.deepEqual(
    (await profile()).events.map((e) => e.answers),
    [[false]],
  );
  await open();
  await click("Tiếp tục");
  assert.equal(
    await button("Dùng ngón tay").getAttribute("aria-pressed"),
    "true",
  );
  for (let i = 0; i < 4; i++) {
    await click("Xem đáp án");
    assert.equal(await button("Viết đè").getAttribute("aria-pressed"), "true");
    await click("Nhớ");
  }
  await page.getByText("Bạn nhớ 4/5 chữ").waitFor();
  await click("Về hôm nay");
  await page.getByText(/Lượt ôn tiếp theo/).waitFor();
  await click("Tùy chọn");
  await page.getByLabel("Số chữ mới mỗi ngày").fill("7");
  await click("Lưu thay đổi");
  await click("Học thêm hôm nay");
  await page.getByLabel("Số chữ mới muốn thêm").fill("2");
  await click("Thêm chữ");
  await page.getByText(/5\/9 chữ mới hôm nay/).waitFor();
  await click("Bắt đầu luyện viết");
  await click("Để buổi sau");
  await click("Đã thuộc vĩnh viễn");
  await click("Đã thuộc");
  assert.deepEqual(
    (await profile()).events.slice(-2).map((e) => e.answers[0]),
    ["bury", "mastered"],
  );
  await click("Quay lại chữ trước");
  await click("Quay lại chữ trước");
  await click("Tạm dừng");
  assert.equal((await profile()).events.length, 5);
  await click("Đăng xuất");
  await page.getByRole("heading", { name: "Đăng nhập" }).waitFor();
  const guest = await login(page);
  await open();
  await page.getByText("Bắt đầu từ lớp nào?").waitFor();
  assert.equal(await progress(page, guest), null);
  console.log("Phone study and account isolation passed");
  account = await fixture({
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
  });
  await login(page, account);
  await open();
  await page.setViewportSize({ width: 402, height: 690 });
  await click("Bắt đầu luyện viết");
  // Let the initial tool labels close before checking the normal layout.
  await page.waitForFunction(() => !document.querySelector(".rail.showLabels"));
  const firstCell = page.getByRole("img", { name: "Ô viết 1", exact: true });
  const secondCell = page.getByRole("img", { name: "Ô viết 2", exact: true });
  const recallWidth = (await firstCell.boundingBox()).width;
  await click("Xem đáp án");
  await page.getByText("学", { exact: true }).waitFor();
  const revealedWidth = (await firstCell.boundingBox()).width;
  assert.ok(revealedWidth > recallWidth * 1.8);
  const rating = await button("Nhớ").boundingBox();
  assert.ok(rating.y + rating.height <= 690);
  await click("Không nhớ");
  assert.equal((await firstCell.boundingBox()).width, revealedWidth);
  await click("Quay lại chữ trước");
  assert.equal((await firstCell.boundingBox()).width, revealedWidth);
  assert.ok(await secondCell.isHidden());
  await page.setViewportSize({ width: 820, height: 1180 });
  await click("Nhớ");
  await page.getByText("校", { exact: true }).waitFor();
  await click("Quay lại chữ trước");
  await page.getByText("学", { exact: true }).waitFor();
  await click("Nhớ");
  await click("Nhớ");
  await page.getByText("Bạn nhớ 2/2 chữ").waitFor();
  await click("Quay lại chữ trước");
  await page.getByText("校", { exact: true }).waitFor();
  await click("Không nhớ");
  await click("Tiếp tục");
  await page.getByText("Bạn nhớ 1/2 chữ").waitFor();
  assert.deepEqual((await profile()).events.at(-1).answers, [true, false]);
  assert.deepEqual(errors, []);
  console.log("Tablet compound grading passed");
} finally {
  await browser.close();
}
