const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");

test.setTimeout(60000);
test.beforeEach(async ({ page }) => {
  await page.goto("/?test=1");
  await expect(page.locator("#game")).toBeVisible();
  await page.waitForFunction(() => Boolean(window.__goatTest));
});


test("memory album shows reading progress for every chapter and full completion for saved memories", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("goat-memories", JSON.stringify(["japan","arena"]));
    localStorage.setItem("goat-story-progress", JSON.stringify({klyuchi:1,arena:2,home:0}));
  });
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await page.locator("#album-toggle").click();

  const klyuchi=page.locator('[data-chapter-id="klyuchi"]');
  await expect(klyuchi.locator(".album-reading-label")).toHaveText("ПРОЧИТАНО: МОМЕНТ 2 ИЗ 4");
  await expect(klyuchi.locator(".album-reading-track")).toHaveAttribute("aria-valuenow","2");
  const klyuchiWidth=await klyuchi.locator(".album-reading-track i").evaluate(el=>parseFloat(el.style.width));
  expect(klyuchiWidth).toBe(50);

  const arena=page.locator('[data-chapter-id="arena"]');
  await expect(arena.locator(".album-reading-label")).toHaveText("ГЛАВА СОХРАНЕНА");
  await expect(arena.locator(".album-reading-track")).toHaveAttribute("aria-valuenow","4");
  const home=page.locator('[data-chapter-id="home"]');
  await expect(home.locator(".album-reading-label")).toHaveText("ПРОЧИТАНО: МОМЕНТ 1 ИЗ 4");
  await expect(page.locator('[data-chapter-id="japan"] .album-reading-label')).toHaveText("6 МОМЕНТОВ ПЕРВОЙ ВСТРЕЧИ");
});

test("chapter discoveries persist, appear in the album, and restore their explored state", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(745,120));
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.keyboard.press("e");
  const firstDetail=page.locator("#scene-interactions button").first();
  await expect(firstDetail).toHaveAttribute("aria-pressed","false");
  await firstDetail.click();
  await expect(firstDetail).toHaveAttribute("aria-pressed","true");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("goat-discovered-details")).klyuchi)).toEqual(["klyuchi:0"]);
  await page.locator("#dialog-close").click();
  await page.locator("#album-toggle").click();
  const card=page.locator('[data-chapter-id="klyuchi"]');
  await expect(card.locator(".album-discovery-label")).toHaveText("ИССЛЕДОВАНО ДЕТАЛЕЙ: 1 ИЗ 3");
  await expect(card.locator('[aria-label^="Исследованные детали"]')).toHaveAttribute("aria-valuenow","1");
  await page.locator("#close-album").click();
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await page.evaluate(() => window.__goatTest.setPlayer(745,120));
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.keyboard.press("e");
  await expect(page.locator("#scene-interactions button").first()).toHaveAttribute("aria-pressed","true");
});

test("discovered details merge between tabs without losing older discoveries", async ({ page, context }) => {
  const stale=await context.newPage();
  await stale.goto("/?test=1");
  await stale.waitForFunction(() => Boolean(window.__goatTest));
  await page.evaluate(() => localStorage.setItem("goat-discovered-details",JSON.stringify({klyuchi:["klyuchi:0","klyuchi:1"]})));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await stale.evaluate(() => localStorage.setItem("goat-discovered-details",JSON.stringify({klyuchi:["klyuchi:0","klyuchi:2"]})));
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("goat-discovered-details")).klyuchi.sort())).toEqual(["klyuchi:0","klyuchi:1","klyuchi:2"]);
  await stale.close();
});

test("chapter reading position survives reload and continue story resumes the exact moment", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan"])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  const place=await page.evaluate(() => window.__goatTest.locations().find(item => item.id === "klyuchi"));
  await page.evaluate(({x,y}) => window.__goatTest.setPlayer(x,y), place);
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog-step")).toHaveText("Момент 1 из 4");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-step")).toHaveText("Момент 2 из 4");
  expect(await page.evaluate(() => window.__goatTest.storyProgress().klyuchi)).toBe(1);
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await expect(page.locator("#continue-story")).toHaveText("Продолжить: Посёлок Ключи · момент 2 из 4 →");
  await page.locator("#continue-story").click();
  await page.evaluate(({x,y}) => window.__goatTest.setPlayer(x,y), place);
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog-step")).toHaveText("Момент 2 из 4");
});

test("chapter reading positions merge monotonically between tabs", async ({ page, context }) => {
  const stale=await context.newPage();
  await stale.goto("/?test=1");
  await stale.waitForFunction(() => Boolean(window.__goatTest));
  await page.evaluate(() => {window.__goatTest.recordStoryProgress("klyuchi",2);window.__goatTest.recordStoryProgress("arena",1);});
  await expect.poll(() => stale.evaluate(() => window.__goatTest.storyProgress())).toEqual({klyuchi:2,arena:1});
  await stale.evaluate(() => localStorage.setItem("goat-story-progress", JSON.stringify({klyuchi:0,arena:2})));
  await expect.poll(() => page.evaluate(() => window.__goatTest.storyProgress())).toEqual({klyuchi:2,arena:2});
  await expect.poll(() => stale.evaluate(() => window.__goatTest.storyProgress())).toEqual({klyuchi:2,arena:2});
  await stale.close();
});

test("continue story guides a new player to chapter one and skips saved chapters", async ({ page }) => {
  const button=page.locator("#continue-story");
  await expect(button).toHaveText("Продолжить: Японский домик →");
  await button.click();
  expect(await page.evaluate(() => window.__goatTest.destination())).toBe("japan");
  await page.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan", "klyuchi"])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await expect(button).toHaveText("Продолжить: G-Drive Арена →");
  await button.click();
  expect(await page.evaluate(() => window.__goatTest.destination())).toBe("arena");
});

test("continue story opens the final letter after all nine memories are saved", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan","klyuchi","arena","dk","rink","lenin","iris","studio","home"])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await expect(page.locator("#continue-story")).toHaveText("Прочитать последнее письмо →");
  await page.locator("#continue-story").click();
  await expect(page.locator("#dialog-title")).toHaveText("Я собрала нашу историю");
  await expect(page.locator("#dialog-kicker")).toHaveText("ПОСЛЕДНЯЯ СТРАНИЦА");
});

test("sound control toggles optional winter ambience and exposes its state", async ({ page }) => {
  const sound = page.locator("#sound-toggle");
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => window.__goatTest.audioEnabled())).toBe(true);
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(() => window.__goatTest.audioEnabled())).toBe(false);
});

test("reduced-motion preference stops decorative snow and pulses without disabling movement", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  expect(await page.evaluate(() => window.__goatTest.reducedMotion())).toBe(true);
  const before = await page.evaluate(() => window.__goatTest.player());
  await page.keyboard.down("d");
  await page.waitForTimeout(180);
  await page.keyboard.up("d");
  const after = await page.evaluate(() => window.__goatTest.player());
  expect(after.x).toBeGreaterThan(before.x + 8);
});

