import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import {
  accountHeaders,
  fixture,
  login,
  openApp,
  origin,
  progress,
} from "./browser-account.mjs";

const browser = await chromium.launch();
try {
  const initial = {
    settings: { grade: 3, budget: 5, revisit: true, mode: "mixed" },
    queue: [],
    events: [],
    session: 0,
  };
  const account = await fixture(initial);
  const other = await fixture();
  const a = await browser.newPage();
  const b = await browser.newPage();
  await a.goto(origin + "/");
  await a.getByLabel("Tên đăng nhập").fill(account.username);
  await a.getByLabel("Mật khẩu").fill(account.password);
  await a.getByRole("button", { name: "Đăng nhập" }).click();
  await a.getByRole("heading", { name: "Hôm nay" }).waitFor();
  await login(b, account);
  await openApp(b);
  const headers = accountHeaders(account);
  const update = (revision, budget, id = randomUUID()) =>
    a.request.put(origin + "/api/progress", {
      headers,
      data: {
        revision,
        id,
        progress: { ...initial, settings: { ...initial.settings, budget } },
      },
    });
  const key = randomUUID();
  const first = await update(1, 7, key);
  assert.equal(first.status(), 200);
  assert.equal((await first.json()).revision, 2);
  assert.equal((await (await update(1, 7, key)).json()).revision, 2);
  assert.equal((await update(1, 9)).status(), 409);
  assert.equal((await update(2, -1)).status(), 400);
  assert.equal(
    (
      await a.request.get(origin + "/api/progress", {
        headers: accountHeaders(other),
      })
    ).status(),
    401,
  );
  await b.context().setOffline(true);
  await b.getByText(account.username, { exact: true }).click();
  await b.getByRole("button", { name: "Tùy chọn" }).click();
  await b.getByLabel("Số chữ mới mỗi ngày").fill("11");
  await b.getByRole("button", { name: "Lưu thay đổi" }).click();
  await b.getByText(/Mất kết nối/).waitFor();
  await b.context().setOffline(false);
  await b
    .getByRole("heading", { name: "Có thay đổi trên hai thiết bị" })
    .waitFor();
  assert.match(
    await b
      .getByText(/Bản trên thiết bị/)
      .first()
      .textContent(),
    /\d/,
  );
  assert.match(
    await b
      .getByText(/Bản trên máy chủ/)
      .first()
      .textContent(),
    /\d/,
  );
  let release;
  const paused = new Promise((resolve) => {
    release = resolve;
  });
  await b.route(
    "**/api/progress",
    async (route) => {
      await paused;
      await route.continue();
    },
    { times: 1 },
  );
  await b.getByRole("button", { name: "Giữ bản trên thiết bị" }).click();
  await b.getByRole("progressbar", { name: "Đồng bộ tiến độ" }).waitFor();
  release();

  await b.waitForFunction(
    (id) => !localStorage.getItem("kanken.sync.v1." + id),
    account.id,
  );
  assert.equal((await progress(b, account)).settings.budget, 11);
  await a.getByText(account.username, { exact: true }).click();
  await a.getByRole("button", { name: "Tùy chọn" }).click();
  await a.getByLabel("Số chữ mới mỗi ngày").fill("12");
  await a.getByRole("button", { name: "Lưu thay đổi" }).click();
  await a
    .getByRole("heading", { name: "Có thay đổi trên hai thiết bị" })
    .waitFor();
  await a.getByRole("button", { name: "Dùng bản trên máy chủ" }).click();
  assert.equal((await progress(a, account)).settings.budget, 11);
  console.log(
    "Username login, account scope, version retries, offline edits and both conflict choices passed",
  );
} finally {
  await browser.close();
}
