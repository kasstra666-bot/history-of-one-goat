(() => {
  "use strict";
  const scene = document.getElementById("restaurant-scene");
  if (!scene) return;
  const title = document.getElementById("object-title");
  const copy = document.getElementById("object-copy");
  let memorySaved = false;
  const saveButton = document.getElementById("restaurant-save");
  const nextButton = document.getElementById("restaurant-next");
  function renderSaveState() {
    saveButton.textContent = memorySaved ? "Сохранено ✓" : "Сохранить воспоминание";
    nextButton.hidden = !memorySaved;
  }
  document.addEventListener("goat:memory-state", event => {
    memorySaved = Boolean(event.detail && event.detail.saved);
    renderSaveState();
  });
  const descriptions = {
    window: ["Зимнее окно", "За стеклом тихо падает снег. Это художественная деталь сцены, а не утверждение о том, что именно вы видели в тот вечер."],
    table: ["Столик первой встречи", "Здесь отмечено главное подтверждённое воспоминание: ваша первая личная встреча состоялась в суши-баре «Японский домик» на улице Химиков, 7."],
    lantern: ["Тёплый свет", "Мягкое освещение создаёт уютное новогоднее настроение. Реальные детали интерьера можно будет уточнить и добавить позже."],
    entry: ["Место встречи", "Вы познакомились через сайт знакомств, а здесь состоялась ваша первая личная встреча. Другие подробности пока не добавляем без подтверждения."],
    af: ["Ваш секретный язык", "«Кис» — ваше ласковое обращение друг к другу. А «аф» — настоящее ваше «аф» друг другу, не аббревиатура, а маленький личный ритуал. Пусть в этой истории оно звучит именно по-вашему: «Кис, аф!»"]
  };
  function open() {
    memorySaved = false;
    renderSaveState();
    document.dispatchEvent(new Event("goat:request-memory-state"));
    scene.hidden = false;
    scene.setAttribute("aria-hidden", "false");
    document.querySelector(".game-shell").hidden = true;
    title.textContent = "Осмотритесь вокруг";
    copy.textContent = "Нажмите на подсвеченные предметы. Сцена передаёт настроение места, но не добавляет неподтверждённых деталей вашей встречи.";
    document.getElementById("restaurant-exit").focus();
  }
  function close() {
    scene.hidden = true;
    scene.setAttribute("aria-hidden", "true");
    document.querySelector(".game-shell").hidden = false;
    document.getElementById("interact").focus();
  }
  document.addEventListener("goat:open-restaurant", open);
  document.getElementById("restaurant-exit").addEventListener("click", close);
  scene.querySelectorAll("[data-object]").forEach(button => {
    button.addEventListener("click", () => {
      const item = descriptions[button.dataset.object];
      if (!item) return;
      title.textContent = item[0];
      copy.textContent = item[1];
    });
  });
  document.getElementById("restaurant-save").addEventListener("click", () => {
    document.dispatchEvent(new Event("goat:save-memory"));
    title.textContent = "Воспоминание сохранено";
    copy.textContent = "Первая встреча добавлена в ваш альбом воспоминаний.";
    memorySaved = true;
    renderSaveState();
  });
  nextButton.addEventListener("click", () => {
    document.dispatchEvent(new Event("goat:next-chapter"));
    close();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !scene.hidden) close();
  });
})();