test("map panel receives keyboard focus and Escape returns it to the opener", async ({ page }) => {
  await page.locator("#map-toggle").click();
  await expect(page.locator("#close-panel")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#places-list .place-row").last()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator("#close-panel")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#map-toggle")).toBeFocused();
  await expect(page.locator("#places-panel")).not.toHaveClass(/open/);
});

test("memory dialog receives focus and Escape restores the previous control", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(745, 120));
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.locator("#interact").click();
  await expect(page.locator("#dialog")).toHaveClass(/open/);
  await expect(page.locator("#dialog-close")).toBeFocused();
  const firstDialogButton=page.locator("#dialog-close");
  const lastDialogButton=page.locator("#dialog-done");
  await firstDialogButton.focus({ preventScroll: true });
  await page.keyboard.press("Shift+Tab");
  await expect(lastDialogButton).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(firstDialogButton).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#interact")).toBeFocused();
  await expect(page.locator("#dialog")).not.toHaveClass(/open/);
});

test("the game is narrated from the heroine's first-person perspective", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(745, 120));
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.locator("#interact").click();
  await expect(page.locator("#dialog-title")).toHaveText("Он приехал без приглашения");
  await expect(page.locator("#dialog-text")).toContainText("Я сказала ему, что скучаю");
  await page.locator("#dialog-close").click();
  await page.evaluate(() => window.__goatTest.setPlayer(710, 390));
  await page.waitForFunction(() => window.__goatTest.nearby() === "arena");
  await page.locator("#interact").click();
  await expect(page.locator("#dialog-text")).toContainText("Мои родители подарили мне два билета");
  await expect(page.locator("#dialog-text")).not.toContainText("ты смотрел");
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
  await page.waitForFunction(() => window.__goatTest.nearby() === "japan");
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "у", code: "KeyE", bubbles: true })));
  await expect(page.locator("#restaurant-scene")).toBeVisible();
  await expect(page.locator(".game-shell")).toBeHidden();
});


test("Q and E work when the browser reports Russian key labels without physical codes", async ({ page }) => {
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "й", bubbles: true })));
  expect(await page.evaluate(() => window.__goatTest.affection())).toBe("кис ♥");
  await page.evaluate(() => window.__goatTest.setPlayer(210, 210));
  await page.waitForFunction(() => window.__goatTest.nearby() === "japan");
  await page.evaluate(() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "у", bubbles: true })));
  await expect(page.locator("#restaurant-scene")).toBeVisible();
});

test("restaurant save, chapter handoff and saved state persist", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(210, 210));
  await page.waitForFunction(() => window.__goatTest.nearby() === "japan");
  await page.keyboard.press("e");
  await expect(page.locator("#restaurant-scene")).toBeVisible();
  await page.locator('[data-object="af"]').click();
  await expect(page.locator("#object-title")).toHaveText("Ваш секретный язык");
  await page.locator("#restaurant-save").click();
  await expect(page.locator("#object-title")).toHaveText("Воспоминание сохранено");
  await expect(page.locator("#restaurant-next")).toBeVisible();
  await page.locator("#restaurant-next").click();
  expect(await page.evaluate(() => window.__goatTest.destination())).toBe("klyuchi");
  await expect(page.locator("#restaurant-scene")).toBeHidden();
  await page.locator("#album-toggle").click();
  await expect(page.locator("#album-list")).toContainText("Японский домик");
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("japan");
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("japan");
  await page.evaluate(() => window.__goatTest.setPlayer(210, 210));
  await page.waitForFunction(() => window.__goatTest.nearby() === "japan");
  await page.keyboard.press("e");
  await expect(page.locator("#restaurant-next")).toBeVisible();
  await expect(page.locator("#restaurant-save")).toHaveText("Сохранено ✓");
});


test("each confirmed city memory opens its own illustrated chapter", async ({ page }) => {
  const places = await page.evaluate(() => window.__goatTest.locations().filter(p => p.id !== "japan"));
  for (const place of places) {
    await page.evaluate(({ x, y }) => window.__goatTest.setPlayer(x, y), place);
    await page.waitForFunction(id => window.__goatTest.nearby() === id, place.id);
    await page.keyboard.press("e");
    await expect(page.locator("#dialog")).toHaveClass(/open/);
    await expect(page.locator("#dialog-art")).toHaveAttribute("data-scene", place.id);
    await expect(page.locator("#dialog-art-caption")).not.toBeEmpty();
    await page.locator("#dialog-close").click();
  }
});

test("choosing a place starts a walk instead of teleporting into its memory", async ({ page }) => {
  const before = await page.evaluate(() => window.__goatTest.player());
  await page.locator("#map-toggle").click();
  await page.locator("#places-list .place-row").nth(1).click();
  expect(await page.evaluate(() => window.__goatTest.destination())).toBe("klyuchi");
  await page.waitForFunction(({x,y}) => { const p=window.__goatTest.player(); return p.x>x+20 && p.y<y-10; }, {x:before.x,y:before.y}, {timeout:3000});
  const after = await page.evaluate(() => window.__goatTest.player());
  expect(after.x).toBeGreaterThan(before.x + 20);
  expect(after.y).toBeLessThan(before.y - 10);
  await page.keyboard.down("a");
  await page.waitForTimeout(80);
  expect(await page.evaluate(() => window.__goatTest.destination())).toBeNull();
  await page.keyboard.up("a");
});

test("hovering a map marker highlights it and explains the click action", async ({ page }) => {
  const marker = await page.evaluate(() => {
    const rect = document.querySelector("#game").getBoundingClientRect();
    return { x: rect.left + 710 / 960 * rect.width, y: rect.top + 390 / 600 * rect.height };
  });
  await page.mouse.move(marker.x, marker.y);
  expect(await page.evaluate(() => window.__goatTest.hoveredLocation())).toBe("arena");
  await expect(page.locator("#game")).toHaveCSS("cursor", "pointer");
  await expect(page.locator("#hint")).toContainText("Нажмите на маркер");
  await page.mouse.move(20, 20);
  expect(await page.evaluate(() => window.__goatTest.hoveredLocation())).toBeNull();
});

test("tapping a map marker on mobile starts a walk to that place", async ({ page, isMobile }) => {
  test.skip(!isMobile, "This interaction is verified in the mobile browser project");
  const marker = await page.evaluate(() => {
    const rect = document.querySelector("#game").getBoundingClientRect();
    return { x: rect.left + 710 / 960 * rect.width, y: rect.top + 390 / 600 * rect.height };
  });
  await page.touchscreen.tap(marker.x, marker.y);
  expect(await page.evaluate(() => window.__goatTest.destination())).toBe("arena");
  const before = await page.evaluate(() => window.__goatTest.player());
  await page.waitForFunction(({ x, y }) => {
    const current = window.__goatTest.player();
    return Math.hypot(current.x - x, current.y - y) > 10;
  }, before, { timeout: 2000 });
  const after = await page.evaluate(() => window.__goatTest.player());
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(10);
});

