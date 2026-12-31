"use strict";
// Захист від вбудовування сайту в чужий iframe (clickjacking)
if (window.top !== window.self) document.documentElement.style.display = "none";

const root = document.documentElement;
const originals = new Map();
const store = {
  get() { try { return localStorage.getItem("dv-theme"); } catch { return null; } },
  set(v) { try { localStorage.setItem("dv-theme", v); } catch {} }
};
function setPreset(name) {
  if (!["dv-project", "dv-cleaner", "light-minimal"].includes(name)) name = "dv-project";
  root.dataset.preset = name;
  root.dataset.theme = name === "light-minimal" ? "light" : "dark";
}
function setText(id, value) {
  const el = document.getElementById(id);
  if (!originals.has(id)) originals.set(id, el.textContent);
  el.textContent = typeof value === "string" && value ? value : originals.get(id);
}
let siteConfig = {};
function applyTheme() {
  const choice = store.get();
  const preset = siteConfig.preset;
  if (choice === "light") setPreset("light-minimal");
  else if (choice === "dark") setPreset(preset === "light-minimal" ? "dv-project" : preset);
  else setPreset(preset);
}
window.clearThemeChoice = () => { try { localStorage.removeItem("dv-theme"); } catch {} };
// Усі значення перевіряються: жодного innerHTML
window.applyConfig = (c) => {
  siteConfig = c;
  applyTheme();
  for (const [key, prop] of [["color1", "--dv-cyan"], ["color2", "--dv-magenta"]]) {
    if (/^#[0-9a-f]{6}$/i.test(c[key])) root.style.setProperty(prop, c[key]);
    else root.style.removeProperty(prop);
  }
  document.querySelectorAll("[data-icon-slot]").forEach((slot) => {
    if (!originals.has(slot)) originals.set(slot, [...slot.childNodes]);
    const src = c.icons?.[slot.dataset.iconSlot];
    if (/^data:image\/(png|webp|svg\+xml);base64,[a-z0-9+/=]+$/i.test(src)) {
      const img = new Image(); img.src = src; img.alt = "";
      slot.replaceChildren(img);
    } else slot.replaceChildren(...originals.get(slot));
  });
  setText("heroBadgeText", c.badge);
  const date = Date.parse(c.releaseDate);
  releaseDate = Number.isNaN(date) ? Date.parse("2027-01-03T00:00:00+02:00") : date;
  DOWNLOAD_URL = /^https:\/\/github\.com\/dvxproject\//.test(c.downloadUrl) ? c.downloadUrl : "";
  updateCountdown();
};
fetch("config.json", { cache: "no-store" })
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}))
  .then(window.applyConfig);
window.getConfig = () => structuredClone(siteConfig);

function addButton(text, label, cls, onClick) {
  const b = document.createElement("button");
  b.type = "button"; b.textContent = text; b.className = cls;
  b.setAttribute("aria-label", label);
  b.addEventListener("click", onClick);
  return b;
}
// Перемикач світлої/темної теми для відвідувачів
document.querySelector("header a[href='#release']").before(
  addButton("◐", "Змінити тему", "dv-btn-secondary px-3 py-2 rounded-xl text-xs cursor-pointer", () => {
    store.set(root.dataset.theme === "light" ? "dark" : "light"); applyTheme();
  })
);
// Кнопка «Вгору»
const up = addButton("↑", "Вгору", "hidden fixed bottom-6 left-6 z-40 dv-btn-primary w-11 h-11 rounded-full cursor-pointer", () => window.scrollTo({ top: 0, behavior: "smooth" }));
document.body.append(up);
window.addEventListener("scroll", () => up.classList.toggle("hidden", window.scrollY < 600), { passive: true });
// Копіювання пошти
document.getElementById("linkEmail").after(
  addButton("Копіювати email", "Копіювати email", "cursor-pointer underline", () =>
    navigator.clipboard.writeText("dv.xproject@gmail.com").then(() => showToast("✓ Email скопійовано"), () => showToast("Не вдалося скопіювати")))
);
