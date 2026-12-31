"use strict";
// Відкривається за адресою #admin. Пароль лише приховує панель.
// Справжній захист публікації: токен GitHub, який ніде не зберігається.
(() => {
  const SALT = "b67951c09d27fed4dba94847d9574a73", HASH = "88a400b827ceed9435306dd34723f088d4a67fd57197f0572f73bc2228a41319";
  const API = "https://api.github.com/repos/dvxproject/DV-project/contents/config.json";
  const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const field = (title, input) => el("label", { className: "block text-xs space-y-1" }, el("span", { textContent: title }), input);
  const input = (type, value = "") => el("input", { type, value, className: "dv-input w-full rounded-lg px-3 py-2 text-sm" });
  const button = (text, fn) => el("button", { type: "button", textContent: text, onclick: fn, className: "dv-btn-secondary rounded-lg px-3 py-2 text-xs cursor-pointer" });
  let box, savedToken = "", dirty = false;

  async function check(password) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const salt = new Uint8Array(SALT.match(/../g).map((h) => parseInt(h, 16)));
    return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 600000 }, key, 256)) === HASH;
  }
  function close() { box?.remove(); box = null; history.replaceState(null, "", location.pathname); }

  function login() {
    const pass = input("password");
    const enter = button("Увійти", async () => {
      enter.disabled = true;
      if (await check(pass.value)) return editor();
      await new Promise((r) => setTimeout(r, 2000));
      enter.disabled = false; showToast("Невірний пароль");
    });
    pass.onkeydown = (e) => { if (e.key === "Enter" && !enter.disabled) enter.click(); };
    box.replaceChildren(field("Пароль", pass), enter, button("Закрити", close));
  }

  function editor() {
    const c = window.getConfig(); c.icons ||= {};
    const update = () => { dirty = true; window.applyConfig(structuredClone(c)); };
    const bind = (key, node) => { node.oninput = () => { c[key] = node.value; if (key === "preset") window.clearThemeChoice(); update(); }; return node; };
    const preset = el("select", { className: "dv-input w-full rounded-lg px-3 py-2 text-sm" });
    for (const [v, t] of [["dv-project", "Фіолетова"], ["dv-cleaner", "Блакитна"], ["light-minimal", "Світла"]]) preset.append(new Option(t, v));
    preset.value = c.preset || "dv-project";

    const slots = [...new Set([...document.querySelectorAll("[data-icon-slot]")].map((n) => n.dataset.iconSlot))];
    const icons = slots.map((name) => {
      const file = input("file"); file.accept = ".png,.svg,.webp";
      file.onchange = () => {
        const f = file.files[0];
        if (!f || f.size > 60000 || !/^image\/(png|webp|svg\+xml)$/.test(f.type)) return showToast("Лише PNG, SVG або WebP до 60 КБ");
        const reader = new FileReader();
        reader.onload = () => { c.icons[name] = reader.result; update(); };
        reader.readAsDataURL(f);
      };
      return el("div", { className: "flex items-end gap-2" }, field("Іконка: " + name, file), button("Скинути", () => { delete c.icons[name]; file.value = ""; update(); }));
    });

    const token = input("password"); token.autocomplete = "off"; token.value = savedToken;
    token.oninput = () => { savedToken = token.value; };
    const publish = button("Зберегти для всіх відвідувачів", async () => {
      if (!token.value) return showToast("Вставте токен GitHub");
      publish.disabled = true;
      const headers = { Authorization: "Bearer " + token.value.trim(), Accept: "application/vnd.github+json" };
      try {
        const old = await fetch(API, { headers, cache: "no-store" });
        if (!old.ok && old.status !== 404) throw new Error(old.status);
        const sha = old.ok ? (await old.json()).sha : undefined;
        const bytes = new TextEncoder().encode(JSON.stringify(c, null, 2));
        const content = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
        const res = await fetch(API, { method: "PUT", headers, body: JSON.stringify({ message: "Оновлення налаштувань сайту", content, sha }) });
        if (!res.ok) throw new Error(res.status);
        dirty = false; showToast("✓ Збережено. Сайт оновиться за кілька хвилин.");
      } catch (e) { showToast("Помилка публікації: " + e.message); }
      publish.disabled = false;
    });

    box.replaceChildren(
      el("h2", { textContent: "Адмін-панель", className: "text-lg font-bold" }),
      el("p", { textContent: "Зміни нижче бачите лише ви, доки не натиснете «Зберегти для всіх відвідувачів».", className: "text-xs" }),
      field("Токен GitHub", token), publish,
      field("Тема", bind("preset", preset)),
      field("Колір 1", bind("color1", input("color", c.color1 || "#a855f7"))),
      field("Колір 2", bind("color2", input("color", c.color2 || "#ec4899"))),
      field("Напис угорі сторінки", bind("badge", input("text", c.badge))),
      field("Дата релізу", bind("releaseDate", input("text", c.releaseDate || "2027-01-03T00:00:00+02:00"))),
      field("Посилання на файл (github.com/dvxproject/...)", bind("downloadUrl", input("url", c.downloadUrl))),
      ...icons,
      button("Скинути все", () => { for (const k of Object.keys(c)) delete c[k]; c.icons = {}; update(); editor(); }),
      button("Закрити", () => {
        if (dirty && !confirm("Зміни не збережені й пропадуть. Закрити?")) return;
        const reload = dirty; dirty = false; close(); if (reload) location.reload();
      })
    );
  }

  function route() {
    if (location.hash !== "#admin" || box) return;
    box = el("aside", { className: "fixed top-0 right-0 bottom-0 z-50 w-full max-w-sm overflow-y-auto p-5 space-y-3 border-l" });
    box.style.cssText = "background:var(--modal-bg);border-color:var(--border-glow)";
    document.body.append(box); login();
  }
  window.addEventListener("hashchange", route); route();
})();