test("clicking a map marker starts a walk to that place", async ({ page }) => {
  const marker = await page.evaluate(() => {
    const rect = document.querySelector("#game").getBoundingClientRect();
    return { x: rect.left + 710 / 960 * rect.width, y: rect.top + 390 / 600 * rect.height };
  });
  await page.mouse.click(marker.x, marker.y);
  expect(await page.evaluate(() => window.__goatTest.destination())).toBe("arena");
  const before = await page.evaluate(() => window.__goatTest.player());
  await page.waitForTimeout(260);
  const after = await page.evaluate(() => window.__goatTest.player());
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(10);
});

test("arrival at a selected place enables its memory interaction", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(675, 190));
  await page.locator("#map-toggle").click();
  await page.locator("#places-list .place-row").nth(1).click();
  await page.waitForFunction(() => window.__goatTest.arrival() === "Посёлок Ключи");
  await expect(page.locator("#interact")).toBeEnabled();
  await expect(page.locator("#interact")).toContainText("Открыть воспоминание");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog")).toHaveClass(/open/);
  await expect(page.locator("#dialog-title")).toHaveText("Он приехал без приглашения");
});

test("mobile directional control stops cleanly when the finger is released or cancelled", async ({ page, isMobile }) => {
  test.skip(!isMobile, "This control is only displayed in the mobile layout");
  const right = page.locator('[data-dir="right"]');
  await right.scrollIntoViewIfNeeded();
  const bounds = await right.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => window.__goatTest.movementActive());
  await page.mouse.up();
  await page.waitForFunction(() => !window.__goatTest.movementActive());

  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => window.__goatTest.movementActive());
  await right.dispatchEvent("pointercancel", { pointerId: 1, pointerType: "touch", bubbles: true });
  await page.waitForFunction(() => !window.__goatTest.movementActive());

  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => window.__goatTest.movementActive());
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.waitForFunction(() => !window.__goatTest.movementActive());
  await page.mouse.up();
});

test("mobile directional controls move the heroine", async ({ page, isMobile }) => {
  test.skip(!isMobile, "This control is only displayed in the mobile layout");
  const before = await page.evaluate(() => window.__goatTest.player());
  const right = page.locator('[data-dir="right"]');
  await right.scrollIntoViewIfNeeded();
  const bounds = await right.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(220);
  await page.mouse.up();
  const after = await page.evaluate(() => window.__goatTest.player());
  expect(after.x).toBeGreaterThan(before.x + 8);
});

test("the Klyuchi chapter unfolds the four confirmed moments in order", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(745, 120));
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog")).toHaveClass(/open/);
  await expect(page.locator("#dialog-title")).toHaveText("Он приехал без приглашения");
  await expect(page.locator("#dialog-text")).toContainText("сказала ему, что скучаю");
  await expect(page.locator("#dialog-step")).toHaveText("Момент 1 из 4");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Я всё-таки вышла");
  await expect(page.locator("#dialog-text")).toContainText("не хотела выходить");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Я показала ему посёлок");
  await expect(page.locator("#dialog-text")).toContainText("показала ему Ключи");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Разговор у рельсов");
  await expect(page.locator("#dialog-text")).toContainText("переживала из-за экзаменов");
  await expect(page.locator("#dialog-text")).toContainText("он поддержал меня");
  await expect(page.locator("#dialog-next")).toBeHidden();
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "rails");
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("klyuchi");
});


test("the G-Drive Arena chapter preserves the first cheek kiss as its final moment", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(710, 390));
  await page.waitForFunction(() => window.__goatTest.nearby() === "arena");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog")).toHaveClass(/open/);
  await expect(page.locator("#dialog-title")).toHaveText("Два билета на «Щелкунчика»");
  await expect(page.locator("#dialog-text")).toContainText("Мои родители подарили мне два билета");
  await expect(page.locator("#dialog-text")).toContainText("именно с ним");
  await expect(page.locator("#dialog-step")).toHaveText("Момент 1 из 4");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Мы заговорились");
  await expect(page.locator("#dialog-text")).toContainText("почти забыли о представлении");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Он смотрел на меня");
  await expect(page.locator("#dialog-text")).toContainText("он смотрел только на меня");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Первый поцелуй в щёчку");
  await expect(page.locator("#dialog-text")).toContainText("впервые поцеловала его — в щёчку");
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "arena-kiss");
  await expect(page.locator("#dialog-next")).toBeHidden();
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("arena");
});


test("the New Year's Eve chapter preserves the surprise, satin-blue roses, defining hug and first kiss on the lips", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(825, 190));
  await page.waitForFunction(() => window.__goatTest.nearby() === "dk");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog")).toHaveClass(/open/);
  await expect(page.locator("#dialog-title")).toHaveText("Сюрприз и голубые розы");
  await expect(page.locator("#dialog-text")).toContainText("думала, что его не будет");
  await expect(page.locator("#dialog-text")).toContainText("голубых роз из атласной ленты");
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "dk-roses");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Самое главное объятие");
  await expect(page.locator("#dialog-text")).toContainText("ещё не успел переодеться");
  await expect(page.locator("#dialog-text")).toContainText("самый главный в наших отношениях");
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "dk-hug");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Танцы и праздник");
  await expect(page.locator("#dialog-text")).toContainText("немного выпивали");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Наш первый поцелуй в губы");
  await expect(page.locator("#dialog-text")).toContainText("первый поцелуй именно в губы");
  await expect(page.locator("#dialog-text")).not.toContainText("в щёчку");
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "dk-first-kiss");
  await expect(page.locator("#dialog-next")).toBeHidden();
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("dk");
});

test("the skating chapter preserves the falls and the handmade gift", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(490, 440));
  await page.waitForFunction(() => window.__goatTest.nearby() === "rink");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog")).toHaveClass(/open/);
  await expect(page.locator("#dialog-title")).toHaveText("Я очень хотела на каток");
  await expect(page.locator("#dialog-text")).toContainText("очень просила его");
  await expect(page.locator("#dialog-step")).toHaveText("Момент 1 из 3");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Он не умел кататься");
  await expect(page.locator("#dialog-text")).toContainText("пару раз упал");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Маленький подарок");
  await expect(page.locator("#dialog-text")).toContainText("коробочке из-под «Скандика»");
  await expect(page.locator("#dialog-next")).toBeHidden();
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("rink");
});


