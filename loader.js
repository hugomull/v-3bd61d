"use strict";
// Seule partie lisible sans le code : elle ne contient aucune information sur le contenu.
(() => {
  const $ = s => document.querySelector(s);
  const KEY = "v.code";
  const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
  const normalize = s => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");

  async function open(code, box) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(normalize(code)), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: bytes(box.salt), iterations: box.iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.iv) }, key, bytes(box.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  function mount(bundle) {
    window.DATA = bundle.data;
    window.IMG = Object.fromEntries(Object.entries(bundle.images).map(([k, v]) => [k, "data:image/jpeg;base64," + v]));
    const style = document.createElement("style");
    style.textContent = bundle.css;
    document.head.append(style);
    document.title = bundle.data.title;
    $("#gate").style.setProperty("--cover", `linear-gradient(rgba(12,35,55,0) 35%,rgba(12,35,55,.55)),url(${window.IMG.glacier})`);
    $("#gate-kicker").textContent = bundle.data.dates;
    $("#gate-title").innerHTML = bundle.gateTitle;
    $("#code-form").hidden = true;
    document.body.insertAdjacentHTML("beforeend", bundle.html);
    const script = document.createElement("script");
    script.textContent = bundle.js;
    document.body.append(script);
  }

  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
  (async () => {
    const box = await (await fetch("bundle.json")).json();
    const saved = localStorage.getItem(KEY);
    if (saved) {
      try { return mount(await open(saved, box)); } catch { localStorage.removeItem(KEY); }
    }
    $("#peek").addEventListener("click", () => {
      const show = $("#code").type === "password";
      $("#code").type = show ? "text" : "password";
      $("#peek").textContent = show ? "Cacher" : "Voir";
      $("#peek").setAttribute("aria-pressed", show);
    });
    $("#code-form").addEventListener("submit", async e => {
      e.preventDefault();
      $("#code-error").textContent = "";
      let bundle;
      try { bundle = await open($("#code").value, box); }
      catch { $("#code-error").textContent = "Ce code n'ouvre pas la porte."; return; }
      localStorage.setItem(KEY, $("#code").value);
      mount(bundle);
    });
  })().catch(() => { $("#code-error").textContent = "Chargement impossible. Vérifie la connexion."; });
})();
