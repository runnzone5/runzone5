// Herkese açık yarış takvimi sayfası: her sabah 07.00 taramasının sonucu ve yeni eklenenler
import { html, when, KAYNAK, raceDays, raceTags, isNew, byMonth, filterRaces, raceFilter } from "./util.js";
const C = window.APP_CONFIG, root = document.getElementById("takvim");
let data, kind = "yol", q = "", city = "";
const row = (r) => { const t = html`<strong>${r.name}</strong><span>${[r.city, r.dist].filter(Boolean).join(" · ")}</span>${raceTags(r)}`; return r.url ? html`<a class="ad" href="${r.url}" target="_blank" rel="noopener">${t}</a>` : html`<div class="ad">${t}</div>`; };
function draw() {
  const all = data.races, list = all.filter((r) => r.kind === kind), fresh = all.filter(isNew), rep = data.scan?.report || {};
  root.innerHTML = html`<h1>Yarış takvimi</h1><p class="hint">${data.scan ? `Son tarama ${when(data.scan.at)}. ` : ""}Her sabah 07.00'de yenilenir.</p>
    <h2>Yeni eklenenler</h2>${fresh.length ? html`<ul class="yarislar yeniler">${fresh.map((r) => html`<li>${r.url ? html`<a class="ad" href="${r.url}" target="_blank" rel="noopener"><strong>${r.name}</strong><span>${raceDays(r)} · ${[r.city, r.kind === "yol" ? "Yol" : "Trail"].filter(Boolean).join(" · ")}</span></a>` : html`<div class="ad"><strong>${r.name}</strong><span>${raceDays(r)} · ${r.city}</span></div>`}</li>`)}</ul>` : html`<p class="empty">Son 7 günde yeni yarış eklenmedi.</p>`}
    <h2>Yaklaşan yarışlar</h2><div class="seg">${[["yol", "Yol"], ["trail", "Trail"]].map(([k, t]) => html`<button data-k="${k}" aria-pressed="${String(k === kind)}">${t} (${all.filter((r) => r.kind === k).length})</button>`)}</div>
    ${raceFilter(list, q, city)}${byMonth(list, row)}<p class="empty yok-yaris" ${list.length ? html`hidden` : ""}>Yarış bulunamadı.</p>
    <h2>Kaynaklar</h2><ul class="rows kaynaklar">${Object.entries(KAYNAK).map(([k, [n, u]]) => html`<li><a href="${u}" target="_blank" rel="noopener">${n}</a><span>${rep[k]?.error ? "Bugün okunamadı" : rep[k] ? `${rep[k].n} yarış` : ""}</span></li>`)}</ul><p class="hint">Kesin tarih ve kayıt için yarışın kendi sayfasına bak.</p>
    <div class="join"><h2>RunZone5 ile koş</h2><p>Üyeler yarışlarını seçer, geri sayımı ve grup bilgilerini görür.</p><a class="btn" href="kayit.html">RunZone5'i tanı</a></div>`;
  filterRaces(root, q, city);
}
root.addEventListener("click", (e) => { const k = e.target.closest("[data-k]")?.dataset.k; if (k) { kind = k; city = ""; draw(); } });
root.addEventListener("input", (e) => { if (e.target.id === "yq") q = e.target.value; else if (e.target.id === "yc") city = e.target.value; else return; filterRaces(root, q, city); });
try {
  const r = await fetch(`${C.SUPABASE_URL}/rest/v1/rpc/public_races`, { method: "POST", headers: { apikey: C.SUPABASE_KEY, "Content-Type": "application/json" }, body: "{}" });
  if (!r.ok) throw new Error("HTTP " + r.status);
  data = await r.json(); draw();
} catch (x) { console.error(x); root.innerHTML = html`<p class="empty">Takvim yüklenemedi. İnternetini kontrol edip sayfayı yenile.</p>`; }