test("the Lenin Street memory is a summer-long montage, not a single event", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(390, 160));
  await page.waitForFunction(() => window.__goatTest.nearby() === "lenin");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog")).toHaveClass(/open/);
  await expect(page.locator("#dialog-title")).toHaveText("Целое лето на Ленина");
  await expect(page.locator("#dialog-text")).toContainText("целое лето");
  await expect(page.locator("#dialog-step")).toHaveText("Момент 1 из 4");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Концерты и фестивали");
  await expect(page.locator("#dialog-text")).toContainText("ходили на концерты, фестивали");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Ни одного зеркала");
  await expect(page.locator("#dialog-text")).toContainText("не пропускали ни одного");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Танцы, песни и смех");
  await expect(page.locator("#dialog-text")).toContainText("танцевали, смеялись, шутили, пели");
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "lenin-joy");
  await expect(page.locator("#dialog-next")).toBeHidden();
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("lenin");
});

test("the Lenin summer memory is not saved before its final montage moment", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(390, 160));
  await page.waitForFunction(() => window.__goatTest.nearby() === "lenin");
  await page.keyboard.press("e");
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).not.toContain("lenin");
});


test("the iris surprise preserves the two pendants, two photos and her happiness", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(145, 445));
  await page.waitForFunction(() => window.__goatTest.nearby() === "iris");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog-title")).toHaveText("Сюрприз в Youreyes");
  await expect(page.locator("#dialog-text")).toContainText("я не люблю сюрпризы");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Две фотографии и два кулона");
  await expect(page.locator("#dialog-text")).toContainText("два кулона");
  await expect(page.locator("#dialog-text")).toContainText("две фотографии");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Я была очень рада");
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "iris-gift");
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("iris");
});

test("the photo studio chapter gives the ring before the playful DIY photoshoot", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(285, 520));
  await page.waitForFunction(() => window.__goatTest.nearby() === "studio");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog-title")).toHaveText("Кольцо, которого я ждала");
  await expect(page.locator("#dialog-text")).toContainText("до фотосъёмки");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Сами себе фотографы");
  await expect(page.locator("#dialog-text")).toContainText("Сами выставляли свет");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Смех между кадрами");
  await expect(page.locator("#dialog-text")).toContainText("снимали TikTok");
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("studio");
});

test("the home chapter treats the apartment as a shared lived-in nest, not a luxury interior", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(855, 500));
  await page.waitForFunction(() => window.__goatTest.nearby() === "home");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog-title")).toHaveText("Наше уютное гнёздышко");
  await expect(page.locator("#dialog-text")).toContainText("однокомнатная квартира");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Акварельные шалости");
  await expect(page.locator("#dialog-text")).toContainText("акварелью");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Обычная жизнь вдвоём");
  await expect(page.locator("#dialog-text")).toContainText("иногда ругались");
  await expect(page.locator("#dialog-text")).toContainText("потом мирились");
  await page.locator("#dialog-next").click();
  await expect(page.locator("#dialog-title")).toHaveText("Праздники и тихое счастье");
  await expect(page.locator("#dialog-text")).toContainText("мы были там вместе");
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "home-holidays");
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("home");
});


test("the iris keepsake scene has working photo and pendant interactions", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(145, 445));
  await page.waitForFunction(() => window.__goatTest.nearby() === "iris");
  await page.keyboard.press("e");
  await expect(page.locator("#scene-interactions button")).toHaveCount(2);
  await page.getByRole("button", { name: "Рассмотреть фотографии" }).click();
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "iris-session");
  await expect(page.locator("#dialog-text")).toContainText("две фотографии");
  await page.getByRole("button", { name: "Посмотреть на кулоны" }).click();
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "iris-gift");
  await expect(page.locator("#dialog-text")).toContainText("два кулона");
});

test("the studio scene lets the player set up the shoot and revisit the TikTok moment", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(285, 520));
  await page.waitForFunction(() => window.__goatTest.nearby() === "studio");
  await page.keyboard.press("e");
  await expect(page.locator("#scene-interactions button")).toHaveCount(4);
  await page.getByRole("button", { name: "Выставить свет" }).click();
  await expect(page.locator("#dialog-art-caption")).toHaveText("Мы сами настраивали свет");
  await page.getByRole("button", { name: "Снять TikTok" }).click();
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "studio-fun");
  await expect(page.locator("#dialog-text")).toContainText("шутили и смеялись");
});

test("the home scene offers interactive watercolor, cooking, cleaning and holiday moments", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(855, 500));
  await page.waitForFunction(() => window.__goatTest.nearby() === "home");
  await page.keyboard.press("e");
  await expect(page.locator("#scene-interactions button")).toHaveCount(4);
  await page.getByRole("button", { name: "Акварельные шалости" }).click();
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "home-watercolor");
  await page.getByRole("button", { name: "Приготовить что-нибудь" }).click();
  await expect(page.locator("#dialog-art-caption")).toHaveText("Готовим вместе");
  await page.getByRole("button", { name: "Навести порядок" }).click();
  await expect(page.locator("#dialog-text")).toContainText("вместе убирались");
  await page.getByRole("button", { name: "Вспомнить праздники" }).click();
  await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", "home-holidays");
});


test("illustrated scene hotspots activate the matching memory objects", async ({ page }) => {
 const scenes={klyuchi:["Сюрприз","Посёлок","Рельсы"],arena:["Билеты","Разговор","Лёд","Поцелуй в щёчку"],dk:["Голубые розы","Объятие","Танец","Первый поцелуй"],rink:["Каток","Лёд","Подарок"],lenin:["Летние прогулки","Фестивали","Зеркало","Песни и танцы"],iris:["Фотографии","Два кулона"],studio:["Кольцо","Свет","Камера","TikTok"],home:["Акварель","Готовка","Уборка","Праздники"]};
 for(const [id,labels] of Object.entries(scenes)){
  const place=await page.evaluate(id=>window.__goatTest.locations().find(p=>p.id===id),id);
  await page.evaluate(({x,y})=>window.__goatTest.setPlayer(x,y),place);
  await page.waitForFunction(id=>window.__goatTest.nearby()===id,id);await page.keyboard.press("e");
  const hotspots=page.locator("#dialog-art .scene-hotspot");await expect(hotspots).toHaveCount(labels.length);
  for(let index=0;index<labels.length;index++){
   await hotspots.nth(index).click();
   await expect(hotspots.nth(index)).toHaveAttribute("aria-label","Осмотреть: "+labels[index]);
   await expect(page.locator("#scene-interactions button").nth(index)).toHaveClass(/selected/);
   await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment",/.+/);
  }
  await page.locator("#dialog-close").click();
 }
});


