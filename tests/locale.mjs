import { login, openApp, progress } from "./browser-account.mjs";
import assert from "node:assert/strict";
import { webkit } from "playwright";

const browser = await webkit.launch();
try {
  const page = await browser.newPage({
    hasTouch: true,
    viewport: { width: 320, height: 700 },
    locale: "en-US",
  });
  const account = await login(page);
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const load = () => openApp(page);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const language = () => page.locator("html").getAttribute("lang");
  const snapshot = async () => await progress(page, account);
  const fits = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth === innerWidth,
      ),
    );
  const font = (locator) =>
    locator.evaluate((el) => getComputedStyle(el).fontFamily);

  await load();
  assert.equal(await language(), "vi");
  const skip = page.getByRole("link", { name: "Đến nội dung chính" });
  await skip.focus();
  assert.ok(await skip.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "main-content",
  );
  await page
    .getByRole("combobox", { name: "Ngôn ngữ giao diện" })
    .selectOption("en");
  assert.equal(await language(), "en");
  assert.equal(await page.title(), "Kanken · Kanji writing practice");
  assert.doesNotMatch(
    await font(page.locator(".grade-option [lang=ja]").first()),
    /Yomogi/,
  );
  await fits();
  await page.getByText("Grade 6", { exact: true }).click();
  await button("Continue").click();
  assert.ok(
    await page
      .getByRole("checkbox", {
        name: "Review grade 4 and 5 in the first session",
      })
      .isChecked(),
  );
  await button("5").click();
  await button("Start writing practice").click();
  await button("Use finger").click();
  await button("Reveal answer").click();
  assert.match(await font(page.locator(".answer .handwriting")), /Yomogi/);
  await button("Trace").click();
  const description = await page
    .getByRole("img", { name: "Writing cell 1" })
    .evaluate(
      (cell) =>
        document.getElementById(cell.getAttribute("aria-describedby"))
          ?.textContent,
    );
  assert.match(description, /^Answer · /);
  await fits();
  await button("Remembered").click();
  for (let i = 0; i < 4; i++) await button("Save for later").click();
  await page.getByRole("heading", { name: "Waiting for the next review" }).waitFor();
  await page.clock.setFixedTime(Date.now() + 11 * 60000);
  await button("Reveal answer").click();
  await button("Remembered").click();
  await page
    .getByRole("heading", { name: "You remembered 1/1 kanji" })
    .waitFor();
  const worksheet = button("Practice this kanji");
  await worksheet.click();
  assert.equal(
    await page.getByRole("img", { name: /Practice cell/ }).count(),
    10,
  );
  await page.keyboard.press("Escape");
  assert.ok(await worksheet.evaluate((el) => el === document.activeElement));
  await button("Back to today").click();
  const stored = await snapshot();
  await load();
  assert.equal(await language(), "en");
  await page.getByRole("heading", { name: "Today" }).waitFor();
  await page.getByText(/Next review in/).waitFor();
  await page
    .getByRole("combobox", { name: "Interface language" })
    .selectOption("vi");
  assert.equal(await language(), "vi");
  assert.deepEqual(await snapshot(), stored);
  assert.deepEqual(errors, []);
  console.log(
    "Vietnamese default, English study flow, keyboard focus, and language persistence passed",
  );
} finally {
  await browser.close();
}
