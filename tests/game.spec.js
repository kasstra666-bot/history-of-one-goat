const { test, expect } = require("@playwright/test");

test.beforeEach(async ({ page }) => {
  await page.goto("/?test=1");
  await expect(page.locator("#game")).toBeVisible();
  await page.waitForFunction(() => Boolean(window.__goatTest));
});

test("loads without page errors and renders the game canvas", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.reload();
  await expect(page.locator("#game")).toBeVisible();
  await page.waitForTimeout(150);
  expect(errors).toEqual([]);
});

test("physical WASD keys work regardless of keyboard layout", async ({ page }) => {
  const before = await page.evaluate(() => window.__goatTest.player());
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "ц", code: "KeyW", bubbles: true })));
  await page.waitForTimeout(220);
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keyup", { key: "ц", code: "KeyW", bubbles: true })));
  const after = await page.evaluate(() => window.__goatTest.player());
  expect(after.y).toBeLessThan(before.y - 8);
});

test("physical Q key triggers the affectionate phrase on a Russian layout", async ({ page }) => {
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "й", code: "KeyQ", bubbles: true })));
  expect(await page.evaluate(() => window.__goatTest.affection())).toBe("кис ♥");
});

test("physical E key opens the first-meeting scene when nearby", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(210, 210));
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "у", code: "KeyE", bubbles: true })));
  await expect(page.locator("#restaurant-scene")).toBeVisible();
  await expect(page.locator(".game-shell")).toBeHidden();
});

test("restaurant hotspot, save, return and album flow work", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(210, 210));
  await page.keyboard.press("e");
  await page.locator('[data-object="af"]').click();
  await expect(page.locator("#object-title")).toHaveText("Ваш секретный язык");
  await page.locator("#restaurant-save").click();
  await expect(page.locator("#object-title")).toHaveText("Воспоминание сохранено");
  await page.locator("#restaurant-exit").click();
  await page.locator("#album-toggle").click();
  await expect(page.locator("#album-list")).toContainText("Японский домик");
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("japan");
});

test("mobile directional controls move the heroine", async ({ page }) => {
  const before = await page.evaluate(() => window.__goatTest.player());
  const right = page.locator('[data-dir="right"]');
  await right.dispatchEvent("pointerdown", { pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, buttons: 1, clientX: 0, clientY: 0 });
  await page.waitForTimeout(220);
  await right.dispatchEvent("pointerup", { pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, buttons: 0, clientX: 0, clientY: 0 });
  const after = await page.evaluate(() => window.__goatTest.player());
  expect(after.x).toBeGreaterThan(before.x + 8);
});