test("album progress can be exported and safely merged from a backup", async ({ page }) => {
  await page.evaluate(() => window.__goatTest.setPlayer(745, 120));
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.keyboard.press("e");
  await page.locator("#scene-interactions button").first().click();
  await page.locator("#dialog-next").click();
  await page.locator("#dialog-next").click();
  await page.locator("#dialog-next").click();
  await page.locator("#dialog-done").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("klyuchi");
  await page.locator("#album-toggle").click();
  const downloadPromise=page.waitForEvent("download");
  await page.locator("#export-progress").click();
  const download=await downloadPromise;
  expect(download.suggestedFilename()).toBe("istoriya-odnoy-kozy-save.json");
  const filePath=await download.path();
  const payload=JSON.parse(await fs.readFile(filePath,"utf8"));
  expect(payload.format).toBe("history-of-one-goat-save");
  expect(payload.version).toBe(3);
  expect(payload.saved).toContain("klyuchi");
  expect(payload.storyProgress.klyuchi).toBe(3);
  expect(payload.discoveries.klyuchi).toContain("klyuchi:0");
  await page.locator("#import-progress-file").setInputFiles({
    name:"backup.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({format:"history-of-one-goat-save",version:1,saved:["arena","unknown-id"]}))
  });
  await expect(page.locator("#save-transfer-status")).toContainText("Добавлено новых воспоминаний: 1");
  expect(await page.evaluate(() => window.__goatTest.saved())).toEqual(expect.arrayContaining(["klyuchi","arena"]));
  const before=await page.evaluate(() => window.__goatTest.saved());
  await page.locator("#import-progress-file").setInputFiles({
    name:"broken.json",mimeType:"application/json",buffer:Buffer.from('{"format":"wrong","version":9,"saved":["home"]}')
  });
  await expect(page.locator("#save-transfer-status")).toContainText("Текущий прогресс не изменён");
  expect(await page.evaluate(() => window.__goatTest.saved())).toEqual(before);
});

test("legacy or corrupted local progress ignores unknown chapter identifiers", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("goat-memories",JSON.stringify(["japan","unknown-id",42,null])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  expect(await page.evaluate(() => window.__goatTest.saved())).toEqual(["japan"]);
});

test("memory album shows all nine chapters in the told order and preserves saved progress", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan","lenin"])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await page.locator("#album-toggle").click();
  const cards = page.locator("#album-list .album-card");
  await expect(cards).toHaveCount(9);
  await expect(cards.nth(0)).toContainText("Японский домик");
  await expect(cards.nth(1)).toContainText("Посёлок Ключи");
  await expect(cards.nth(8)).toContainText("Наше уютное гнёздышко");
  await expect(cards.nth(0)).toHaveAttribute("data-chapter-status", "saved");
  await expect(cards.nth(5)).toHaveAttribute("data-chapter-status", "saved");
  await expect(cards.nth(1)).toHaveAttribute("data-chapter-status", "unvisited");
  expect(await page.evaluate(() => window.__goatTest.saved())).toEqual(["japan","lenin"]);
});

test("finishing a chapter offers a voluntary walking route to the next chapter", async ({ page }) => {
  const place = await page.evaluate(() => window.__goatTest.locations().find(p => p.id === "klyuchi"));
  await page.evaluate(({x,y}) => window.__goatTest.setPlayer(x,y), place);
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.keyboard.press("e");
  await expect(page.locator("#dialog")).toHaveClass(/open/);
  const nextChapter = page.locator("#dialog-next-chapter");
  for (let step = 0; step < 12 && !(await nextChapter.isVisible()); step++) {
    const nextMoment = page.locator("#dialog-next");
    await expect(nextMoment).toBeVisible();
    await nextMoment.click();
  }
  await expect(nextChapter, "The chapter should reach its explicit next-chapter action within 12 moments").toBeVisible();
  await expect(page.locator("#dialog-next-chapter")).toContainText("Сохранить и выбрать следующую главу");
  await page.locator("#dialog-next-chapter").click();
  expect(await page.evaluate(() => window.__goatTest.saved())).toContain("klyuchi");
  expect(await page.evaluate(() => window.__goatTest.destination())).toBe("arena");
});


test("Japanese House plays the six confirmed first-meeting moments as an interactive scene", async ({ page }) => {
 await page.evaluate(() => window.__goatTest.setPlayer(210,210));await page.waitForFunction(()=>window.__goatTest.nearby()==="japan");await page.keyboard.press("e");await expect(page.locator("#restaurant-scene")).toBeVisible();await expect(page.locator("#restaurant-story-progress")).toHaveText("История ещё не началась");
 const next=page.locator("#restaurant-story-next"),moments=[["Я смутилась","покраснела, как помидор"],["Мы обнялись","обнялись и вместе зашли внутрь"],["За одним столиком","заказали суши"],["Облака разошлись","солнечный свет осветил меня"],["Его взгляд","Какие же у неё красивые глаза"]];
 await next.click();await expect(page.locator("#restaurant-moment-title")).toHaveText("Я впервые увидела его");await expect(page.locator(".restaurant-room")).toHaveAttribute("data-story-step","meeting");
 for(const [heading,detail] of moments){await next.click();await expect(page.locator("#restaurant-moment-title")).toHaveText(heading);await expect(page.locator("#restaurant-moment-copy")).toContainText(detail);}
 await expect(page.locator(".restaurant-room")).toHaveAttribute("data-story-step","eyes");await expect(page.locator("#restaurant-story-progress")).toContainText("Момент 6 из 6");await expect(next).toHaveText("Пройти встречу ещё раз");
 await page.locator('[data-object="table"]').click();await expect(page.locator("#object-copy")).toContainText("сидели друг напротив друга");await page.locator("#restaurant-save").click();await expect(page.locator("#restaurant-save")).toHaveText("Сохранено ✓");
 await page.reload();await page.waitForFunction(()=>Boolean(window.__goatTest));await page.evaluate(()=>window.__goatTest.setPlayer(210,210));await page.waitForFunction(()=>window.__goatTest.nearby()==="japan");await page.keyboard.press("e");await expect(page.locator("#restaurant-next")).toBeVisible();await expect(page.locator("#restaurant-save")).toHaveText("Сохранено ✓");
});


test("every chapter opens a wide illustrated scene on desktop and mobile", async ({ page }) => {
  const ids = ["klyuchi","arena","dk","rink","lenin","iris","studio","home"];
  for (const id of ids) {
    const place = await page.evaluate(id => window.__goatTest.locations().find(p => p.id === id), id);
    await page.evaluate(({x,y}) => window.__goatTest.setPlayer(x,y), place);
    await page.waitForFunction(id => window.__goatTest.nearby() === id, id);
    await page.keyboard.press("e");
    await expect(page.locator("#dialog-art")).toHaveAttribute("data-scene", id);
    const box = await page.locator("#dialog-art").boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(170);
    expect(box.width).toBeGreaterThan(250);
    await page.locator("#dialog-close").click();
  }
});

