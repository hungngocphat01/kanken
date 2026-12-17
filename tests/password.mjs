import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import {
  accountHeaders,
  fixture,
  login,
  openApp,
  origin,
} from "./browser-account.mjs";

const browser = await chromium.launch();
try {
  const account = await fixture();
  const current = await browser.newPage();
  const other = await browser.newPage();
  await login(current, account);
  await login(other, account);
  await openApp(current);
  const cookie = async () =>
    (await current.context().cookies()).find(
      ({ name }) => name === "kanken_session",
    )?.value;
  const previous = await cookie();
  assert.equal(await current.getByRole("link", { name: "Đổi mật khẩu" }).isVisible(), false);
  await current.getByText(account.username, { exact: true }).click();
  await current.getByRole("link", { name: "Đổi mật khẩu" }).click();
  const next = randomUUID();
  const submit = async (password, confirm = next) => {
    await current.getByLabel("Mật khẩu hiện tại").fill(password);
    await current.getByLabel("Mật khẩu mới", { exact: true }).fill(next);
    await current.getByLabel("Nhập lại mật khẩu mới").fill(confirm);
    await current.getByRole("button", { name: "Đổi mật khẩu" }).click();
  };
  await submit(account.password, randomUUID());
  await current.getByText("Hai mật khẩu mới không khớp.").waitFor();
  await submit(randomUUID());
  await current.getByText("Mật khẩu hiện tại không đúng.").waitFor();
  await submit(account.password);
  await current
    .getByRole("status")
    .getByText(/Đã đổi mật khẩu/)
    .waitFor();
  assert.ok(await cookie());
  assert.notEqual(await cookie(), previous);
  assert.equal(
    (
      await current.request.get(origin + "/api/progress", {
        headers: accountHeaders(account),
      })
    ).status(),
    200,
  );
  assert.equal(
    (
      await other.request.get(origin + "/api/progress", {
        headers: accountHeaders(account),
      })
    ).status(),
    401,
  );
  const oldLogin = await other.request.post(origin + "/login", {
    headers: { origin, accept: "text/html" },
    form: { username: account.username, password: account.password },
    maxRedirects: 0,
  });
  assert.equal(oldLogin.status(), 400);
  await login(other, { ...account, password: next });
  console.log(
    "Password confirmation, current password, session rotation and new sign-in passed",
  );
} finally {
  await browser.close();
}