test("the memory progress counter starts with all nine chapters", async ({ page }) => {
  await expect(page.locator("#progress-label")).toHaveText("0 из 9");
});

test("the final letter unlocks only after all nine memories are saved", async ({ page }) => {
  test.setTimeout(180000);
  await page.locator("#album-toggle").click();
  await expect(page.locator(".album-finale")).toHaveCount(0);
  await page.locator("#close-album").click();
  for (const id of ["japan","klyuchi","arena","dk","rink","lenin","iris","studio","home"]) {
    const place=await page.evaluate(id=>window.__goatTest.locations().find(p=>p.id===id),id);
    if(id==="japan"){
      await page.evaluate(()=>window.__goatTest.setPlayer(210,210));
      await page.waitForFunction(()=>window.__goatTest.nearby()==="japan");
      await page.keyboard.press("e");
      await page.locator("#restaurant-story-next").click();
      for(let i=0;i<5;i++) await page.locator("#restaurant-story-next").click();
      await page.locator("#restaurant-save").click();
      await page.locator("#restaurant-exit").click();
    } else {
      await page.evaluate(({x,y})=>window.__goatTest.setPlayer(x,y),place);
      await page.waitForFunction(id=>window.__goatTest.nearby()===id,id);
      await page.keyboard.press("e");
      await expect(page.locator("#dialog")).toHaveClass(/open/);
      const firstStep=await page.locator("#dialog-step").textContent();
      const totalMoments=Number(firstStep.match(/из (\d+)/)?.[1]||0);
      expect(totalMoments).toBeGreaterThan(0);
      for(let moment=1;moment<totalMoments;moment++){
        await expect(page.locator("#dialog-next")).toBeVisible();
        await page.locator("#dialog-next").click();
        await expect(page.locator("#dialog-step")).toHaveText("Момент "+(moment+1)+" из "+totalMoments);
      }
      await page.locator("#dialog-done").click();
      await expect(page.locator("#dialog")).not.toHaveClass(/open/);
    }
    await expect.poll(() => page.evaluate(() => window.__goatTest.saved()), {timeout:10000}).toContain(id);
  }
  expect(await page.evaluate(() => window.__goatTest.saved())).toHaveLength(9);
  await page.locator("#album-toggle").click();
  await expect(page.locator(".album-finale")).toBeVisible();
  await page.locator(".album-finale").click();
  await expect(page.locator("#dialog-title")).toHaveText("Я собрала нашу историю");
  await expect(page.locator("#dialog-text")).toContainText("«Японском домике»");
  await expect(page.locator("#dialog-text")).toContainText("акварелью");
  await page.locator("#dialog-done").click();
  await expect(page.locator("#dialog")).not.toHaveClass(/open/);
});


test("all memory chapters advance through their complete distinct visual moments", async ({ page }) => {
  const expected = {
    klyuchi:["surprise","meeting","village","rails"],
    arena:["arena-tickets","arena-talk","arena-look","arena-kiss"],
    dk:["dk-roses","dk-hug","dk-dance","dk-first-kiss"],
    rink:["rink-arrival","rink-skating","rink-gift"],
    lenin:["lenin-summer","lenin-festivals","lenin-mirrors","lenin-joy"],
    iris:["iris-surprise","iris-session","iris-gift"],
    studio:["studio-ring","studio-setup","studio-fun"],
    home:["home-nest","home-watercolor","home-everyday","home-holidays"]
  };
  for (const [id, moments] of Object.entries(expected)) {
    const place = await page.evaluate(id => window.__goatTest.locations().find(p => p.id === id), id);
    await page.evaluate(({x,y}) => window.__goatTest.setPlayer(x,y), place);
    await page.waitForFunction(id => window.__goatTest.nearby() === id, id);
    await page.keyboard.press("e");
    for (let index=0; index<moments.length; index++) {
      await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", moments[index]);
      if (index < moments.length-1) await page.locator("#dialog-next").click();
    }
    await page.locator("#dialog-close").click();
  }
});

test("Klyuchi, Arena, DK, Rink and Lenin scenes have grounded interactive memory actions", async ({ page }) => {
  const scenes = {
    klyuchi:[
      ["Вспомнить сюрприз","surprise","Я сказала ему, что скучаю"],
      ["Пройтись по посёлку","village","показала ему посёлок"],
      ["Выйти к рельсам","rails","переживала из-за экзаменов"]
    ],
    arena:[
      ["Вспомнить билеты","arena-tickets","два билета"],
      ["Заговориться перед льдом","arena-talk","почти забыли о представлении"],
      ["Посмотреть на него","arena-look","он смотрел на меня"],
      ["Вспомнить поцелуй в щёчку","arena-kiss","в щёчку"]
    ],
    dk:[
      ["Посмотреть на голубые розы","dk-roses","голубых роз"],
      ["Вспомнить объятие","dk-hug","самый главный"],
      ["Вернуться к танцу","dk-dance","танцевали"],
      ["Вспомнить первый поцелуй в губы","dk-first-kiss","первый поцелуй именно в губы"]
    ],
    rink:[
      ["Приехать на каток","rink-arrival","купили билеты"],
      ["Выйти на лёд","rink-skating","пару раз упал"],
      ["Вспомнить коробочку","rink-gift","из-под «Скандика»"]
    ],
    lenin:[
      ["Вернуться в то лето","lenin-summer","целое лето"],
      ["Вспомнить концерты","lenin-festivals","фестивали"],
      ["Найти очередное зеркало","lenin-mirrors","не пропускали ни одного"],
      ["Танцевать и петь","lenin-joy","танцевали, смеялись"]
    ]
  };
  for (const [id, actions] of Object.entries(scenes)) {
    const place = await page.evaluate(id => window.__goatTest.locations().find(p => p.id === id), id);
    await page.evaluate(({x,y}) => window.__goatTest.setPlayer(x,y), place);
    await page.waitForFunction(id => window.__goatTest.nearby() === id, id);
    await page.keyboard.press("e");
    const controls = page.locator("#scene-interactions");
    await expect(controls).toBeVisible();
    await expect(controls.locator("button")).toHaveCount(actions.length);
    for (const [label,moment,copy] of actions) {
      const action = page.getByRole("button", {name:label});
      await action.click();
      await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", moment);
      await expect(page.locator("#dialog-text")).toContainText(copy);
      await expect(action).toHaveClass(/selected/);
    }
    await page.locator("#dialog-close").click();
  }
});

test("all memory chapters show distinct illustrated keepsake hotspots", async ({ page }) => {
  const expected = {
    klyuchi:[["keepsake","Вспомнить сюрприз","surprise"],["village","Пройтись по посёлку","village"],["rails","Выйти к рельсам","rails"]],
    arena:[["tickets","Вспомнить билеты","arena-tickets"],["memory","Заговориться перед льдом","arena-talk"],["ice","Посмотреть на него","arena-look"],["kiss-cheek","Вспомнить поцелуй в щёчку","arena-kiss"]],
    dk:[["blue-roses","Посмотреть на голубые розы","dk-roses"],["embrace","Вспомнить объятие","dk-hug"],["dance","Вернуться к танцу","dk-dance"],["kiss-lips","Вспомнить первый поцелуй в губы","dk-first-kiss"]],
    rink:[["rink","Приехать на каток","rink-arrival"],["skates","Выйти на лёд","rink-skating"],["gift","Вспомнить коробочку","rink-gift"]],
    lenin:[["summer","Вернуться в то лето","lenin-summer"],["festival","Вспомнить концерты","lenin-festivals"],["mirror","Найти очередное зеркало","lenin-mirrors"],["sing","Танцевать и петь","lenin-joy"]],
    iris:[["iris-photo","Рассмотреть фотографии","iris-session"],["pendants","Посмотреть на кулоны","iris-gift"]],
    studio:[["ring","Вспомнить кольцо","studio-ring"],["camera","Выставить свет","studio-setup"],["camera","Настроить камеру","studio-setup"],["video","Снять TikTok","studio-fun"]],
    home:[["watercolor","Акварельные шалости","home-watercolor"],["cooking","Приготовить что-нибудь","home-cooking"],["cleaning","Навести порядок","home-cleaning"],["holiday","Вспомнить праздники","home-holidays"]]
  };
  for (const [id, objects] of Object.entries(expected)) {
    const place = await page.evaluate(id => window.__goatTest.locations().find(p => p.id === id), id);
    await page.evaluate(({x,y}) => window.__goatTest.setPlayer(x,y), place);
    await page.waitForFunction(id => window.__goatTest.nearby() === id, id);
    await page.keyboard.press("e");
    const hotspots = page.locator("#dialog-art .scene-hotspot");
    await expect(hotspots).toHaveCount(objects.length);
    for (let index=0; index<objects.length; index++) {
      const hotspot = hotspots.nth(index);
      await expect(hotspot).toHaveAttribute("data-object", objects[index][0]);
      await expect(hotspot.locator(".hotspot-glyph")).toBeVisible();
      await expect(hotspot.locator(".hotspot-caption")).not.toBeEmpty();
      await expect(hotspot).toHaveAttribute("aria-label", /^Осмотреть: /);
      await hotspot.click();
      const selectedAction = page.locator("#scene-interactions .scene-interaction.selected");
      await expect(selectedAction).toHaveCount(1);
      await expect(selectedAction).toHaveText(objects[index][1]);
      await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", objects[index][2]);
    }
    await page.locator("#dialog-close").click();
  }
});

test("mobile memory hotspots stay inside the scene and respond to touch at compact widths", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile-chromium", "Touch target checks run in the mobile browser project");
  const expected = {
    klyuchi:[["Вспомнить сюрприз","surprise"],["Пройтись по посёлку","village"],["Выйти к рельсам","rails"]],
    arena:[["Вспомнить билеты","arena-tickets"],["Заговориться перед льдом","arena-talk"],["Посмотреть на него","arena-look"],["Вспомнить поцелуй в щёчку","arena-kiss"]],
    dk:[["Посмотреть на голубые розы","dk-roses"],["Вспомнить объятие","dk-hug"],["Вернуться к танцу","dk-dance"],["Вспомнить первый поцелуй в губы","dk-first-kiss"]],
    rink:[["Приехать на каток","rink-arrival"],["Выйти на лёд","rink-skating"],["Вспомнить коробочку","rink-gift"]],
    lenin:[["Вернуться в то лето","lenin-summer"],["Вспомнить концерты","lenin-festivals"],["Найти очередное зеркало","lenin-mirrors"],["Танцевать и петь","lenin-joy"]],
    iris:[["Рассмотреть фотографии","iris-session"],["Посмотреть на кулоны","iris-gift"]],
    studio:[["Вспомнить кольцо","studio-ring"],["Выставить свет","studio-setup"],["Настроить камеру","studio-setup"],["Снять TikTok","studio-fun"]],
    home:[["Акварельные шалости","home-watercolor"],["Приготовить что-нибудь","home-cooking"],["Навести порядок","home-cleaning"],["Вспомнить праздники","home-holidays"]]
  };
  for (const viewport of [{width:360,height:800},{width:390,height:844}]) {
    await page.setViewportSize(viewport);
    for (const [id, actions] of Object.entries(expected)) {
      const place = await page.evaluate(id => window.__goatTest.locations().find(p => p.id === id), id);
      await page.evaluate(({x,y}) => window.__goatTest.setPlayer(x,y), place);
      await page.waitForFunction(id => window.__goatTest.nearby() === id, id);
      await page.keyboard.press("e");
      const art = page.locator("#dialog-art");
      const artBox = await art.boundingBox();
      const hotspots = art.locator(".scene-hotspot");
      await expect(hotspots).toHaveCount(actions.length);
      for (let index=0; index<actions.length; index++) {
        const hotspot = hotspots.nth(index);
        const box = await hotspot.boundingBox();
        expect(box, id + " hotspot " + index + " should have a visible box").not.toBeNull();
        expect(box.x).toBeGreaterThanOrEqual(artBox.x);
        expect(box.y).toBeGreaterThanOrEqual(artBox.y);
        expect(box.x + box.width).toBeLessThanOrEqual(artBox.x + artBox.width + 1);
        expect(box.y + box.height).toBeLessThanOrEqual(artBox.y + artBox.height + 1);
        expect(box.width, id + " hotspot " + index + " should be finger-friendly").toBeGreaterThanOrEqual(44);
        expect(box.height, id + " hotspot " + index + " should be finger-friendly").toBeGreaterThanOrEqual(44);
        for (let otherIndex=0; otherIndex<index; otherIndex++) {
          const other=await hotspots.nth(otherIndex).boundingBox();
          const overlapX=Math.max(0,Math.min(box.x+box.width,other.x+other.width)-Math.max(box.x,other.x));
          const overlapY=Math.max(0,Math.min(box.y+box.height,other.y+other.height)-Math.max(box.y,other.y));
          expect(overlapX===0||overlapY===0, id + " hotspots " + otherIndex + " and " + index + " should not overlap").toBe(true);
        }
        await hotspot.tap();
        await expect(page.locator("#dialog-art")).toHaveAttribute("data-moment", actions[index][1]);
        await expect(page.getByRole("button", {name:actions[index][0]})).toHaveClass(/selected/);
      }
      await page.locator("#dialog-close").click();
    }
  }
});


test("progress synchronizes across open tabs without losing saved chapters", async ({ page, context }) => {
  await page.evaluate(() => {
    localStorage.setItem("goat-memories", JSON.stringify(["japan"]));
  });
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  const secondTab = await context.newPage();
  await secondTab.goto("/?test=1");
  await secondTab.waitForFunction(() => Boolean(window.__goatTest));
  await secondTab.evaluate(() => {
    localStorage.setItem("goat-memories", JSON.stringify(["japan", "klyuchi", "home"]));
  });
  await expect.poll(() => page.evaluate(() => window.__goatTest.saved())).toEqual(["japan", "klyuchi", "home"]);
  await expect(page.locator("#progress-label")).toHaveText("3 из 9");
  await page.locator("#album-toggle").click();
  await expect(page.locator('[data-chapter-id="home"]')).toHaveAttribute("data-chapter-status", "saved");
  await secondTab.close();
});

test("save import merges valid unique memories and reports only newly added chapters", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan"])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await page.locator("#album-toggle").click();
  await page.locator("#import-progress").click();
  await page.locator("#import-progress-file").setInputFiles({
    name: "memories.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({
      format: "history-of-one-goat-save",
      version: 1,
      saved: ["japan", "klyuchi", "home", "unknown", "klyuchi", 42]
    }))
  });
  await expect(page.locator("#save-transfer-status")).toHaveText("Добавлено новых воспоминаний: 2 · восстановлено шагов истории: 0 · исследовано деталей: 0. Текущий прогресс сохранён.");
  expect(await page.evaluate(() => window.__goatTest.saved())).toEqual(["japan", "klyuchi", "home"]);
  await expect(page.locator("#progress-label")).toHaveText("3 из 9");
});

test("invalid save import leaves existing progress untouched", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan"])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await page.locator("#album-toggle").click();
  await page.locator("#import-progress").click();
  await page.locator("#import-progress-file").setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("{not valid json")
  });
  await expect(page.locator("#save-transfer-status")).toHaveText("Не удалось прочитать копию. Текущий прогресс не изменён.");
  expect(await page.evaluate(() => window.__goatTest.saved())).toEqual(["japan"]);
});


test("map and album drawers expose modal dialog semantics while open", async ({ page }) => {
  const map = page.locator("#places-panel");
  await expect(map).toHaveAttribute("role", "dialog");
  await expect(map).toHaveAttribute("aria-modal", "true");
  await expect(map).toHaveAttribute("aria-labelledby", "places-title");
  await page.locator("#map-toggle").click();
  await expect(map).toHaveAttribute("aria-hidden", "false");
  await expect(page.locator("#places-title")).toHaveText("Куда отправимся?");
  await page.keyboard.press("Escape");
  await expect(map).toHaveAttribute("aria-hidden", "true");

  const album = page.locator("#album-panel");
  await expect(album).toHaveAttribute("role", "dialog");
  await expect(album).toHaveAttribute("aria-modal", "true");
  await expect(album).toHaveAttribute("aria-labelledby", "album-title");
  await page.locator("#album-toggle").click();
  await expect(album).toHaveAttribute("aria-hidden", "false");
  await expect(page.locator("#album-title")).toHaveText("Альбом воспоминаний");
  await page.keyboard.press("Escape");
  await expect(album).toHaveAttribute("aria-hidden", "true");
});

test("keyboard input never moves the heroine behind an open map, album, or memory dialog", async ({ page }) => {
  await page.locator("#map-toggle").click();
  const mapPosition = await page.evaluate(() => window.__goatTest.player());
  await page.keyboard.down("d");
  await page.waitForTimeout(180);
  await page.keyboard.up("d");
  expect(await page.evaluate(() => window.__goatTest.player())).toEqual(mapPosition);
  await page.keyboard.press("Escape");

  await page.locator("#album-toggle").click();
  const albumPosition = await page.evaluate(() => window.__goatTest.player());
  await page.keyboard.down("d");
  await page.waitForTimeout(180);
  await page.keyboard.up("d");
  expect(await page.evaluate(() => window.__goatTest.player())).toEqual(albumPosition);
  await page.keyboard.press("Escape");

  await page.evaluate(() => window.__goatTest.setPlayer(745, 120));
  await page.waitForFunction(() => window.__goatTest.nearby() === "klyuchi");
  await page.keyboard.press("e");
  const dialogPosition = await page.evaluate(() => window.__goatTest.player());
  await page.keyboard.down("d");
  await page.waitForTimeout(180);
  await page.keyboard.up("d");
  expect(await page.evaluate(() => window.__goatTest.player())).toEqual(dialogPosition);
  await page.keyboard.press("Escape");
});

test("stale tab writes merge chapter progress instead of erasing newer saves", async ({ page, context }) => {
  await page.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan"])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  const staleTab = await context.newPage();
  await staleTab.goto("/?test=1");
  await staleTab.waitForFunction(() => Boolean(window.__goatTest));

  await page.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan", "klyuchi", "home"])));
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await expect.poll(() => staleTab.evaluate(() => window.__goatTest.saved())).toEqual(["japan", "klyuchi", "home"]);

  // Simulate an old tab writing a snapshot that does not contain the newer chapters.
  await staleTab.evaluate(() => localStorage.setItem("goat-memories", JSON.stringify(["japan", "studio"])));
  await expect.poll(() => page.evaluate(() => window.__goatTest.saved())).toEqual(["japan", "klyuchi", "home", "studio"]);
  await expect.poll(() => staleTab.evaluate(() => window.__goatTest.saved())).toEqual(["japan", "klyuchi", "home", "studio"]);
  await expect(page.locator("#progress-label")).toHaveText("4 из 9");
  await staleTab.close();
});

test("version two backups restore chapter moment positions without downgrading newer progress", async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem("goat-memories", JSON.stringify(["japan"]));
    localStorage.setItem("goat-story-progress", JSON.stringify({klyuchi:2,arena:1}));
  });
  await page.reload();
  await page.waitForFunction(() => Boolean(window.__goatTest));
  await page.locator("#album-toggle").click();
  await page.locator("#import-progress-file").setInputFiles({
    name:"complete-backup.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({
      format:"history-of-one-goat-save",version:2,saved:["japan","klyuchi","arena"],
      storyProgress:{klyuchi:1,arena:3,home:999,unknown:8,dk:-1}
    }))
  });
  await expect(page.locator("#save-transfer-status")).toHaveText("Добавлено новых воспоминаний: 2 · восстановлено шагов истории: 5 · исследовано деталей: 0. Текущий прогресс сохранён.");
  expect(await page.evaluate(() => window.__goatTest.storyProgress())).toEqual({klyuchi:2,arena:3,home:3});
  await expect(page.locator("#continue-story")).toContainText("Продолжить: ДК в посёлке Ключи");
  await page.locator('[data-chapter-id="arena"]').click();
  await expect(page.locator("#dialog-step")).toHaveText("Момент 4 из 4");
});
