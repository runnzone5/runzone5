import { VERSION, html, isoDay, addDays, monday, dayText, when, whenE, toInput, fromInput, num, parseKm, DIST, fmtTime, parseTime, csv, money, parsePhone, fmtPhone, parseIban, fmtIban, STEPS, payBox, peopleFields, bindPeople, readGuests, party, insta, SOSYAL, socialView, sponsorView, lines, until, linked, BOLUM, layoutOf, awards, SERI, AYLIK, EN_AZ, KAYNAK, daysLeft, raceDays, raceTags, byMonth, filterRaces, raceFilter, HAK } from "./util.js";
const CFG = window.APP_CONFIG || {};
const $ = (s, r = document) => r.querySelector(s);
const app = $("#app"), sheet = $("#sheet");
const nabiz = app.innerHTML; // açılıştaki koşan nabız çizgisi index.html'de; sayfa beklerken de aynısı görünür
// Koşucu açılışta turunu bitirsin; veriler o sırada yüklenir. Bildirimden (adresi # ile) gelen beklemez.
const TUR = 1.2, tur = !location.hash && !matchMedia("(prefers-reduced-motion: reduce)").matches && $(".nabiz", app)?.getCurrentTime;
let lap = tur ? new Promise((ok) => setTimeout(ok, Math.max(0, TUR - $(".nabiz", app).getCurrentTime()) * 1000)) : null;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* gizli mod */ } } };
const S = { me: null, member: null, asMember: false, auth: location.hash === "#uye-ol" ? "kayit" : "giris", unread: false, install: null, q: "", rq: "", rc: "" };
let api, actions = {}, token = 0;

const isAdmin = () => S.me?.role === "admin" && !S.asMember;
// Strava bölümü yalnızca Coach ve Kaptan vasfına açılabilir.
const stravaVasfi = (t) => ["coach", "kaptan"].includes((t || "").trim().toLowerCase());
const can = (p) => isAdmin() || (!S.asMember && !!S.me?.perms?.includes(p) && (p !== "hatirlatma" || stravaVasfi(S.me.title)));
// Hatırlatma bölümünü (işler, doğum günleri) Admin, Kaptan ve Coach görür; ayrıca izin gerekmez.
const isLead = () => isAdmin() || (!S.asMember && stravaVasfi(S.me?.title));
const PERMS = { uyeler: ["Üyeler", "Kayıt onaylama, düzenleme, dondurma, silme, şifre sıfırlama"], program: ["Program", "Antrenman programını hazırlama"], duyurular: ["Duyurular", "Duyuru yayınlama ve bildirim gönderme"], etkinlikler: ["Etkinlikler", "Etkinlik açma, katılımcı listesini görme"], hedefler: ["Hedefler", "Hedef ve km takibi, koşu ve süreleri düzeltme"], hatirlatma: ["Strava", "Koşu gönderisinin metnini hazırlama. Yalnızca Coach ve Kaptan"] };
const PRESETS = { "Pacer": [], "Kaptan": ["hatirlatma"], "Coach": ["program", "hedefler", "hatirlatma"], "Sosyal Medya": ["duyurular"] };
const vasif = (x) => x.role === "admin" ? "Admin" : x.title || "Üye";
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const pushable = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

let tt;
function toast(m, bad) { const t = $("#toast"); t.textContent = m; t.className = bad ? "on bad" : "on"; clearTimeout(tt); tt = setTimeout(() => { t.className = ""; }, 4000); }

// Pencere -------------------------------------------------------------------
function openSheet(title, body, { submit, label = "Kaydet", extra } = {}) {
  sheet.innerHTML = html`<form novalidate><header><h2 id="sheet-title">${title}</h2><button type="button" class="icon" data-close aria-label="Kapat">✕</button></header>
    <div class="fields">${body}</div>
    <p class="err" role="alert"></p>
    <footer>${extra}${submit && html`<button class="btn">${label}</button>`}</footer></form>`;
  const f = $("form", sheet);
  f.onsubmit = async (e) => {
    e.preventDefault(); if (!submit) return;
    const b = $("footer .btn:not([type])", f); b.disabled = true; $(".err", f).textContent = "";
    try { await submit(Object.fromEntries(new FormData(f)), f); }
    catch (x) { $(".err", f).textContent = x.message; } finally { b.disabled = false; }
  };
  if (!sheet.open) sheet.showModal();
}
sheet.addEventListener("click", (e) => { if (e.target === sheet || e.target.closest("[data-close]")) sheet.close(); });
const done = async (m) => { sheet.close(); toast(m); await render(); };
const ask = (title, text, label, fn) => openSheet(title, html`<p>${text}</p>`, { label, submit: fn });
const need = (v, m) => { if (v == null || v === "" || Number.isNaN(v)) throw new Error(m); return v; };
const field = (label, name, value = "", attr = html``, hint) => html`<label>${label}<input name="${name}" value="${value ?? ""}" ${attr}>${hint && html`<small>${hint}</small>`}</label>`;
const area = (label, name, value = "", max = 2000) => html`<label>${label}<textarea name="${name}" rows="4" maxlength="${max}">${value}</textarea></label>`;
const select = (label, name, opts, value) => html`<label>${label}<select name="${name}">${opts.map(([v, t]) => html`<option value="${v}" ${v === value ? html`selected` : ""}>${t}</option>`)}</select></label>`;
const phoneField = (v, hint) => field("Telefon", "phone", fmtPhone(v), html`type="tel" autocomplete="tel" placeholder="05xx xxx xx xx"`, hint);
const readPhone = (v) => need(parsePhone(v.phone), "Telefonu 05xx xxx xx xx gibi yaz");
const readUrl = (v) => {
  let u = v.trim(); if (!u) return null;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  if (!/^https?:\/\/[^\s"<>]+\.[^\s"<>]+$/.test(u)) throw new Error("Adresi https://ornek.com gibi yaz");
  return u;
};
const T = (t) => html`type="${t}"`;

// Parçalar ------------------------------------------------------------------
const act = (name, id = "") => html`data-act="${name}" data-id="${id}"`;
const empty = (t) => html`<p class="empty">${t}</p>`;
function zones(km, goal) {
  const p = goal ? km / goal : 0;
  return html`<div class="zones" role="img" aria-label="${goal ? `Hedefin yüzde ${Math.round(p * 100)} kadarı` : "Hedef yok"}">${[0, 1, 2, 3, 4].map((i) => html`<i class="z${i + 1}"><b style="width:${Math.max(0, Math.min(1, p * 5 - i)) * 100}%"></b></i>`)}</div>`;
}
const boardFrom = () => { const a = addDays(monday(), -21), b = isoDay().slice(0, 8) + "01"; return a < b ? a : b; };
const sum = (runs, from, to = "9999") => runs.reduce((t, r) => r.day >= from && r.day <= to ? t + r.km : t, 0);

// Süre ve pace. sureOku: "45:28" veya "1:06:21"; boşsa null, hatalıysa uyarır.
const pace = (sn, km) => `${fmtTime(Math.round(sn / km))} /km`;
const sureOku = (v) => { if (!v.trim()) return null; const s = need(parseTime(v), "Süreyi 45:28 veya 1:06:21 gibi yaz"); if (s < 60) throw new Error("Süreyi kontrol et"); return s; };
const sureAlani = (sn) => field("Süre (isteğe bağlı)", "sure", sn ? fmtTime(sn) : "", html`inputmode="text" autocomplete="off" placeholder="45:28"`);
const paceGoster = () => { const k = parseKm($("[name=km]", sheet).value), s = parseTime($("[name=sure]", sheet).value); $("#pace", sheet).textContent = k && s >= 60 ? `Pace ${pace(s, k)}` : ""; };
const runRow = (r) => html`<li><button type="button" ${act("run", r.id)}><strong>${num(r.km)} km</strong><span>${dayText(r.day, { day: "numeric", month: "long", weekday: "long" })}${r.note && ` · ${r.note}`}</span>${r.seconds && html`<span>${fmtTime(r.seconds)} · ${pace(r.seconds, r.km)}</span>`}</button></li>`;
function boardView(d, own, sayfa) {
  actions.runs = () => openSheet("Önceki koşular", html`<p class="hint">Düzeltmek için koşuya dokun.</p><ul class="rows">${d.runs.slice(1).map(runRow)}</ul>`);
  const mon = monday(), wk = sum(d.runs, mon, addDays(mon, 6)), mo = sum(d.runs, isoDay().slice(0, 8) + "01");
  const goal = (p) => +(d.goals.find((g) => g.period === p)?.km || 0), gw = goal("week"), gm = goal("month");
  const rest = (km, g) => {
    if (!g) return own ? "Hedefini belirle, ilerlemen burada görünsün" : "Hedef belirlemedi";
    const p = km / g, left = `${num(g - km)} km kaldı`;
    if (!own) return p >= 1 ? "Hedef tamamlandı" : `Hedefe ${left}`;
    return p >= 1 ? "Hedef tuttu, eline sağlık!" : p >= 0.75 ? `Haydi, az kaldı! Son ${num(g - km)} km` : p >= 0.5 ? `Yarıyı geçtin, ${left}` : p > 0 ? `Güzel başladın, ${left}` : `İlk koşunla başla, hedef ${num(g)} km`;
  };
  const mark = (km, now, g) => !g ? "" : km >= g ? html`<em class="hit">Hedef tuttu</em>` : km >= g * 0.75 ? html`<em>${now ? "Haydi, az kaldı" : "Çok yaklaştın"}</em>` : now && km > 0 ? html`<em>Devam</em>` : html`<em></em>`;
  // 1 ay: son 4 hafta. Diğerleri: içinde bulunulan ay dahil ay ay.
  const gecmis = (n) => {
    const g = n === 1 ? gw : gm, list = n === 1
      ? [0, 1, 2, 3].map((i) => { const m = addDays(mon, -7 * i); return [i ? dayText(m, { day: "numeric", month: "short" }) : "Bu hafta", sum(d.log, m, addDays(m, 6))]; })
      : [...Array(n).keys()].map((i) => { const m = monthStart(isoDay(), -i); return [i ? dayText(m, m.slice(0, 4) === isoDay().slice(0, 4) ? { month: "long" } : { month: "short", year: "numeric" }) : "Bu ay", sum(d.log, m, addDays(monthStart(m, 1), -1))]; });
    const max = Math.max(g, ...list.map((w) => w[1]), 1);
    return html`<section class="in" id="gecmis"><h2>${n === 1 ? "Son 4 hafta" : `Son ${n} ay`}</h2><div class="chips per">${[1, 3, 6, 9, 12].map((k) => html`<button ${act("ay", k)} aria-pressed="${String(k === n)}">${k} ay</button>`)}</div>
      <p class="topla">Toplam <b>${num(list.reduce((t, w) => t + w[1], 0))} km</b></p><div class="bars small ${g ? "goal" : ""}">${list.map(([t, km], i) => html`<div><span>${t}</span><i><b class="${g && km >= g ? "hit" : ""}" style="width:${km / max * 100}%"></b></i><strong>${num(km)} km</strong>${mark(km, !i, g)}</div>`)}</div></section>`;
  };
  actions.ay = (n) => { S.ay = +n; $("#gecmis").outerHTML = gecmis(+n); $(`#gecmis [data-id="${n}"]`).focus({ preventScroll: true }); };
  const hero = html`<section class="hero"><div class="in">
      <p>Bu hafta</p><h1>${num(wk)}<small>${gw ? html` / ${num(gw)} km` : " km"}</small></h1>${zones(wk, gw)}
      <p>${rest(wk, gw)}</p>
      <div class="month"><span>Bu ay <b>${num(mo)}${gm ? html` / ${num(gm)}` : ""} km</b></span>${gm || !own ? html`<span>${rest(mo, gm)}</span>` : ""}</div>
      ${(own || can("hedefler")) && html`<button class="btn" ${act("run")}>Koşu ekle</button>`}${own && html`<button class="btn ghost" ${act("goal")}>${gw || gm ? "Hedefimi değiştir" : "Hedefimi belirle"}</button>`}
    </div></section>`;
  const iyi = html`<section class="in"><h2>En iyi süreler</h2><div class="bests">${Object.entries(DIST).map(([k, [name, km]]) => {
      const b = d.bests.find((x) => x.distance === k);
      return html`<button ${act("best", k)}><span>${name}</span><strong>${b ? fmtTime(b.seconds) : "Ekle"}</strong><small>${b ? `${fmtTime(Math.round(b.seconds / km))} /km` : "Süre girilmedi"}</small></button>`;
    })}</div></section>`;
  const son = html`<section class="in"><h2>Son koşu</h2>${d.runs.length ? html`<ul class="rows">${runRow(d.runs[0])}</ul>${d.runs.length > 1 && html`<button class="link" ${act("runs")}>Önceki koşular</button>`}` : empty(own ? "İlk koşunu ekle, haftalık toplamın burada büyüsün." : "Kayıtlı koşu yok.")}</section>`;
  // Üye kendi panosunda özeti görür; ayrıntı Gelişimim sayfasındadır. Yönetici üyenin hepsini tek sayfada görür.
  if (sayfa === "pano") return html`${hero}${son}<section class="in"><a class="next open gelisim" href="#gelisim"><strong>Gelişimim</strong><span>${ozet(d)}</span></a></section>${d.races}`;
  if (sayfa === "gelisim") return html`${gecmis(S.ay || 1)}${awardView(awards(d.log), true)}${iyi}`;
  return html`${hero}${awardView(awards(d.log), own)}${iyi}${son}${gecmis(S.ay || 1)}`;
}
const ozet = (d) => { const a = awards(d.log); return `${a.streak ? `${a.streak} haftalık seri. ` : ""}Ödüllerin, geçmiş km'lerin ve en iyi sürelerin`; };
// Yarış takvimi ------------------------------------------------------------
const kalan = (d) => { const n = daysLeft(d); return n > 0 ? `${n} gün kaldı` : n === 0 ? "Bugün" : "Sürüyor"; };
function raceActions(list) {
  const set = async (id, v, msg) => { await api.setPick(+id, v); sheet.close(); await render(); toast(msg); };
  actions.pick = async (id) => { const r = list.find((x) => x.id == id); if (r.picked && r.registered) return actions.race(id); await set(id, r.picked ? null : false, r.picked ? "Listenden çıkarıldı" : "Listene eklendi"); };
  actions.raceReg = (id) => set(id, true, "Kayıt olundu olarak işaretlendi");
  actions.raceUnreg = (id) => set(id, false, "Kayıt işareti kaldırıldı");
  actions.raceDrop = (id) => set(id, null, "Listenden çıkarıldı");
  actions.raceAdd = (id) => set(id, false, "Listene eklendi");
  actions.raceClub = async () => { sheet.close(); S.prog = "yaris"; location.hash = "program"; };
  actions.race = (id) => {
    const r = list.find((x) => x.id == id);
    openSheet(r.name, html`<p class="meta">${raceDays(r, { day: "numeric", month: "long", year: "numeric", weekday: "long" })} · ${kalan(r.day)}</p><div class="etiket">${raceTags(r)}${r.registered && html`<em class="tag approved">Kayıt olundu ✓</em>`}</div>
      <ul class="info yinfo">${(r.place || r.city) && info("📍", "Yer", r.place || r.city)}${r.dist && info("📏", "Mesafeler", r.dist)}${info(r.kind === "yol" ? "🛣️" : "⛰️", "Tür", r.kind === "yol" ? "Yol" : "Trail")}</ul>
      ${r.club_id && html`<button type="button" class="next" ${act("raceClub")}><strong>RunZone5 bu yarışta</strong><span>Grup, kod ve servis bilgisi için dokun</span></button>`}
      ${r.url && html`<a class="btn ${r.picked && !r.registered ? "" : "ghost"}" href="${r.url}" target="_blank" rel="noopener">Yarış sayfasını aç</a>`}
      ${!r.picked ? html`<button type="button" class="btn" ${act("raceAdd", r.id)}>Listeme ekle</button><button type="button" class="btn ghost" ${act("raceReg", r.id)}>Kayıt oldum</button>` : r.registered ? html`<button type="button" class="btn ghost" ${act("raceUnreg", r.id)}>Kaydım yok, işareti kaldır</button>` : html`<button type="button" class="btn ${r.url ? "ghost" : ""}" ${act("raceReg", r.id)}>Kayıt oldum</button>`}
      ${r.picked && html`<button type="button" class="link" ${act("raceDrop", r.id)}>Listemden çıkar</button>`}`);
  };
}
// Pano'da üyenin seçtiği yarışlar
const raceCard = (list) => html`<section class="in benim"><h2>Yarışlarım</h2>${list.length ? html`<ul class="yarislar">${list.slice(0, 4).map((r) => html`<li><time datetime="${r.day}"><b>${+r.day.slice(8)}</b>${dayText(r.day, { month: "short" })}</time><button class="ad" ${act("race", r.id)}><strong>${r.name}</strong><span>${[kalan(r.day), r.city].filter(Boolean).join(" · ")}</span>${r.cancelled ? html`<em class="tag iptal">İptal</em>` : ""}<em class="tag ${r.registered ? "approved" : ""}">${r.registered ? "Kayıt olundu ✓" : "Henüz kayıt olmadın"}</em></button></li>`)}</ul>${list.length > 4 ? html`<a class="link" href="#yarislar">Hepsini gör (${list.length})</a>` : ""}` : html`<a class="next" href="#yarislar"><strong>Bu yıl hangi yarışlardasın?</strong><span>Takvimden seç, burada geri sayım başlasın</span></a>`}</section>`;
// Ödüller ------------------------------------------------------------------
const ZONE = { 4: "#a9b4bd", 8: "#3d8fe0", 12: "#2fb378", 26: "#f59a33", 52: "#ec3d33", 50: "#3d8fe0", 100: "#f59a33", 150: "#ec3d33" };
const badge = (kind, n, on) => html`<svg class="rozet ${on ? "" : "yok"}" style="--c:${ZONE[n]}" viewBox="0 0 100 108" aria-hidden="true">${kind === "hafta"
  ? html`<path class="d" d="M50 3 95 28.5v51L50 105 5 79.5v-51Z"/><path class="i" d="M50 14 85.5 34v40L50 94 14.5 74V34Z"/><path class="s" d="M51 21c2 9 12 14 9 25-2 7-18 7-20 0-2-7 2-9 4-14 1 3 3 4 4 5 3-5 4-10 3-16Z"/><text x="50" y="80">${n}</text>`
  : html`<circle class="d" cx="50" cy="54" r="48"/><circle class="i" cx="50" cy="54" r="38.5"/><path class="p" d="M17 40h15l6-13 8 25 7-16 4 4h26"/><text x="50" y="78">${n}</text>`}</svg>`;
const ayAdi = (m) => dayText(m + "-01", { month: "long", ...(m.slice(0, 4) !== isoDay().slice(0, 4) && { year: "numeric" }) });
const odulAdi = (e) => e.kind === "hafta" ? `${e.n} hafta üst üste` : `${ayAdi(e.month)}: ${e.n} km`;
function awardView(a, own) {
  const ns = SERI.find((n) => n > a.best), nm = AYLIK.find((n) => n > a.km), ay = isoDay().slice(0, 7);
  const has = (id) => a.earned.some((e) => e.id === id), tile = (b, t) => html`<li>${b}<span>${t}</span></li>`;
  actions.awards = () => {
    const old = [...new Set(a.earned.filter((e) => e.kind === "ay" && e.month !== ay).map((e) => e.month))].reverse();
    openSheet(own ? "Ödüllerim" : "Ödülleri", html`<h3>Haftalık bağlılık</h3><ul class="rozetler bes">${SERI.map((n) => tile(badge("hafta", n, has("h" + n)), `${n} hafta`))}</ul>
      <h3>${ayAdi(ay)}</h3><ul class="rozetler">${AYLIK.map((n) => tile(badge("ay", n, has(`${ay}:${n}`)), `${n} km`))}</ul>
      ${old.length ? html`<h3>Geçmiş aylar</h3><ul class="rozetler">${old.map((m) => { const n = Math.max(...a.earned.filter((e) => e.month === m).map((e) => e.n)); return tile(badge("ay", n, true), ayAdi(m)); })}</ul>` : ""}
      <h3>Nasıl kazanılır?</h3><ul class="kural"><li>Hafta Pazartesi başlar, Pazar gecesi biter. İki ayrı günde koşan haftayı tamamlar.</li><li>${EN_AZ} km'den kısa koşular haftaya sayılmaz.</li><li>Ayda bir hafta mola hakkın var. O hafta serin bozulmaz ama artmaz da.</li><li>Aylık km her ayın birinde sıfırdan başlar. Kazandığın rozet kalır.</li></ul>`);
  };
  const row = (b, title, text, p) => html`<li>${b}<div><strong>${title}</strong><span>${text}</span><i class="yol"><b style="width:${Math.min(1, p) * 100}%"></b></i></div></li>`;
  const wk = a.week >= 2 ? "Bu hafta tamam" : `Bu hafta ${a.week}/2 koşu`;
  const last = a.earned.slice(-4).reverse();
  return html`<section class="in odul"><h2>${own ? "Ödüllerim" : "Ödülleri"}</h2><ul class="yolda">
    ${row(badge("hafta", ns || 52, !ns), a.streak ? `${a.streak} haftalık seri` : "Haftalık seri", ns ? `${wk}. ${ns} hafta rozetine ${ns - a.streak} hafta kaldı` : `${wk}. En üst rozet kazanıldı`, ns ? a.streak / ns : 1)}
    ${row(badge("ay", nm || 150, !nm), `${ayAdi(ay)}: ${num(a.km)} km`, nm ? `${nm} km rozetine ${num(nm - a.km)} km kaldı` : "Bu ayın en üst rozeti kazanıldı", nm ? a.km / nm : 1)}</ul>
    ${a.streak && !a.rest ? html`<p class="hint">Bu ayın mola hakkı kullanıldı.</p>` : ""}
    ${last.length ? html`<ul class="rozetler son">${last.map((e) => html`<li>${badge(e.kind, e.n, true)}<span>${odulAdi(e)}</span></li>`)}</ul>` : ""}
    <button class="link" ${act("awards")}>Bütün ödüller ve kurallar</button></section>`;
}
// Yeni kazanılanı bir kez kutla. İlk açılışta eldeki rozetler sessizce not edilir.
function newAwards(a) {
  const k = "rz5-odul-" + S.me.id, old = store.get(k), ids = a.earned.map((e) => e.id), last = a.earned.at(-1);
  store.set(k, ids.join(",")); store.set("rz5-rozet-" + S.me.id, last ? `${last.kind},${last.n}` : "");
  if (old != null) { const had = old.split(","), yeni = a.earned.filter((e) => !had.includes(e.id)); if (yeni.length) S.party = yeni; }
}
const myBadge = () => { const [kind, n] = (store.get("rz5-rozet-" + S.me.id) || "").split(","); return ZONE[n] ? badge(kind, +n, true) : ""; };
const kutla = (list) => openSheet(list.length > 1 ? "Yeni ödüllerin var!" : "Yeni ödül!", html`<ul class="rozetler kutla">${list.map((e) => html`<li>${badge(e.kind, e.n, true)}<strong>${odulAdi(e)}</strong></li>`)}</ul><p class="kutlaYazi">Eline, ayağına sağlık! Böyle devam.</p><button type="button" class="btn" data-close>Devam</button>`);
// Vücut kitle endeksi: ölçüler yalnızca bu telefonda durur, sunucuya hiç gönderilmez.
const VKI = [["18,5 altı", 18.5], ["18,5 – 24,9", 25], ["25 – 29,9", 30], ["30 ve üstü", Infinity]]; // Dünya Sağlık Örgütü, 18 yaş ve üstü
const bodyKey = () => "rz5-vucut-" + S.me.id;
const bodyList = () => { try { return JSON.parse(store.get(bodyKey())) || []; } catch { return []; } }; // [{ day, cm, kg, bel }], yeniden eskiye
const vki = (x) => Math.round(x.kg / (x.cm / 100) ** 2 * 10) / 10;
const vkiBar = (x) => { const at = VKI.findIndex(([, to]) => vki(x) < to); return html`<p class="price">${num(vki(x))}</p><ul class="vki">${VKI.map(([t], i) => html`<li ${i === at && html`aria-current="true"`}>${t}</li>`)}</ul>`; };
const belBoy = (x) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(x.bel / x.cm);
const bodyClear = () => ["", "-uyari", "-gizli"].forEach((k) => localStorage.removeItem(bodyKey() + k));
// Genel bilgi verir; etiket, kilo hedefi veya diyet önerisi yazılmaz. Bel/boy sınırları: NICE NG246 (endeks 35 altı).
function durum(x) {
  const v = vki(x), o = x.bel ? Math.round(x.bel / x.cm * 100) / 100 : 0, out = [];
  if (v < 18.5) out.push("Endeksin genel aralığın altında. Bu tek başına bir sorun olduğunu göstermez.", "Koşu enerji ister. Sürekli yorgunluk, sık hastalanma, tekrarlayan sakatlık, adet düzensizliği veya istemeden kilo kaybı varsa doktoruna danış.");
  else if (v < 25) out.push("Endeksin genel aralığın içinde.", "Düzenli koşu, yeterli beslenme ve dinlenmeyle devam.");
  else if (v < 30) out.push("Endeksin genel aralığın üstünde. Kaslı koşucularda bu olağan olabilir, bel ölçüsü daha iyi fikir verir.");
  else out.push("Endeksin genel aralığın üstünde. Koşu sağlığına iyi gelir, süreyi ve tempoyu yavaş yavaş artır.", "Antrenmanı ağırlaştırmadan önce bir doktor kontrolü iyi olur.");
  if (v < 18.5) { /* bel yorumu gerekmez */ }
  else if (v >= 35) out.push("Bu aralıkta bel/boy oranı ölçüt olarak kullanılmaz, değerlendirmeyi doktorun yapar.");
  else if (!o) out.push("Bel ölçünü de girersen değerlendirme daha doğru olur.");
  else if (o < 0.5) out.push(`Bel/boy oranın ${belBoy(x)}, önerilen 0,50 sınırının altında.`);
  else out.push(`Bel/boy oranın ${belBoy(x)}, önerilen 0,50 sınırının ${o === 0.5 ? "tam üzerinde" : "üstünde"}. Kalp ve şeker sağlığın için doktoruna danışman ${o < 0.6 ? "iyi olur" : "önerilir"}.`);
  out.push("Koşarken göğüs ağrısı, bayılma hissi veya olağan dışı nefes darlığı olursa dur ve 112'yi ara.");
  return html`<details class="durum"><summary>Durum Değerlendirmesi</summary>${out.map((t) => html`<p>${t}</p>`)}<p class="hint">Genel bilgidir, teşhis değildir. 18 yaş altı ve hamileler için geçerli değildir.</p></details>`;
}
const bodyCard = () => {
  const x = bodyList()[0], gizli = store.get(bodyKey() + "-gizli") === "1";
  return html`<section class="in"><div class="bodyhead"><h2>Vücut kitle endeksi</h2>${x && html`<button class="link" ${act("bodyHide")}>${gizli ? "Göster" : "Gizle"}</button>`}</div><p class="hint">Yalnızca sen görürsün.</p>${!x ? html`<button class="btn ghost" ${act("bodyNew")}>Hesapla</button>` : gizli ? html`<p class="price" aria-label="Gizli">•••</p>` : html`${vkiBar(x)}<p class="meta">${dayText(x.day)} · ${num(x.kg)} kg${x.bel ? ` · Bel/boy oranı ${belBoy(x)}` : ""}</p>${durum(x)}<div class="btns"><button class="btn ghost" ${act("bodyNew")}>Yeni ölçü gir</button><button class="link" ${act("body")}>Ayrıntılar</button></div>`}</section>`;
};
function bodyActions() {
  actions.bodyHide = async () => { const k = bodyKey() + "-gizli"; store.set(k, store.get(k) === "1" ? "" : "1"); await render(); };
  const form = () => {
    const last = bodyList()[0] || {}, n = (v) => v ? String(v).replace(".", ",") : "";
    openSheet("Ölçülerim", html`<p class="private">Bu bilgileri senden başkası göremez.</p><div class="two">${field("Boy (cm)", "cm", n(last.cm), html`inputmode="decimal" placeholder="175" autocomplete="off"`)}${field("Kilo (kg)", "kg", n(last.kg), html`inputmode="decimal" placeholder="70,5" autocomplete="off"`)}</div>${field("Bel (cm, isteğe bağlı)", "bel", n(last.bel), html`inputmode="decimal" autocomplete="off"`, "Nefesini verdikten sonra göbeğin hemen üstünden ölç.")}`, {
      submit: async (v) => {
        const read = (k, lo, hi, m) => { let x = parseKm(v[k]); if (k === "cm" && x && x < 3) x = Math.round(x * 100); return need(x >= lo && x <= hi ? x : null, m); };
        const x = { day: isoDay(), cm: read("cm", 120, 230, "Boyunu santimetre olarak yaz, örneğin 175"), kg: read("kg", 30, 250, "Kilonu yaz, örneğin 70,5"), bel: v.bel.trim() ? read("bel", 40, 200, "Bel ölçünü santimetre olarak yaz") : null };
        try { localStorage.setItem(bodyKey(), JSON.stringify([x, ...bodyList().filter((y) => y.day !== x.day)].slice(0, 100))); }
        catch { throw new Error("Bu telefonda kaydedilemedi. Gizli sekmedeysen uygulamayı normal aç."); }
        navigator.storage?.persist?.().catch(() => {});
        await done("Ölçün kaydedildi");
      },
    });
  };
  actions.body = () => {
    const list = bodyList(), x = list[0];
    openSheet("Vücut kitle endeksi", html`<p class="private">Bu bilgileri senden başkası göremez.</p>
      ${vkiBar(x)}
      <p class="hint">Dünya Sağlık Örgütü'nün yetişkinler için kullandığı aralıklar, 18 yaş altı için geçerli değildir.</p>
      ${x.bel ? html`<p><b>Bel/boy oranı: ${belBoy(x)}</b><br>Genel ölçü, belin boyun yarısından (0,50) az olmasıdır.</p>` : ""}
      <p>Endeks kasla yağı ayırmaz. Kaslı koşucularda olduğundan yüksek çıkabilir.</p>
      ${list.length > 1 ? html`<h3>Önceki ölçüler</h3><ul class="rows plain">${list.slice(1, 13).map((y) => html`<li><strong>${num(vki(y))}</strong><span>${dayText(y.day, { day: "numeric", month: "long", year: "numeric" })} · ${num(y.kg)} kg${y.bel ? ` · bel ${num(y.bel)} cm` : ""}</span></li>`)}</ul>` : ""}
      <p class="hint">Bu bir teşhis değildir. Sağlığınla ilgili sorun için doktoruna danış.</p>
      <div class="btns"><button type="button" class="btn" ${act("bodyNew")}>Yeni ölçü gir</button><button type="button" class="link" ${act("bodyDel")}>Ölçülerimi sil</button></div>`);
  };
  actions.bodyNew = () => store.get(bodyKey() + "-uyari") ? form() : ask("Senden başkası göremez", "Gireceğin boy, kilo ve bel ölçüsünü yalnızca sen görürsün. Admin ve coach da göremez. Bilgiler sadece bu telefonda durur, hiçbir yere gönderilmez. Telefon değiştirirsen veya uygulamayı silersen kaybolur.", "Anladım, devam et", () => { store.set(bodyKey() + "-uyari", "1"); form(); });
  actions.bodyDel = () => ask("Ölçülerimi sil", "Bu telefondaki bütün ölçülerin silinir. Geri alınamaz.", "Sil", async () => { bodyClear(); await done("Ölçülerin silindi"); });
}
function boardActions(d, uid) {
  if (uid === S.me.id) actions.goal = () => {
    const g = (p) => { const y = d.goals.find((z) => z.period === p); return y ? num(+y.km) : ""; };
    openSheet("Hedefim", html`<div class="two">${field("Haftalık km", "week", g("week"), html`inputmode="decimal" placeholder="40"`)}${field("Aylık km", "month", g("month"), html`inputmode="decimal" placeholder="160"`)}</div><p class="hint">Sen değiştirene kadar her hafta ve her ay geçerli kalır. Boş bıraktığın hedef kaldırılır.</p>`, {
      submit: async (v) => {
        const vals = ["week", "month"].map((p) => [p, v[p].trim() ? need(parseKm(v[p]), "Km değerini sayı olarak yaz") : null]);
        if (vals.some(([, k]) => k > 3000)) throw new Error("Hedef en fazla 3000 km olabilir");
        for (const [p, k] of vals) await api.setGoal([uid], p, k);
        await done("Hedefin kaydedildi");
      },
    });
  };
  actions.run = (id) => {
    const r = d.runs.find((x) => x.id == id);
    openSheet(r ? "Koşuyu düzenle" : "Koşu ekle", html`${field("Mesafe (km)", "km", r ? String(r.km).replace(".", ",") : "", html`inputmode="decimal" placeholder="8,5" autofocus`)}${sureAlani(r?.seconds)}<p class="hint" id="pace"></p>${field("Gün", "day", r?.day || isoDay(), html`type="date" max="${isoDay()}"`)}${field("Not (isteğe bağlı)", "note", r?.note, html`maxlength="200"`)}`, {
      extra: r && html`<button type="button" class="btn ghost" ${act("delRun", r.id)}>Sil</button>`,
      submit: async (v) => { await api.saveRun({ id: r?.id, user_id: uid, km: need(parseKm(v.km), "Mesafeyi sayı olarak yaz, örneğin 8,5"), day: need(v.day, "Günü seç"), seconds: sureOku(v.sure), note: v.note.trim() }); await done("Koşu kaydedildi"); },
    });
    $("form", sheet).addEventListener("input", paceGoster); paceGoster();
  };
  // "Koşuya katıldın mı?" bildirimine dokununca açılır.
  if (uid === S.me.id) {
    actions.askRun = (day) => {
      const old = d.runs.filter((x) => x.day === day);
      if (old.length) return toast(`Bu koşun kayıtlı: ${num(sum(old, day, day))} km`);
      smartRun(day, true);
    };
    actions.noRun = async (day) => { store.set("rz5-katilmadim-" + uid, [day, ...noRuns()].slice(0, 5).join(",")); sheet.close(); await render(); };
    actions.quickKm = (k) => { $("[name=km]", sheet).value = k; paceGoster(); };
    // Koşu kartı: o günün programındaki gruplar (Salı ve Pazar tempo, Perşembe kulvar) ve "Özel". Grubun km'si ve adı kendiliğinden yazılır.
    const smartRun = (day, asked) => {
      let list = [], oku = null; // oku: ekran görüntüsünden gelen km
      const tam = (k) => String(k).replace(".", ",");
      const say = (g) => `${dayText(day, { weekday: "long" })} · ${g.label}`.slice(0, 200);
      const paint = () => {
        const s = (d.sessions || []).find((x) => x.day === day && (!x.group_name || x.group_name === S.me.group_name) && (asked || +new Date(`${day}T${x.start_time || "00:00:00"}+03:00`) <= Date.now()));
        list = s ? runGroups(s) : [];
        const last = [...d.log || []].sort((a, b) => a.day < b.day ? 1 : -1).map((r) => list.findIndex((g) => say(g) === r.note)).find((n) => n >= 0);
        const sel = !list.length || d.runs.some((r) => r.day === day) ? "ozel" : last ?? "";
        $("#gruplar", sheet).innerHTML = list.length ? html`<legend>${s.title}</legend>${[...list.map((g, n) => [n, g.label, g.sub]), ["ozel", "Özel", "Kendi koşum"]].map(([v, t, sub]) => html`<label class="check"><input type="radio" name="grup" value="${v}" ${v === sel ? html`checked` : ""}><span>${t}${sub && html`<small>${sub}</small>`}</span></label>`)}`.toString() : "";
        pick(sel);
      };
      const pick = (v) => {
        const own = v === "ozel", g = list[v], km = $("[name=km]", sheet);
        $("#ozel", sheet).hidden = !own; $("#kmyeri", sheet).hidden = v === "";
        km.value = oku ? tam(oku) : g?.km ? num(g.km) : ""; paceGoster(); $("#kmnot", sheet).textContent = oku ? "Görüntüden okundu, doğruysa kaydet." : own ? "" : g?.km ? "Farklı koştuysan değiştir." : g?.lane ? "Isınma ve soğuma dahil toplam km'yi yaz." : "Kaç km koştuğunu yaz.";
      };
      openSheet(asked ? "Koşuya katıldın mı?" : "Koşu ekle", html`${asked ? html`<p>${dayText(day, { day: "numeric", month: "long", weekday: "long" })}</p>` : field("Gün", "day", day, html`type="date" max="${isoDay()}"`)}<div class="btns oku">${navigator.clipboard?.read && html`<button type="button" class="btn ghost" id="yapistir">Panodan yapıştır</button>`}<label class="btn ghost"><span>Görüntü seç</span><input type="file" name="gorsel" accept="image/*"></label></div><p class="hint" id="okunan" role="status">Strava'da koşunu paylaş, "Panoya Kopyala"ya bas, sonra buradan yapıştır. Ekran görüntüsü de olur. Km, süre ve pace kendiliğinden yazılır, görüntü telefonundan çıkmaz. <a href="nasil.html#strava">Resimli anlatım</a></p><fieldset id="gruplar"></fieldset>
        <div id="kmyeri"><label>Mesafe (km)<input name="km" inputmode="decimal" placeholder="8,5" autocomplete="off"><small id="kmnot"></small></label>${sureAlani()}<p class="hint" id="pace" role="status"></p></div>
        <div id="ozel"><div class="chips">${[5, 6, 8, 10, 12, 15, 18, 21].map((k) => html`<button type="button" ${act("quickKm", k)}>${k} km</button>`)}</div>${field("Not (isteğe bağlı)", "note", "", html`maxlength="200" placeholder="Sahilde kolay koşu"`)}</div>`, {
        extra: asked && html`<button type="button" class="btn ghost" ${act("noRun", day)}>Katılmadım</button>`,
        submit: async (v) => {
          if (list.length && !v.grup) throw new Error("Önce grubunu veya Özel'i seç");
          const g = list[v.grup]; need(day, "Günü seç"); if (day > isoDay()) throw new Error("İleri bir gün seçilemez");
          await api.saveRun({ user_id: uid, km: need(parseKm(v.km), "Mesafeyi sayı olarak yaz, örneğin 8,5"), day, seconds: sureOku(v.sure), note: g ? say(g) : v.note.trim() });
          await done(asked ? "Koşun kaydedildi, eline sağlık!" : "Koşu kaydedildi");
        },
      });
      $("form", sheet).addEventListener("input", paceGoster);
      $("#gruplar", sheet).onchange = (e) => { $(".err", sheet).textContent = ""; pick(e.target.value); };
      const yukle = async (file) => {
        const box = $("#okunan", sheet), lab = $(".oku", sheet);
        lab.classList.add("mesgul"); box.textContent = "Okunuyor… İlk seferde birkaç saniye sürebilir.";
        try {
          const r = await (await import("./oku.js")).gorselOku(file); if (!box.isConnected) return;
          if (!r.km) { box.textContent = "Km okunamadı. Km'nin göründüğü bir ekran görüntüsü seç veya elle yaz."; return; }
          const secili = $("[name=grup]:checked", sheet)?.value; oku = r.km; $("[name=sure]", sheet).value = r.sn ? fmtTime(r.sn) : "";
          if (!asked && r.day && r.day !== day) { day = r.day; $("[name=day]", sheet).value = day; paint(); } else pick(list.length ? secili ?? "" : "ozel");
          box.textContent = `${[`${tam(r.km)} km`, r.sn && fmtTime(r.sn), r.sn && pace(r.sn, r.km)].filter(Boolean).join(", ")} okundu${r.day ? `, ${dayText(r.day)}` : ""}.${asked && r.day && r.day !== day ? ` Dikkat: Bu koşu ${dayText(day)} için değil gibi görünüyor.` : list.length && !$("[name=grup]:checked", sheet) ? " Şimdi grubunu seç." : ""}`;
        } catch (err) { if (box.isConnected) box.textContent = err.message; } finally { lab.classList.remove("mesgul"); }
      };
      $("[name=gorsel]", sheet).onchange = (e) => { const f = e.target.files[0]; if (f) yukle(f); e.target.value = ""; };
      const yap = $("#yapistir", sheet);
      if (yap) yap.onclick = async () => {
        const box = $("#okunan", sheet);
        try {
          const items = await navigator.clipboard.read(), it = items.find((x) => x.types.some((t) => t.startsWith("image/")));
          if (!it) { box.textContent = "Panoda görüntü yok. Strava'da \"Panoya Kopyala\"ya bas, sonra tekrar dene."; return; }
          await yukle(await it.getType(it.types.find((t) => t.startsWith("image/"))));
        } catch { if (box.isConnected) box.textContent = "Panoya erişilemedi. Çıkan \"Yapıştır\" yazısına dokun veya Görüntü seç'i kullan."; }
      };
      // Bilgisayarda Ctrl+V
      $("form", sheet).addEventListener("paste", (e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); yukle(f); } });
      if (!asked) $("[name=day]", sheet).onchange = (e) => { day = e.target.value; paint(); };
      paint();
    };
    const plain = actions.run;
    actions.run = (id) => id ? plain(id) : smartRun(isoDay());
  }
  actions.delRun = async (id) => { await api.delRun(+id); await done("Koşu silindi"); };
  actions.best = (k) => {
    const b = d.bests.find((x) => x.distance === k);
    openSheet(DIST[k][0], html`${field("Süre", "t", b ? fmtTime(b.seconds) : "", html`inputmode="text" autofocus placeholder="${k === "5K" || k === "10K" ? "24:30" : "1:52:10"}"`, "dakika:saniye veya saat:dakika:saniye")}${field("Tarih (isteğe bağlı)", "day", b?.day, html`type="date" max="${isoDay()}"`)}`, {
      extra: b && html`<button type="button" class="btn ghost" ${act("delBest", k)}>Sil</button>`,
      submit: async (v) => {
        const s = need(parseTime(v.t), "Süreyi 24:30 veya 1:52:10 gibi yaz");
        if (s / DIST[k][1] < 140 || s > 86400) throw new Error("Bu süre bu mesafe için olası değil, kontrol et");
        await api.saveBest({ user_id: uid, distance: k, seconds: s, day: v.day || null }); await done("Süre kaydedildi");
      },
    });
  };
  actions.delBest = async (k) => { await api.delBest(uid, k); await done("Süre silindi"); };
}
// Program: tarih + ad. Sabit günler Salı, Perşembe, Pazar; yönetimde boş olanlar da listelenir.
const STRAVA_URL = "https://www.strava.com/clubs/1185468/";
// from: Strava'daki sıradaki tarih; Program boşsa öncesi atlanır. id: Strava etkinlik numarası.
const STRAVA = {
  2: { gun: "Salı", time: "19:45", what: "Salı koşusu", from: "2026-12-29", name: "Uzgör Sigorta Salı Akşam Koşusu", place: "Büyükçekmece Sahil, Festival Kafe arkası", id: "3571507976864421974", extra: ["* 6K, 5:15 pace", "* 6K, 6:30 pace", "* 5K, 7:00 pace", "* Yürü-koş"], auto: "Pazartesi 09.42'deki otomatik paylaşım yapılmış olabilir." },
  4: { gun: "Perşembe", time: "20:45", what: "Perşembe intervali", from: "2027-01-07", name: "HedraPack A.Ş Perşembe Intervali", place: "Büyükçekmece Atatürk Spor Kompleksi", id: "3571508170409542058", extra: ["İnterval antrenmanı"], auto: "Perşembe için otomatik paylaşım yok." },
  0: { gun: "Pazar", time: "08:30", what: "Pazar uzunu", from: "2026-12-27", name: "Aykut Gayrimenkul Pazar Uzunu", place: "Büyükçekmece Sahil", id: "3571508336993827920", extra: ["Farklı hız gruplarında koşu"], auto: "Cumartesi 09.42'deki otomatik paylaşım yapılmış olabilir." },
};
const FIXED = { 2: "Salı Koşusu", 4: "Perşembe İntervali", 0: "Pazar Uzunu" };
const dow = (d) => new Date(d + "T00:00:00Z").getUTCDay();
const dateHead = (d) => html`<p class="when"><strong>${d.split("-").reverse().join(".")}</strong> ${dayText(d, { weekday: "long" })}${d === isoDay() && html`<em class="tag declared">Bugün</em>`}</p>`;
const TEMPO = ["6K, 5:15 pace", "6K, 6:30 pace", "5K, 7:00 pace", "Yürü-koş"], LANES = [0, 1, 2, 3];
// "Geliyorum": üye sayıyı ve vasfı olanları görür, bütün adları Admin, Kaptan ve Coach.
const goBox = (s, g) => { const n = g?.going || 0; return html`<div class="gel"><button class="btn ${g?.mine ? "" : "ghost"}" ${act("going", s.id)} aria-pressed="${String(!!g?.mine)}">Geliyorum${g?.mine && " ✓"}</button><p>${n ? html`${isLead() && g.names ? html`<button class="link" ${act("goers", s.id)}>${n} kişi geliyor</button>` : html`<b>${n} kişi geliyor</b>`}${g.leads.length > 0 && html`<small>${g.leads.join(", ")}</small>`}` : "İlk sen katıl"}</p></div>`; };
const goActions = (going) => {
  const of = (id) => going.find((x) => x.session_id == id);
  actions.going = async (id) => { const on = !of(id)?.mine; await api.setGoing(+id, on); toast(on ? "Geliyorsun, görüşmek üzere!" : "Listeden çıktın"); await render(); };
  actions.goers = (id) => openSheet(`Gelecekler (${of(id).going})`, html`<ul class="rows plain">${of(id).names.map((n) => html`<li><strong>${n}</strong></li>`)}</ul>`);
};
const sessionItem = (s, edit, open, foot) => {
  const head = html`${dateHead(s.day)}<h2>${s.title}</h2>${(s.start_time || s.place || s.group_name) && html`<p class="meta">${[s.start_time?.slice(0, 5), s.place, s.group_name && s.group_name + " grubu"].filter(Boolean).join(" · ")}</p>`}`;
  const lanes = s.plan?.type === "kulvar" && s.plan.items, detail = s.detail && html`<p class="body">${s.detail}</p>`;
  return html`<li>${lanes ? html`<details class="plan" ${open && html`open`}><summary>${head}<span class="more">Kulvar programları</span></summary>${detail}${lanes.map((x, i) => html`<details class="lane" name="lane${s.id}"><summary>${i + 1}. Kulvar</summary><p class="body">${x || "Henüz yazılmadı."}</p></details>`)}</details>`
    : html`${head}${detail}${s.plan?.items.length ? html`<ul class="tempo">${s.plan.items.map((x) => html`<li>${x}</li>`)}</ul>` : ""}`}${edit && html`<button class="link" ${act("session", s.id)}>Düzenle</button>`}${foot}</li>`;
};
const pastSessions = (list, edit) => list.length ? html`<details class="past"><summary>Geçmiş programlar</summary><ul class="prog">${[...list].reverse().map((s) => sessionItem(s, edit))}</ul></details>` : "";

// Kapatılan kart bir hafta çıkmaz.
const snoozed = (k) => Date.now() - (+store.get("rz5-kart-" + k) || 0) < 6048e5;
const pushOn = () => pushable() && Notification.permission === "granted" && store.get("rz5-push") !== "off";
const PUSH_HOW = () => ios ? "iPhone'da: Ayarlar > Bildirimler > RunZone5 > Bildirimlere İzin Ver."
  : standalone() ? "Android'de: Ana ekrandaki RunZone5 simgesine basılı tut > Uygulama bilgisi > Bildirimler > Aç."
    : "Tarayıcıda: Adres çubuğunun solundaki simgeye dokun > İzinler > Bildirimler > İzin ver.";
// Program: antrenman (haftalık / aylık) ve yarış sekmeleri
const progTabs = () => { actions.progTab = async (t) => { S.prog = t; await render(); }; return html`<div class="seg">${[["antrenman", "Antrenman programları"], ["yaris", "Yarış programları"]].map(([k, t]) => html`<button ${act("progTab", k)} aria-pressed="${String((S.prog || "antrenman") === k)}">${t}</button>`)}</div>`; };
const monthStart = (day, n = 0) => { const d = new Date(day.slice(0, 8) + "01T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
const span = (kind, from) => kind === "month" ? [from, addDays(monthStart(from, 1), -1)] : [from, addDays(from, 6)];
const spanText = (kind, from) => {
  if (kind === "month") return dayText(from, { month: "long", year: "numeric" });
  const to = addDays(from, 6); return from.slice(0, 7) === to.slice(0, 7) ? `${+from.slice(8)} – ${dayText(to)}` : `${dayText(from)} – ${dayText(to)}`;
};
const waUrl = (v) => { const u = readUrl(v); if (u && !/^https:\/\/(chat\.whatsapp\.com|(www\.)?whatsapp\.com|wa\.me)\/\S+$/.test(u)) throw new Error("WhatsApp grubunun davet bağlantısını yapıştır, https://chat.whatsapp.com/ ile başlar"); return u && u.split("?")[0]; };
const KOD_YOK = ["Bekleniyor", "Bu yarış için grup indirim kodumuz yok"];
const ICONS = [["konakla", "🏨"], ["otel", "🏨"], ["deniz", "🌊"], ["tekne", "🌊"], ["gezi", "🗺️"], ["yemek", "🍽️"], ["meyhane", "🎷"], ["cheer", "📣"], ["parkur", "👟"], ["servis", "🚌"]];
const icon = (t) => ICONS.find(([k]) => t.toLocaleLowerCase("tr").includes(k))?.[1] || "📌";
const info = (ic, label, v) => html`<li><i aria-hidden="true">${ic}</i><div><b>${label}</b>${v}</div></li>`;
const raceItem = (r, edit, open) => {
  const left = Math.round((new Date(r.day) - new Date(isoDay())) / 864e5);
  const more = lines(r.extras).map((x) => { const i = x.indexOf(":"), t = i > 0 ? x.slice(0, i).trim() : ""; return info(icon(t || x), t, linked(i > 0 ? x.slice(i + 1).trim() : x)); });
  return html`<li><details class="plan" ${open && html`open`}><summary>${dateHead(r.day)}<h2>${r.name}</h2><p class="meta">${[r.place, left > 0 && `${left} gün kaldı`].filter(Boolean).join(" · ")}</p></summary><ul class="info">
    ${(r.code || r.code_note) && info("🏷️", "İndirim kodu", r.code ? html`<button class="kod" ${act("copy", r.code)} aria-label="${r.code} kodunu kopyala">${r.code}<small>Kopyala</small></button>` : r.code_note)}
    ${!r.url && r.url_note && info("🔗", "Kayıt", linked(r.url_note))}${r.shuttle && info("🚌", "Servis", linked(r.shuttle))}${more}</ul>
    ${r.program && html`<h3>Hazırlık programı</h3><p class="body">${linked(r.program)}</p>`}
    ${(r.wa_url || r.url) && html`<div class="btns">${r.url && html`<a class="btn" href="${r.url}" target="_blank" rel="noopener">Yarışa kayıt ol</a>`}${r.wa_url && html`<a class="btn ghost" href="${r.wa_url}" target="_blank" rel="noopener">WhatsApp grubuna katıl</a>`}</div>`}</details>${edit && html`<button class="link" ${act("race", r.id)}>Düzenle</button>`}</li>`;
};
function raceList(list, edit) {
  const next = list.filter((r) => r.day >= isoDay()), past = list.filter((r) => r.day < isoDay()).reverse(), months = [...new Set(next.map((r) => r.day.slice(0, 7)))];
  return html`${next.length ? months.map((m) => html`<h3 class="ay">${dayText(m + "-01", { month: "long", year: "numeric" })}</h3><ul class="prog races">${next.filter((r) => r.day.startsWith(m)).map((r) => raceItem(r, edit, !edit && r === next[0]))}</ul>`) : empty("Yaklaşan yarış yok. Eklenince burada görünecek.")}${past.length ? html`<details class="past"><summary>Geçmiş yarışlar</summary><ul class="prog races">${past.map((r) => raceItem(r, edit))}</ul></details>` : ""}`;
}
function helpCard() {
  if (api.demo) return "";
  const close = (k) => html`<button class="link" ${act("hideHelp", k)}>Sonra</button>`;
  if (!standalone() && (ios || S.install) && !snoozed("kur")) return html`<aside class="tip in"><h3>Uygulamayı ana ekrana ekle</h3>${ios
    ? html`<p>Paylaş simgesine dokun, "Ana Ekrana Ekle"yi seç ve uygulamayı oradan aç. iPhone'da bildirim ancak böyle gelir.</p>`
    : html`<p>Tek dokunuşla açılır, tam ekran çalışır.</p><button class="btn" ${act("install")}>Ekle</button>`}${close("kur")}</aside>`;
  if (!pushable() || pushOn() || snoozed("bildirim")) return "";
  return html`<aside class="tip in warn"><h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4M4 3l16 18"/></svg>Bildirimlerin kapalı, duyuruları kaçırabilirsin</h3>${Notification.permission === "denied"
    ? html`<p>${PUSH_HOW()}</p>` : html`<p>Duyurular ve koşu hatırlatmaları telefonuna gelsin.</p><button class="btn" ${act("push")}>Bildirimleri aç</button>`}${close("bildirim")}</aside>`;
}
// Koşu bitince bildirim gelmese de Pano'da sorulur; ertesi gün sonuna kadar durur. Saatler 18-kosu-sorusu.sql ile aynı.
const askAt = (s) => +new Date(`${s.day}T${(s.start_time || "21:00").slice(0, 5)}:00+03:00`) + (!s.start_time ? 0 : s.start_time < "12:00" ? 180 : 105) * 6e4;
// Program metninden seçenek: "6K, 5:15 pace" → 6 km. Kulvarda km yazılmaz, toplamı üye girer.
const runGroups = (s) => {
  const thu = dow(s.day) === 4, p = s.plan || (dow(s.day) === 2 ? { type: "tempo", items: TEMPO } : null);
  if (p?.type === "kulvar" || (!p && thu)) return LANES.map((n) => ({ lane: true, label: `${n + 1}. Kulvar`, sub: (p?.items[n] || "").replace(/\s+/g, " ").slice(0, 90) }));
  return (p?.items || []).filter((t) => t.trim()).map((t) => { const m = t.match(/(\d+(?:[.,]\d+)?)\s*(?:km|k)(?![a-zçğıöşü])/i); return { label: t.trim(), km: m && parseKm(m[1]) }; });
};
const noRuns = () => (store.get("rz5-katilmadim-" + S.me.id) || "").split(",").filter(Boolean);
function askCard(list, runs) {
  const s = list.filter((x) => (!x.group_name || x.group_name === S.me.group_name) && askAt(x) <= Date.now() && !runs.some((r) => r.day === x.day) && !noRuns().includes(x.day)).at(-1);
  return s ? html`<aside class="tip in ask"><h3>Koşuya katıldın mı?</h3><p>${s.title}, ${dayText(s.day, { day: "numeric", month: "long", weekday: "long" })}</p><button class="btn" ${act("askRun", s.day)}>Grubunu seç</button><button class="link" ${act("noRun", s.day)}>Katılmadım</button></aside>` : "";
}

// Üye ekranları ---------------------------------------------------------------
const views = {
  async pano() {
    const [d, ev, an, inf, ses, mine, going] = await Promise.all([api.board(S.me.id, boardFrom()), api.events(), api.announcements(), api.info(), api.sessions(addDays(isoDay(), -21), addDays(isoDay(), 7)), api.myRaces(), api.going(isoDay(), addDays(isoDay(), 7))]), now = new Date();
    const ant = ses.find((s) => (!s.group_name || s.group_name === S.me.group_name) && s.day >= isoDay() && new Date(`${s.day}T${s.start_time || "23:59:00"}+03:00`) > now); goActions(going);
    raceActions(mine); d.races = raceCard(mine); d.sessions = ses;
    boardActions(d, S.me.id); bodyActions(); setUnread(an); newAwards(awards(d.log));
    const codes = inf.codes.filter((c) => !c.valid_until || c.valid_until >= isoDay());
    actions.codes = () => openSheet("İndirim kodları", html`<ul class="rows codes">${codes.map((c) => html`<li><div><strong>${c.race}</strong><span>${[c.discount, until(c.valid_until)].filter(Boolean).join(" · ")}</span>${c.url && html`<a class="link" href="${c.url}" target="_blank" rel="noopener">Siteye git</a>`}</div><button type="button" class="code" ${act("copyCode", c.code)} aria-label="${c.code} kodunu kopyala">${c.code}<small>Kopyala</small></button></li>`)}</ul>`);
    actions.copyCode = async (c) => { await navigator.clipboard.writeText(c); sheet.querySelectorAll(".code").forEach((b) => { $("small", b).textContent = b.dataset.id === c ? "Kopyalandı ✓" : "Kopyala"; }); };
    const next = ev.find((e) => e.joined && new Date(e.starts_at) > new Date());
    return html`${askCard(ses.filter((s) => s.day <= isoDay() && s.day >= addDays(isoDay(), -1)), d.runs)}${helpCard()}${ant && html`<section class="in antrenman"><h2>Sıradaki antrenman</h2><a class="next" href="#program"><strong>${ant.title}</strong><span>${[ant.day === isoDay() ? "Bugün" : ant.day === addDays(isoDay(), 1) ? "Yarın" : dayText(ant.day, { day: "numeric", month: "long", weekday: "long" }), ant.start_time?.slice(0, 5), ant.place].filter(Boolean).join(" · ")}</span></a>${goBox(ant, going.find((x) => x.session_id === ant.id))}</section>`}${boardView(d, true, "pano")}${next && html`<section class="in"><h2>Sıradaki etkinliğin</h2><a class="next" href="#etkinlikler"><strong>${next.title}</strong><span>${whenE(next.starts_at)}${next.place && ` · ${next.place}`}</span></a></section>`}<section class="in">${codes.length ? html`<button class="next open" ${act("codes")}><strong>İndirim kodları</strong><span>${codes.length} kod, görmek için dokun</span></button>` : ""}${sponsorView(inf.sponsors)}${socialView(inf.links) || insta}</section>`;
  },
  async gelisim() {
    const d = await api.board(S.me.id, boardFrom()); boardActions(d, S.me.id); bodyActions();
    return html`<section class="in ustbas"><a class="link" href="#pano">‹ Pano</a><h1>Gelişimim</h1></section>${boardView(d, true, "gelisim")}${bodyCard()}`;
  },
  async program() {
    if (S.prog === "yaris") return html`<section class="in"><h1>Program</h1>${progTabs()}${raceList(await api.races())}</section>`;
    const today = isoDay(), kind = S.per || "week"; let [list, going] = await Promise.all([api.sessions(addDays(monthStart(today, -1), -6), addDays(today, 130)), api.going(today, addDays(today, 130))]); goActions(going);
    if (!can("program") || S.me.role === "admin") list = list.filter((s) => !s.group_name || s.group_name === S.me.group_name);
    const start = (d) => kind === "month" ? monthStart(d) : monday(d), move = (from, n) => kind === "month" ? monthStart(from, n) : addDays(from, 7 * n);
    const from = start(S.at || list.find((s) => s.day >= today)?.day || today), [a, b] = span(kind, from), here = list.filter((s) => s.day >= a && s.day <= b), next = here.filter((s) => s.day >= today);
    actions.per = async (k) => { S.per = k; S.at = null; await render(); };
    actions.move = async (n) => { S.at = move(from, +n); await render(); };
    const canGo = (n) => { const f = move(from, n); return n < 0 ? f >= start(monthStart(today, -1)) : f <= addDays(today, 100); };
    const arrow = (n, t, label) => html`<button ${act("move", n)} aria-label="${label}" ${canGo(n) ? "" : html`disabled`}>${t}</button>`;
    return html`<section class="in"><h1>Program</h1>${progTabs()}<div class="chips per">${[["week", "Haftalık"], ["month", "Aylık"]].map(([k, t]) => html`<button ${act("per", k)} aria-pressed="${String(kind === k)}">${t}</button>`)}</div>
      <div class="span">${arrow(-1, "‹", "Önceki")}<strong>${spanText(kind, from)}</strong>${arrow(1, "›", "Sonraki")}</div>
      ${next.length ? html`<ul class="prog">${next.map((s, i) => sessionItem(s, false, !i, goBox(s, going.find((x) => x.session_id === s.id))))}</ul>` : empty(b < today ? "Bu tarihler geçti." : kind === "month" ? "Bu ay için program henüz girilmedi." : "Bu hafta için program henüz girilmedi.")}${pastSessions(here.filter((s) => s.day < today))}</section>`;
  },
  // Yarış takvimi: Yol, Trail ve üyenin kendi listesi
  async yarislar() {
    const [all, scan] = await Promise.all([api.calendar(), can("program") ? api.lastScan() : null]), kind = S.rk || "yol", mine = all.filter((r) => r.picked), list = kind === "benim" ? mine : all.filter((r) => r.kind === kind);
    raceActions(all);
    actions.raceKind = async (k) => { S.rk = k; S.rc = ""; await render(); };
    actions.scan = async () => { const x = await api.scanRaces(); await render(); toast(x.added ? `${x.added} yeni yarış eklendi` : "Yeni yarış yok"); };
    const row = (r) => html`<button class="ad" ${act("race", r.id)}><strong>${r.name}</strong><span>${[r.city, r.dist].filter(Boolean).join(" · ")}</span>${raceTags(r)}${r.picked && html`<em class="tag ${r.registered ? "approved" : ""}">${r.registered ? "Kayıt olundu ✓" : "Listemde"}</em>`}</button><button class="sec" ${act("pick", r.id)} aria-pressed="${String(!!r.picked)}" aria-label="${r.name}: ${r.picked ? "listemden çıkar" : "listeme ekle"}">${r.picked ? "✓" : "+"}</button>`;
    return html`<section class="in"><h1>Yarışlar</h1><div class="seg uc">${[["yol", "Yol"], ["trail", "Trail"], ["benim", `Yarışlarım${mine.length ? ` (${mine.length})` : ""}`]].map(([k, t]) => html`<button ${act("raceKind", k)} aria-pressed="${String(kind === k)}">${t}</button>`)}</div>
      ${kind !== "benim" ? html`${raceFilter(list, S.rq, S.rc)}<p class="hint">Koşacağın yarışı + ile listene ekle, açılışta Pano'da görünür.</p>` : ""}
      ${list.length ? html`${byMonth(list, row)}<p class="empty yok-yaris" hidden>Aramana uyan yarış yok.</p>` : empty(kind === "benim" ? "Henüz yarış seçmedin. Yol veya Trail listesinden + ile ekle." : "Yaklaşan yarış yok.")}
      ${kind !== "benim" ? html`<div class="kaynak"><p class="hint">Bilgiler her sabah 07.00'de bu takvimlerden derlenir: ${Object.values(KAYNAK).map(([n, u], i) => html`${i ? ", " : ""}<a href="${u}" target="_blank" rel="noopener">${n}</a>`)}. Kesin tarih için yarışın kendi sayfasına bak.</p>
      ${can("program") && html`${scan ? html`<p class="hint">Son tarama ${when(scan.at)}: ${scan.found} yarış, ${scan.added} yeni.${Object.entries(scan.report).filter(([, x]) => x.error).map(([k]) => html` <b>${KAYNAK[k]?.[0]} okunamadı.</b>`)}</p>` : ""}<div class="btns"><button class="btn ghost" ${act("scan")}>Şimdi tara</button><a class="btn ghost" href="yarislar.html" target="_blank" rel="noopener">Takvim sayfası</a></div>`}</div>` : ""}</section>`;
  },
  async etkinlikler() {
    const list = await api.events(), now = new Date(), up = list.filter((e) => new Date(e.starts_at) > now), past = list.filter((e) => new Date(e.starts_at) <= now).reverse();
    actions.join = async (id) => { await api.joinEvent(+id); toast("Kaydın alındı"); await render(); };
    actions.leave = (id) => ask("Katılımını iptal et", "Yerin başkasına açılacak.", "İptal et", async () => { await api.leaveEvent(+id); await done("Katılımın iptal edildi"); });
    actions.signup = (id) => {
      const e = list.find((x) => x.id == id);
      openSheet(e.title, html`<p class="price">${e.price ? html`${money(e.price)}<small> kişi başı</small>` : "Ücretsiz"}</p>${field("Ad soyad", "name", S.me.full_name, html`autocomplete="name" maxlength="80"`)}${phoneField(S.me.phone)}${field("E-posta", "email", S.me.email, html`type="email" autocomplete="email" maxlength="200"`)}${peopleFields(e.price, e.capacity ? e.capacity - e.joined_count : null)}<label class="check"><input type="checkbox" name="consent"><span>Bilgilerimin bu etkinliğin kaydı ve organizasyonu için kullanılmasını kabul ediyorum.</span></label>`, {
        label: "Kayıt ol",
        submit: async (v, f) => {
          if (v.name.trim().length < 3) throw new Error("Ad soyad yaz");
          const phone = readPhone(v);
          if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) throw new Error("E-posta adresini kontrol et");
          const guests = readGuests(f);
          if (!v.consent) throw new Error("Devam etmek için onay kutusunu işaretle");
          const token = await api.register(e.public_code, { name: v.name.trim(), phone, email: v.email.trim(), guests }); if (!S.me.phone) S.me = await api.me().catch(() => null) || S.me; await render(); await actions.reg(token);
        },
      });
      bindPeople($("form", sheet), e.price);
    };
    actions.reg = async (token) => {
      const x = await api.registration(token); if (!x) return render();
      openSheet(x.title, html`${STEPS(x)}${party(x)}${payBox(x)}${x.status === "waiting" && html`<button type="button" class="btn" ${act("paid", token)}>Ödemeyi yaptım</button>`}${(x.status === "waiting" || (x.status === "approved" && !x.amount)) && html`<button type="button" class="link" ${act("unreg", token)}>Kaydımı iptal et</button>`}`);
    };
    actions.paid = async (token) => { await api.declarePayment(token); await render(); await actions.reg(token); };
    actions.unreg = (token) => ask("Kaydını iptal et", "Yerin başkasına açılacak.", "İptal et", async () => { await api.cancelRegistration(token); await done("Kaydın iptal edildi"); });
    const formBtn = (e, full) => e.my_token ? html`<button class="btn ${e.my_status === "waiting" ? "" : "ghost"}" ${act("reg", e.my_token)}>${{ waiting: "Ödemeyi tamamla", declared: "Ödeme kontrol ediliyor", approved: "Kaydın kesinleşti ✓" }[e.my_status]}</button>` : html`<button class="btn" ${full || !e.signup_open ? html`disabled` : ""} ${act("signup", e.id)}>${!e.signup_open ? "Kayıt kapandı" : full ? "Kontenjan doldu" : "Kayıt ol"}</button>`;
    const card = (e, old) => { const full = e.capacity && e.joined_count >= e.capacity; return html`<article class="event"><h2>${e.title}</h2><p class="meta">${whenE(e.starts_at)}${e.place && ` · ${e.place}`}</p>${e.detail && html`<p class="body">${linked(e.detail)}</p>`}<div class="foot"><span>${e.signup === "link" || e.signup === "soon" ? e.price ? `${money(e.price)} kişi başı` : "" : `${e.joined_count}${e.capacity ? ` / ${e.capacity}` : ""} kişi${e.price ? ` · ${money(e.price)}` : ""}`}</span>${old ? e.joined && html`<span class="tag">Katıldın</span>` : e.signup === "form" || e.my_token ? formBtn(e, full) : e.signup === "link" ? html`<a class="btn" href="${e.signup_url}" target="_blank" rel="noopener">Kayıt ol</a>` : e.signup === "soon" ? html`<button class="btn" disabled>Kayıt yakında</button>` : e.joined ? html`<button class="btn ghost" ${act("leave", e.id)}>Katılıyorsun ✓</button>` : html`<button class="btn" ${full ? html`disabled` : ""} ${act("join", e.id)}>${full ? "Kontenjan doldu" : "Katılıyorum"}</button>`}</div>${!old && e.wa_url && html`<a class="btn ghost wa" href="${e.wa_url}" target="_blank" rel="noopener">WhatsApp grubuna katıl</a>`}</article>`; };
    return html`<section class="in"><h1>Etkinlikler</h1>${up.length ? up.map((e) => card(e)) : empty("Planlanan etkinlik yok. Yenisi açılınca burada görünecek.")}${past.length ? html`<h2>Geçmiş</h2>${past.slice(0, 10).map((e) => card(e, true))}` : ""}</section>`;
  },
  async duyurular() {
    const list = (await api.announcements()).filter((a) => new Date(a.publish_at) <= Date.now() + 6e4);
    if (list[0]) store.set("rz5-seen", list[0].publish_at); S.unread = false;
    return html`<section class="in"><h1>Duyurular</h1>${list.length ? list.map((a) => html`<article class="news"><h2>${a.title}</h2><p class="meta">${when(a.publish_at)}</p><p class="body">${a.body}</p></article>`) : empty("Henüz duyuru yok.")}</section>`;
  },
  // Yönetim -------------------------------------------------------------------
  async yonetim() {
    const mon = monday(), [m, ev, an, km, sh] = await Promise.all([api.members(), api.events(), api.announcements(), api.kmTotals(mon, mon), isAdmin() ? api.exportStatus() : null]);
    const active = m.filter((x) => x.status === "active"), pend = m.filter((x) => x.status === "pending"), tot = {};
    km.forEach((r) => { tot[r.user_id] = +r.week; });
    memberActions(m);
    actions.sheetNow = async () => { await api.requestExport(); toast("İstek alındı, tablo en geç 5 dakika içinde güncellenir"); await render(); };
    actions.sheetKey = () => ask("Bağlantı anahtarı", "Yeni anahtar oluşturulunca önceki anahtar çalışmaz, tabloyu yeniden bağlaman gerekir.", "Anahtar oluştur", async () => { const k = await api.newExportKey(); openSheet("Bağlantı anahtarı", html`<p>Bu anahtarla tüm üye kayıtları okunabilir. Yalnızca kendi tablona yapıştır, kimseyle paylaşma.</p><p class="code">${k}</p><button type="button" class="btn" ${act("copy", k)}>Kopyala</button>`); });
    const g = (x) => +(x.goals.find((y) => y.period === "week")?.km || 0), hit = active.filter((x) => g(x) && (tot[x.id] || 0) >= g(x)).length;
    const sched = an.filter((a) => new Date(a.publish_at) > new Date()), up = ev.filter((e) => new Date(e.starts_at) > new Date());
    return html`<section class="in">${adminNav("yonetim")}<h1>Özet</h1><div class="stats"><div><strong>${active.length}</strong>aktif üye</div><div><strong>${num(Object.values(tot).reduce((a, b) => a + b, 0))}</strong>km bu hafta</div><div><strong>${hit}</strong>üye hedefini tuttu</div></div>
      <h2>Onay bekleyenler</h2>${pend.length ? html`<ul class="rows">${pend.map((x) => html`<li class="pend"><div><strong>${x.full_name}</strong><span>${x.email}${x.phone && html`<br>${fmtPhone(x.phone)}`}</span></div><button class="btn" ${act("approve", x.id)}>Onayla</button><button class="btn ghost" ${act("delMember", x.id)}>Reddet</button></li>`)}</ul>` : empty("Bekleyen üyelik yok.")}
      <h2>Bu hafta kim ne kadar koştu</h2><div class="bars wide">${active.map((x) => [x, tot[x.id] || 0]).sort((a, b) => b[1] - a[1]).map(([x, k]) => html`<div><span>${x.full_name}</span><i><b style="width:${Math.min(1, g(x) ? k / g(x) : 0) * 100}%"></b></i><strong>${num(k)}${g(x) ? ` / ${num(g(x))}` : ""} km</strong></div>`)}</div>
      <h2>Yaklaşan</h2><ul class="rows plain">${up.slice(0, 4).map((e) => html`<li><strong>${e.title}</strong><span>${whenE(e.starts_at)} · ${e.joined_count}${e.capacity ? ` / ${e.capacity}` : ""} kişi</span></li>`)}${sched.map((a) => html`<li><strong>${a.title}</strong><span>Planlı duyuru · ${when(a.publish_at)}</span></li>`)}</ul>${!up.length && !sched.length ? empty("Planlı etkinlik veya duyuru yok.") : ""}
      ${isAdmin() && html`<h2>Google Sheet kopyası</h2>${sh.connected ? html`<p class="hint">Üyeler, koşular, süreler ve etkinlik kayıtları her saat başı tablona yazılır.<br>${sh.waiting ? "Güncelleme sırada, en geç 5 dakika içinde yapılır." : `Son güncelleme: ${sh.done_at ? when(sh.done_at) : "henüz yok"}`}</p><button class="btn" ${sh.waiting ? html`disabled` : ""} ${act("sheetNow")}>Tabloyu güncelle</button><p><button class="link" ${act("sheetKey")}>Tabloyu yeniden bağla</button></p>` : html`<p class="hint">Üye ve koşu kayıtlarını Google tablona kopyalar. Bağlamak için anahtar oluşturup tablodaki RunZone5 &gt; Uygulamaya bağla penceresine yapıştır.</p><button class="btn ghost" ${act("sheetKey")}>Bağlantı anahtarı oluştur</button>`}`}</section>`;
  },
  async "yonetim-uyeler"() {
    const [m, open] = await Promise.all([api.members(), api.pushMembers()]), quiet = (x) => x.status === "active" && !open.includes(x.id), off = m.filter(quiet).length; memberActions(m);
    if (S.member) {
      const x = m.find((y) => y.id === S.member);
      if (x) { const d = await api.board(x.id, boardFrom()); if (can("hedefler")) boardActions(d, x.id); roleActions(m);
        return html`<section class="in">${adminNav("yonetim-uyeler")}<button class="link" ${act("back")}>‹ Tüm üyeler</button><h1>${x.full_name}</h1><p class="meta">${x.email}${x.phone && html` · <a href="tel:${x.phone}">${fmtPhone(x.phone)}</a>`} · ${vasif(x)} · ${STATUS[x.status]}${x.group_name ? ` · ${x.group_name} grubu` : ""}${quiet(x) && " · Bildirim kapalı"}</p><div class="btns">${manage(x) && html`<button class="btn" ${act("member", x.id)}>Üyeyi düzenle</button>`}${isAdmin() && x.role !== "admin" && x.status === "active" && html`<button class="btn ghost" ${act("role", x.id)}>Vasıf ve izin</button>`}${x.role === "member" && manage(x) && html`<button class="btn ghost" ${act("resetPw", x.id)}>Şifre sıfırla</button>`}</div></section>${boardView(d, false)}`; }
      S.member = null;
    }
    return html`<section class="in">${adminNav("yonetim-uyeler")}<h1>Üyeler</h1><label class="search">Üye ara<input id="q" type="search" value="${S.q}" placeholder="İsim, e-posta, telefon veya grup"></label>${off > 0 && html`<p class="hint">${off} üyenin bildirimi kapalı. Yalnızca onları görmek için "kapalı" yaz.</p>`}<ul class="rows" id="mlist">${m.map((x) => html`<li data-s="${[x.full_name, x.email, x.group_name, fmtPhone(x.phone), quiet(x) && "bildirim kapalı"].filter(Boolean).join(" ").toLocaleLowerCase("tr")}"><button ${act("openMember", x.id)}><strong>${x.full_name}</strong><span>${[vasif(x) !== "Üye" && vasif(x), x.group_name && x.group_name + " grubu", x.email].filter(Boolean).join(" · ")}</span>${x.status !== "active" && html`<em class="tag">${STATUS[x.status]}</em>`}${quiet(x) && html`<em class="tag">Bildirim kapalı</em>`}</button></li>`)}</ul><button class="btn ghost" ${act("exportMembers")}>Listeyi Excel'e aktar</button></section>`;
  },
  async "yonetim-program"() {
    if (S.prog === "yaris") {
      const list = await api.races();
      actions.race = (id) => {
        const r = list.find((x) => x.id == id) || {};
        openSheet(r.id ? "Yarışı düzenle" : "Yarış ekle", html`${field("Yarış adı", "name", r.name, html`maxlength="120" autofocus`)}${field("Tarih", "day", r.day, T("date"))}${field("Yer (isteğe bağlı)", "place", r.place, html`maxlength="200"`)}
          ${field("İndirim kodu", "code", r.code, html`maxlength="60" autocapitalize="off" autocomplete="off"`)}${select("Kod yoksa ne yazsın?", "code_note", [...new Set([...KOD_YOK, r.code_note].filter(Boolean))].map((x) => [x, x]).concat([["", "Hiçbir şey yazmasın"]]), r.id ? r.code_note : KOD_YOK[0])}
          ${field("Yarış kayıt linki", "url", r.url, html`inputmode="url" autocapitalize="off" maxlength="300" placeholder="https://..."`)}${field("Link yoksa ne yazsın?", "url_note", r.id ? r.url_note : "Kayıt açılınca eklenecek", html`maxlength="200"`)}
          ${field("Servis", "shuttle", r.id ? r.shuttle : "Planlanacak", html`maxlength="200"`)}<div class="chips">${["Planlanacak", "Planlanmayacak"].map((x) => html`<button type="button" ${act("shuttle", x)}>${x}</button>`)}</div>
          ${area("Diğer bilgiler", "extras", r.extras, 3000)}<div class="chips">${["Konaklama", "Gezi", "Yemek", "Meyhane", "Cheer Zone", "Parkur"].map((x) => html`<button type="button" ${act("extra", x)}>+ ${x}</button>`)}</div><p class="hint">Her satıra bir bilgi yaz. Örnek: Konaklama: Otel planlanacak</p>
          ${field("WhatsApp grup bağlantısı", "wa", r.wa_url, html`inputmode="url" autocapitalize="off" maxlength="300" placeholder="https://chat.whatsapp.com/..."`, "Grupta: Grup bilgisi > Bağlantıyla davet et > Bağlantıyı kopyala. Yalnızca üyeler görür.")}${area("Hazırlık programı (isteğe bağlı)", "program", r.program, 8000)}`, {
          extra: r.id && html`<button type="button" class="btn ghost" ${act("delRace", r.id)}>Sil</button>`,
          submit: async (v) => { await api.saveRace({ id: r.id, name: need(v.name.trim(), "Yarış adını yaz"), day: need(v.day, "Tarihi seç"), place: v.place.trim(), program: v.program.replace(/\r/g, "").trim(), wa_url: waUrl(v.wa), url: readUrl(v.url), code: v.code.trim() || null, code_note: v.code_note, url_note: v.url_note.trim(), shuttle: v.shuttle.trim(), extras: lines(v.extras).join("\n") }); await done("Yarış kaydedildi"); },
        });
      };
      actions.shuttle = (x) => { $("[name=shuttle]", sheet).value = x; };
      actions.extra = (x) => { const a = $("[name=extras]", sheet); a.value = [...lines(a.value), `${x}: `].join("\n"); a.focus(); };
      actions.delRace = (id) => ask("Yarışı sil", "Yarış ve programı üyelerin ekranından kalkar.", "Sil", async () => { await api.delRace(+id); await done("Yarış silindi"); });
      return html`<section class="in">${adminNav("yonetim-program")}<h1>Program</h1>${progTabs()}<button class="btn" ${act("race")}>Yarış ekle</button>${raceList(list, true)}</section>`;
    }
    const today = isoDay(), [list, m] = await Promise.all([api.sessions(addDays(today, -60), addDays(today, 130)), api.groups()]);
    const edit = (s) => openSheet(s.id ? "Programı düzenle" : "Program gir", html`${field("Program adı", "title", s.title, html`maxlength="120" placeholder="Hedra Pack Perşembe İntervali" autofocus`)}<div class="two">${field("Gün", "day", s.day, T("date"))}${field("Saat", "start_time", s.start_time?.slice(0, 5), T("time"))}</div>${field("Buluşma yeri", "place", s.place, html`maxlength="200"`)}${select("Kimler görsün", "group_name", [["", "Herkes"], ...[...new Set([...m, s.group_name].filter(Boolean))].map((g) => [g, g + " grubu"])], s.group_name || "")}${area("Açıklama", "detail", s.detail)}${select("Gruplar", "plan", [["", "Grup yok"], ["tempo", "Tempo grupları"], ["kulvar", "Kulvarlar (interval)"]], s.plan?.type || "")}
      <div class="ptempo">${area("Tempo grupları", "tempo", (s.plan?.type === "tempo" ? s.plan.items : TEMPO).join("\n"), 1000)}<small>Her satıra bir grup yaz.</small></div>
      <div class="pkulvar">${LANES.map((i) => area(`${i + 1}. Kulvar`, "lane" + i, s.plan?.type === "kulvar" ? s.plan.items[i] : "", 2000))}</div>`, {
      extra: s.id && html`<button type="button" class="btn ghost" ${act("delSession", s.id)}>Sil</button>`,
      submit: async (v) => { await api.saveSession({ id: s.id, title: need(v.title.trim(), "Program adını yaz"), day: need(v.day, "Günü seç"), start_time: v.start_time || null, place: v.place.trim(), detail: v.detail.trim(), group_name: v.group_name || null, plan: v.plan === "tempo" ? { type: "tempo", items: need(lines(v.tempo).length && lines(v.tempo), "En az bir grup yaz") } : v.plan ? { type: "kulvar", items: LANES.map((i) => v["lane" + i].replace(/\r/g, "").trim()) } : null }); await done("Program kaydedildi"); },
    });
    actions.session = (id) => edit(list.find((s) => s.id == id));
    actions.newSession = (day) => {
      const last = day && list.filter((s) => dow(s.day) === dow(day)).pop();
      edit({ day, title: day && FIXED[dow(day)], start_time: last?.start_time, place: last?.place, plan: day && (dow(day) === 2 ? list.filter((s) => dow(s.day) === 2 && s.plan?.type === "tempo").pop()?.plan || { type: "tempo", items: TEMPO } : dow(day) === 4 ? { type: "kulvar", items: [] } : null) });
    };
    // Haftalık / aylık toplu giriş: her gün türü bir kez yazılır, işaretli tarihlere eklenir.
    actions.bulk = (kind) => {
      const order = [2, 4, 0], base = kind === "month" ? monthStart(today) : monday(today), starts = [...Array(kind === "month" ? 4 : 8).keys()].map((n) => kind === "month" ? monthStart(base, n) : addDays(base, 7 * n));
      const has = new Set(list.map((s) => s.day)), dates = (from, w) => { const [a, b] = span(kind, from), out = []; for (let d = a; d <= b; d = addDays(d, 1)) if (d >= today && dow(d) === w) out.push(d); return out; };
      const boxes = (from, w) => { const l = dates(from, w); return l.length ? l.map((d) => html`<label class="day"><input type="checkbox" name="d" value="${d}" ${has.has(d) ? html`disabled` : html`checked`}><span>${dayText(d)}${has.has(d) && html`<small>Girilmiş</small>`}</span></label>`) : html`<p class="hint">Bu tarihlerde gün kalmadı.</p>`; };
      const free = (from) => order.some((w) => dates(from, w).some((d) => !has.has(d))), sel = starts.find(free) || starts[0], last = (w) => list.filter((s) => dow(s.day) === w).pop();
      openSheet(kind === "month" ? "Aylık program gir" : "Haftalık program gir", html`${select(kind === "month" ? "Hangi ay" : "Hangi hafta", "from", starts.map((f) => [f, spanText(kind, f)]), sel)}${order.map((w) => { const l = last(w); return html`<fieldset class="bulk"><legend>${{ 2: "Salı", 4: "Perşembe", 0: "Pazar" }[w]}</legend><div class="days" data-dow="${w}">${boxes(sel, w)}</div>${field("Program adı", "t" + w, l?.title || FIXED[w], html`maxlength="120"`)}<div class="two">${field("Saat", "h" + w, l?.start_time?.slice(0, 5) || { 2: "19:45", 4: "20:45", 0: "08:30" }[w], T("time"))}${field("Yer", "p" + w, l?.place, html`maxlength="200"`)}</div></fieldset>`; })}<p class="hint">Salıya tempo grupları, perşembeye boş kulvarlar eklenir. Kulvar programlarını sonra her günün "Düzenle" düğmesinden yazarsın.</p>`, {
        submit: async (v, f) => {
          const picked = [...f.querySelectorAll("[name=d]:checked:not(:disabled)")].map((x) => x.value); if (!picked.length) throw new Error("En az bir gün işaretle");
          const tempo = list.filter((s) => dow(s.day) === 2 && s.plan?.type === "tempo").pop()?.plan || { type: "tempo", items: TEMPO };
          await api.addSessions(picked.map((day) => { const w = dow(day); return { day, title: need(v["t" + w].trim(), "Program adını yaz"), start_time: v["h" + w] || null, place: v["p" + w].trim(), plan: w === 2 ? tempo : w === 4 ? { type: "kulvar", items: ["", "", "", ""] } : null }; }));
          await done(`${picked.length} program eklendi`);
        },
      });
      $("[name=from]", sheet).onchange = (e) => sheet.querySelectorAll("[data-dow]").forEach((x) => { const h = boxes(e.target.value, +x.dataset.dow); x.innerHTML = Array.isArray(h) ? h.join("") : h; });
    };
    // Haftayı kopyala: her günün en son programı seçilen haftaya gelir, kaydetmeden önce düzeltilir.
    actions.copyWeek = () => {
      const starts = [...Array(8).keys()].map((n) => addDays(monday(today), 7 * n)), has = new Set(list.map((s) => s.day));
      const rows = (from) => [1, 2, 3, 4, 5, 6, 0].flatMap((w) => {
        const day = addDays(from, (w + 6) % 7); if (day < today) return [];
        const old = list.filter((s) => dow(s.day) === w && s.day < day && (w in FIXED || s.day >= addDays(day, -7))), src = old.pop()?.day;
        return src ? list.filter((s) => s.day === src).map((s) => ({ ...s, src, day, full: has.has(day) })) : [];
      });
      const free = (f) => rows(f).some((r) => !r.full), sel = starts.find((f) => free(f) && !list.some((s) => s.day >= today && s.day >= f && s.day <= addDays(f, 6))) || starts.find(free);
      if (!sel) return toast("Kopyalanacak program yok. Önce bir hafta gir.");
      let cur;
      const draw = (from) => { cur = rows(from); $("#kopya", sheet).innerHTML = html`${cur.length ? cur.map((s, i) => { const lane = s.plan?.type === "kulvar" || (!s.plan && dow(s.day) === 4);
        return html`<fieldset class="bulk"><legend>${dayText(s.day, { day: "numeric", month: "long", weekday: "long" })}</legend>${s.full ? html`<p class="hint">Girilmiş, değişmez.</p>` : html`<label class="day"><input type="checkbox" name="k${i}" checked><span>Ekle<small>${dayText(s.src)} programından${s.group_name ? `, ${s.group_name} grubu` : ""}</small></span></label><div class="kopya">${field("Program adı", "t" + i, s.title, html`maxlength="120"`)}<div class="two">${field("Saat", "h" + i, s.start_time?.slice(0, 5), T("time"))}${field("Yer", "p" + i, s.place, html`maxlength="200"`)}</div>${lane ? html`<details><summary>Kulvarları düzenle</summary>${LANES.map((n) => area(`${n + 1}. Kulvar`, `l${i}_${n}`, s.plan?.items[n] || "", 2000))}</details>` : s.plan ? area("Gruplar (her satıra bir grup)", "g" + i, s.plan.items.join("\n"), 1000) : ""}</div>`}</fieldset>`; }) : html`<p class="hint">Bu haftaya kopyalanacak gün yok.</p>`}`.toString(); };
      openSheet("Haftayı kopyala", html`${select("Hangi haftaya", "from", starts.map((f) => [f, spanText("week", f)]), sel)}<p class="hint">Her günün en son programı aşağıya geldi. Değişeni düzelt, istemediğin günün işaretini kaldır.</p><div id="kopya"></div>`, {
        submit: async (v) => {
          const out = cur.flatMap((s, i) => s.full || !v["k" + i] ? [] : [{ day: s.day, title: need(v["t" + i].trim(), "Program adını yaz"), start_time: v["h" + i] || null, place: v["p" + i].trim(), detail: s.detail || "", group_name: s.group_name || null,
            plan: `l${i}_0` in v ? { type: "kulvar", items: LANES.map((n) => v[`l${i}_${n}`].replace(/\r/g, "").trim()) } : "g" + i in v ? { type: "tempo", items: need(lines(v["g" + i]).length && lines(v["g" + i]), "En az bir grup yaz") } : null }]);
          if (!out.length) throw new Error("En az bir gün işaretle");
          await api.addSessions(out); await done(`${out.length} program eklendi`);
        },
      });
      draw(sel);
      $("[name=from]", sheet).onchange = (e) => draw(e.target.value);
      $("#kopya", sheet).addEventListener("change", (e) => { if (/^k\d+$/.test(e.target.name)) $(".kopya", e.target.closest("fieldset")).hidden = !e.target.checked; });
    };
    actions.delSession = (id) => ask("Programı sil", "Program üyelerin ekranından kalkar.", "Sil", async () => { await api.delSession(+id); await done("Program silindi"); });
    const next = list.filter((s) => s.day >= today), days = new Set(next.map((s) => s.day));
    const open = [...Array(28).keys()].map((i) => addDays(today, i)).filter((d) => dow(d) in FIXED && !days.has(d)).map((day) => ({ day, open: true }));
    const all = [...next, ...open].sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : 0);
    return html`<section class="in">${adminNav("yonetim-program")}<h1>Program</h1>${progTabs()}<div class="btns"><button class="btn" ${act("copyWeek")}>Haftayı kopyala</button><button class="btn ghost" ${act("bulk", "week")}>Haftalık gir</button><button class="btn ghost" ${act("bulk", "month")}>Aylık gir</button><button class="btn ghost" ${act("newSession")}>Tek gün ekle</button></div><p class="hint">Boş günleri üyeler görmez.</p>
      <ul class="prog">${all.map((s) => s.open ? html`<li class="blank"><div>${dateHead(s.day)}<p class="meta">Henüz girilmedi</p></div><button class="btn ghost" ${act("newSession", s.day)}>Programı gir</button></li>` : sessionItem(s, true))}</ul>${pastSessions(list.filter((s) => s.day < today), true)}</section>`;
  },
  async "yonetim-duyurular"() {
    const list = await api.announcements(), future = (a) => new Date(a.publish_at) > new Date();
    actions.ann = (id) => {
      const a = list.find((x) => x.id == id), plan = a && future(a), live = a && !plan;
      openSheet(a ? "Duyuruyu düzenle" : "Yeni duyuru", html`${field("Başlık", "title", a?.title, html`maxlength="120" autofocus`)}${area("Metin", "body", a?.body, 4000)}${live ? html`<p class="hint">Yayında. Düzenleyince yeniden bildirim gitmez.</p>` : field("Yayın zamanı", "at", plan ? toInput(a.publish_at) : "", T("datetime-local"), "Boş bırakırsan hemen yayınlanır ve bildirim gider.")}`, {
        label: live ? "Kaydet" : "Yayınla", extra: a && html`<button type="button" class="btn ghost" ${act("delAnn", a.id)}>Sil</button>`,
        submit: async (v) => {
          const o = { id: a?.id, title: need(v.title.trim(), "Başlık yaz"), body: v.body.trim() };
          if (live) { await api.saveAnnouncement(o); return done("Duyuru güncellendi"); }
          const later = v.at && new Date(fromInput(v.at)) > new Date();
          if (later) Object.assign(o, { publish_at: fromInput(v.at), notified_at: null });
          else if (a) o.publish_at = new Date(Date.now() - 6e4).toISOString(); // yenide saat sunucudan gelir
          await api.saveAnnouncement(o);
          if (later) return done("Duyuru planlandı");
          const r = await api.notify();
          await done(r ? `Yayınlandı, ${r.sent} cihaza bildirim gitti` : "Yayınlandı ama bildirim şu an gönderilemedi");
        },
      });
    };
    actions.delAnn = (id) => ask("Duyuruyu sil", "Duyuru herkesin ekranından kalkar. Geri alınamaz.", "Sil", async () => { await api.delAnnouncement(+id); await done("Duyuru silindi"); });
    return html`<section class="in">${adminNav("yonetim-duyurular")}<h1>Duyurular</h1><button class="btn" ${act("ann")}>Yeni duyuru</button>${list.length ? html`<ul class="rows">${list.map((a) => html`<li><button ${act("ann", a.id)}><strong>${a.title}</strong><span>${when(a.publish_at)}</span><em class="tag">${future(a) ? "Planlı" : a.notified_at ? "Bildirildi" : "Bildirim bekliyor"}</em></button></li>`)}</ul>` : empty("İlk duyurunu yayınla.")}</section>`;
  },
  async "yonetim-etkinlikler"() {
    const [evs, sheetUrl] = await Promise.all([api.events(), api.eventSheet()]), list = evs.reverse();
    actions.event = (id) => {
      const e = list.find((x) => x.id == id) || {};
      openSheet(e.id ? "Etkinliği düzenle" : "Yeni etkinlik", html`${field("Etkinlik adı", "title", e.title, html`maxlength="120" autofocus`)}${field("Tarih ve saat", "at", toInput(e.starts_at), T("datetime-local"), "Saat belli değilse 00:00 seç, üyeler yalnızca günü görür.")}${field("Yer", "place", e.place, html`maxlength="200"`)}${field("Kontenjan", "capacity", e.capacity, html`inputmode="numeric"`, "Boş bırakırsan sınırsız olur.")}${area("Açıklama", "detail", e.detail, 4000)}${field("WhatsApp grup bağlantısı (isteğe bağlı)", "wa", e.wa_url, html`inputmode="url" autocapitalize="off" maxlength="300" placeholder="https://chat.whatsapp.com/..."`, "Yalnızca üyeler görür.")}${select("Katılım şekli", "signup", [["simple", "Tek dokunuşla katılım (yalnızca üyeler)"], ["form", "Kayıt formu (bağlantıyı alan herkes)"], ["link", "Başka sayfada kayıt (düğme o sayfayı açar)"], ["soon", "Kayıt yakında (düğme kapalı durur)"]], e.signup || "simple")}<div class="onlyform onlylink fields">${field("Ücret (TL)", "price", e.price ? String(+e.price).replace(".", ",") : "", html`inputmode="decimal"`, "Ücretsizse boş bırak.")}</div><div class="onlylink fields">${field("Kayıt sayfasının adresi", "url", e.signup_url, html`inputmode="url" autocapitalize="off" maxlength="300" placeholder="https://..."`)}</div><div class="onlyform fields">${field("IBAN", "iban", e.iban ? fmtIban(e.iban) : "", html`autocomplete="off" placeholder="TR.."`)}${field("Hesap sahibinin adı", "iban_name", e.iban_name, html`autocomplete="off" maxlength="100"`)}${field("Ödeme notu (isteğe bağlı)", "pay_note", e.pay_note, html`maxlength="500" placeholder="Son ödeme günü 5 Ocak"`)}<label class="check"><input type="checkbox" name="open" ${e.signup_open === false ? "" : html`checked`}><span>Kayıt açık<small>Kapatınca yeni kayıt alınmaz, mevcut kayıtlar kalır.</small></span></label></div>`, {
        extra: e.id && html`<button type="button" class="btn ghost" ${act("delEvent", e.id)}>Sil</button>`,
        submit: async (v) => {
          const c = v.capacity.trim(); if (c && !/^[1-9]\d{0,4}$/.test(c)) throw new Error("Kontenjanı tam sayı yaz");
          const form = v.signup === "form", link = v.signup === "link", price = (form || link) && v.price.trim() ? need(parseKm(v.price.replace(/\.(?=\d{3}\b)/g, "")), "Ücreti sayı olarak yaz") : null;
          const iban = form && v.iban.trim() ? need(parseIban(v.iban), "IBAN hatalı, kontrol et") : null;
          const signup_url = link ? need(readUrl(v.url), "Kayıt sayfasının adresini yaz") : null;
          if (form && price && (!iban || !v.iban_name.trim())) throw new Error("Ücretli etkinlik için IBAN ve hesap sahibinin adını yaz");
          await api.saveEvent({ signup: v.signup, signup_url, wa_url: waUrl(v.wa), signup_open: form ? !!v.open : true, price, ...(link ? {} : { iban, iban_name: form ? v.iban_name.trim() || null : null, pay_note: form ? v.pay_note.trim() : "" }), id: e.id, title: need(v.title.trim(), "Etkinlik adını yaz"), starts_at: need(fromInput(v.at), "Tarih ve saat seç"), place: v.place.trim(), detail: v.detail.trim(), capacity: c ? +c : null }); await done("Etkinlik kaydedildi");
        },
      });
    };
    actions.delEvent = (id) => ask("Etkinliği sil", "Katılımcı listesi de silinir. Geri alınamaz.", "Sil", async () => { await api.delEvent(+id); await done("Etkinlik silindi"); });
    const shareUrl = (e) => new URL(`kayit.html?e=${e.public_code}`, location.href.split(/[?#]/)[0]).href, regBtn = (e) => html`<button class="btn ${e.declared_count ? "" : "ghost"}" ${act("regs", e.id)}>${e.signup === "link" ? "Uygulamadaki eski kayıtlar" : "Kayıtlar"} (${e.joined_count}${e.capacity && e.signup === "form" ? ` / ${e.capacity}` : ""})${e.declared_count ? ` · ${e.declared_count} ödeme kontrol` : ""}</button>`;
    actions.shareEvent = async (id) => { if (api.demo) return toast("Demoda kayıt bağlantısı yok"); const e = list.find((x) => x.id == id); await common.copy(e.signup === "link" ? e.signup_url : shareUrl(e)); };
    actions.regs = async (id) => {
      const e = list.find((x) => x.id == id), all = await api.registrations(e.id), rs = all.filter((x) => x.status !== "cancelled"), order = { declared: 0, waiting: 1, approved: 2 };
      const ref = (x) => "RZ" + String(x.id).padStart(4, "0"), again = async () => { await render(); await actions.regs(id); };
      const wa = (x) => `https://wa.me/${x.phone.slice(1)}?text=${encodeURIComponent(x.status === "approved" ? `Merhaba ${x.full_name}, ${e.title} kaydın kesinleşti. Görüşmek üzere!` : `Merhaba ${x.full_name}, ${e.title} kaydın için yazıyorum.`)}`;
      actions.okReg = async (i) => { await api.setRegistration(+i, "approved"); toast("Ödeme onaylandı"); await again(); };
      actions.backReg = async (i) => { await api.setRegistration(+i, "waiting"); toast("Ödeme bekleniyor olarak işaretlendi"); await again(); };
      actions.noReg = (i) => ask("Kaydı iptal et", `${rs.find((x) => x.id == i).full_name} listeden çıkar, yeri boşalır.`, "İptal et", async () => { await api.setRegistration(+i, "cancelled"); await again(); });
      actions.exportRegs = () => download(`${e.title} kayıtlar.csv`, [["Kod", "Ad Soyad", "Diğer kişiler", "Kişi sayısı", "Telefon", "E-posta", "Toplam ücret", "Durum", "Kayıt zamanı"], ...all.map((x) => [ref(x), x.full_name, x.guests.join(", "), String(1 + x.guests.length), x.phone.slice(1), x.email, x.amount ? String(+x.amount).replace(".", ",") : "", STAFF[x.status], toInput(x.created_at).replace("T", " ")])]);
      openSheet(`${e.title}: ${rs.reduce((t, x) => t + 1 + x.guests.length, 0)} kişi, ${rs.length} kayıt`, rs.length ? html`<ul class="rows plain regs">${rs.sort((a, b) => order[a.status] - order[b.status] || a.id - b.id).map((x) => html`<li><strong>${x.full_name}</strong> <em class="tag ${x.status}">${STAFF[x.status]}</em><span>${ref(x)} · ${x.phone} · ${x.email}${x.user_id ? "" : " · Misafir"}${x.amount && html` · <b>${money(+x.amount)}</b>`}</span>${party(x)}<div class="btns">${x.status !== "approved" ? html`<button type="button" class="btn" ${act("okReg", x.id)}>Ödemeyi onayla</button>` : ""}<a class="btn ghost" href="${wa(x)}" target="_blank" rel="noopener">WhatsApp</a>${x.status === "declared" ? html`<button type="button" class="link" ${act("backReg", x.id)}>Ödeme gelmemiş</button>` : ""}<button type="button" class="link" ${act("noReg", x.id)}>İptal et</button></div></li>`)}</ul>` : empty("Henüz kayıt yok. Bağlantıyı paylaş."), { extra: all.length ? html`<button type="button" class="btn ghost" ${act("exportRegs")}>Excel'e aktar</button>` : "" });
    };
    actions.people = async (id) => {
      const e = list.find((x) => x.id == id), p = await api.participants(e.id);
      actions.kick = async (u) => { await api.leaveEvent(e.id, u); await render(); await actions.people(id); };
      actions.exportPeople = () => download(`${e.title} katılımcılar.csv`, [["Ad Soyad", "E-posta", "Grup", "Kayıt zamanı"], ...p.map((x) => [x.full_name, x.email, x.group_name, toInput(x.joined_at).replace("T", " ")])]);
      openSheet(`${e.title}: ${p.length} kişi`, p.length ? html`<ul class="rows plain">${p.map((x) => html`<li class="pend"><div><strong>${x.full_name}</strong><span>${x.email}</span></div><button type="button" class="link" ${act("kick", x.user_id)}>Çıkar</button></li>`)}</ul>` : empty("Henüz katılan yok."), { extra: p.length ? html`<button type="button" class="btn" ${act("exportPeople")}>Excel'e aktar</button>` : "" });
    };
    return html`<section class="in">${adminNav("yonetim-etkinlikler")}<h1>Etkinlikler</h1><div class="btns"><button class="btn" ${act("event")}>Yeni etkinlik</button>${sheetUrl && html`<a class="btn ghost" href="${sheetUrl}" target="_blank" rel="noopener">Google tablosunu aç</a>`}</div>${list.length ? list.map((e) => html`<article class="event"><h2>${e.title}</h2><p class="meta">${whenE(e.starts_at)}${e.place && ` · ${e.place}`}</p><div class="foot">${e.signup === "soon" ? html`<span class="tag">Kayıt yakında</span>` : e.signup !== "simple" ? html`${(e.signup === "form" || e.joined_count > 0) && regBtn(e)}<button class="btn ghost" ${act("shareEvent", e.id)}>Kayıt bağlantısını kopyala</button>` : html`<button class="btn ghost" ${act("people", e.id)}>Katılımcılar (${e.joined_count}${e.capacity ? ` / ${e.capacity}` : ""})</button>`}<button class="btn ghost" ${act("event", e.id)}>Düzenle</button></div></article>`) : empty("İlk etkinliğini oluştur.")}</section>`;
  },
  // github.com/runnzone5/runzone5-hatirlatma: Strava kulüp gönderisinin metni. Tarih, yer ve gruplar Program'dan gelir.
  async "yonetim-hatirlatma"() {
    const today = isoDay(), list = (await api.sessions(today, addDays(today, 21))).filter((s) => !s.group_name), now = Date.now();
    const at = (day, t) => +new Date(`${day}T${t}:00+03:00`);
    const run = (w) => {
      const r = STRAVA[w], s = list.find((x) => dow(x.day) === w && x.start_time && at(x.day, x.start_time.slice(0, 5)) > now);
      let day = s?.day; if (!day) for (day = today > r.from ? today : r.from; dow(day) !== w || at(day, r.time) <= now;) day = addDays(day, 1);
      const items = (s?.plan?.items || []).filter(Boolean);
      return { ...r, w, s, day, time: s?.start_time.slice(0, 5) || r.time, name: s?.title || r.name, place: s?.place || r.place,
        extra: s && items.length ? s.plan.type === "kulvar" ? s.plan.items.map((t, i) => t && `* ${i + 1}. Kulvar: ${t.replace(/\n+/g, ", ")}`).filter(Boolean) : items.map((t) => `* ${t}`) : r.extra };
    };
    const all = [2, 4, 0].map(run), cur = all.find((r) => r.w === S.strava) || all.reduce((a, b) => b.day < a.day ? b : a), key = "rz5-strava-ek-" + cur.w, on = store.get(key) === "1";
    const date = dayText(cur.day), link = STRAVA_URL + "group_events/" + cur.id;
    const title = `${cur.day === today ? cur.time < "12:00" ? "Bu sabah" : "Bu akşam" : cur.day === addDays(today, 1) ? "Yarın" : date} ${cur.what} var, katılıyor musun?`;
    const text = `${cur.name}\n${date} ${cur.gun}, ${cur.time}\n${cur.place}${on ? "\n\n" + cur.extra.join("\n") : ""}\n\nKatılıyorsan etkinlikte "Gidiyorum"a bas:\n${link}`;
    actions.stravaDay = async (w) => { S.strava = +w; await render(); };
    actions.stravaExtra = async () => { store.set(key, on ? "" : "1"); await render(); };
    actions.stravaTitle = () => common.copy(title); actions.stravaText = () => common.copy(text);
    return html`<section class="in">${adminNav("yonetim-hatirlatma")}<h1>Strava hatırlatması</h1><div class="chips per">${all.map((r) => html`<button ${act("stravaDay", r.w)} aria-pressed="${String(r.w === cur.w)}">${r.gun}</button>`)}</div>
      ${!cur.s && html`<p class="hint">Bu koşu Program'a girilmemiş, bilgiler her haftaki sabit düzene göre yazıldı. Tarihi ve yeri kontrol et.</p>`}
      <article class="gonderi"><h2>${title}</h2><p class="body">${text}</p></article>
      <button class="btn ghost" ${act("stravaExtra")} aria-pressed="${String(on)}">${on ? "✓ Koşu grupları metinde" : "Koşu gruplarını metne ekle"}</button>
      <div class="btns"><button class="btn" ${act("stravaTitle")}>Başlığı kopyala</button><button class="btn" ${act("stravaText")}>Metni kopyala</button><a class="btn ghost" href="${STRAVA_URL}posts/new" target="_blank" rel="noopener">Strava'da gönderi aç</a></div>
      <p class="hint">Paylaşmadan önce gönderenin RunZone5 olduğuna bak. ${cur.auto} Önce <a href="${STRAVA_URL}discussion" target="_blank" rel="noopener">kulüp gönderilerini</a> kontrol et.</p>
      <p><a href="${link}" target="_blank" rel="noopener">Etkinliği ve katılanları gör</a></p></section>`;
  },
  async "yonetim-yoklama"() {
    const today = isoDay(), all = await api.sessions(addDays(today, -14), addDays(today, 14)), old = all.filter((s) => s.day <= today), next = all.find((s) => s.day > today);
    const list = [next, ...old.reverse()].filter(Boolean), cur = list.find((s) => s.id === S.yok) || old[0] || next, nav = adminNav("yonetim-yoklama");
    if (!cur) return html`<section class="in">${nav}<h1>Yoklama</h1>${empty("Son iki haftada program yok. Önce Program'a antrenman gir.")}</section>`;
    const [m, abs] = await Promise.all([api.roll(cur.id), api.absentees()]), ileri = cur.day > today, came = m.filter((x) => x.came).length, going = m.filter((x) => x.going).length;
    const rows = (ileri ? m.filter((x) => x.going) : [...m].sort((a, b) => b.going - a.going || a.full_name.localeCompare(b.full_name, "tr")));
    const wa = (x) => `https://wa.me/${x.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Merhaba ${x.name.split(" ")[0]}, bir süredir antrenmanlarda göremedik, nasılsın? Bekliyoruz.`)}`;
    actions.yok = async (id) => { S.yok = +id; await render(); };
    actions.came = async (id) => { await api.setCame(cur.id, id, !m.find((x) => x.user_id === id).came); await render(); };
    return html`<section class="in">${nav}<h1>Yoklama</h1><div class="chips per">${list.map((s) => html`<button ${act("yok", s.id)} aria-pressed="${String(s === cur)}">${s.day === today ? "Bugün" : dayText(s.day, { day: "numeric", month: "short", weekday: "short" })}</button>`)}</div>
      <h2>${cur.title}</h2><p class="meta">${[dayText(cur.day, { day: "numeric", month: "long", weekday: "long" }), cur.start_time?.slice(0, 5), cur.place].filter(Boolean).join(" · ")}</p>
      <p id="ozet"><b>${ileri ? `${going} kişi geleceğini söyledi` : `${came} kişi geldi`}</b>${!ileri && ` · ${going} kişi "Geliyorum" demişti`}</p>${!ileri && html`<p class="hint">Listede vasfı Pacer ve Sosyal Medya olanlar var. Gelenin adına dokun, yanlış olursa tekrar dokun.</p>`}
      ${rows.length ? html`<ul class="rows ${ileri ? "plain" : ""}" id="yoklama">${rows.map((x) => { const t = html`<strong>${x.full_name}</strong><span>${[x.title, !ileri && x.going && "Geliyorum dedi"].filter(Boolean).join(" · ")}</span>`; return html`<li>${ileri ? t : html`<button ${act("came", x.user_id)} aria-pressed="${String(x.came)}">${t}<em class="tag ${x.came ? "approved" : ""}">${x.came ? "Geldi ✓" : "Gelmedi"}</em></button>`}</li>`; })}</ul>` : empty(ileri ? "Bu listeden henüz geleceğini işaretleyen yok." : "Pacer veya Sosyal Medya vasfı olan üye yok. Yetkiler bölümünden verilir.")}
      <h2>Uzun süredir gelmeyenler</h2>${abs.taken < 3 ? html`<p class="hint">Üç antrenmanda yoklama alınınca, 3 haftadır gelmeyenler burada görünür. Son üç haftada ${abs.taken} yoklama var.</p>` : abs.list.length ? html`<ul class="rows" id="gelmeyen">${abs.list.map((x) => html`<li class="pend"><div><strong>${x.name}</strong><span>${x.last ? `Son geldiği gün ${dayText(x.last)}` : "Yoklamalarda hiç görünmedi"}</span></div>${x.phone && html`<a class="btn ghost" href="${wa(x)}" target="_blank" rel="noopener">WhatsApp</a>`}</li>`)}</ul>` : empty("Listedeki herkes son 3 haftada en az bir kez gelmiş.")}</section>`;
  },
  async "yonetim-dogum"() {
    const today = isoDay(), at = (y, b) => { const d = y + b.slice(4); return d.endsWith("02-29") && new Date(d + "T00:00:00Z").getUTCDate() !== 29 ? y + "-02-28" : d; };
    const [todos, births] = await Promise.all([api.todos(), api.birthdays()]), open = todos.filter((t) => !t.done_at).sort((a, b) => (a.due || "9") < (b.due || "9") ? -1 : (a.due || "9") > (b.due || "9") ? 1 : a.id - b.id), past = todos.filter((t) => t.done_at).sort((a, b) => a.done_at < b.done_at ? 1 : -1).slice(0, 30);
    actions.todo = (id) => {
      const t = todos.find((x) => x.id == id);
      openSheet(t ? "İşi düzenle" : "İş ekle", html`${field("Yapılacak iş", "title", t?.title, html`maxlength="200" autocomplete="off"`)}${field("Kim yapacak (isteğe bağlı)", "who", t?.who, html`maxlength="60" autocomplete="off"`)}${field("Son gün (isteğe bağlı)", "due", t?.due, T("date"))}`, {
        extra: t && html`<button type="button" class="btn ghost" ${act("delTodo", t.id)}>Sil</button>`,
        submit: async (v) => { const title = v.title.trim(); if (title.length < 2) throw new Error("Yapılacak işi yaz"); await api.saveTodo({ id: t?.id, title, who: v.who.trim(), due: v.due || null }); await done("İş kaydedildi"); },
      });
    };
    actions.todoDone = async (id) => { await api.saveTodo({ id: +id, done_at: new Date().toISOString() }); toast("Tamamlandı"); await render(); };
    actions.todoBack = async (id) => { await api.saveTodo({ id: +id, done_at: null }); toast("Yapılacaklara geri alındı"); await render(); };
    actions.delTodo = (id) => ask("İşi sil", `"${todos.find((x) => x.id == id).title}" listeden silinir. Geri alınamaz.`, "Sil", async () => { await api.delTodo(+id); await done("İş silindi"); });
    const son = (d) => d < today ? `Gecikti, ${dayText(d)}` : d === today ? "Bugün" : d === addDays(today, 1) ? "Yarın" : dayText(d, { day: "numeric", month: "long", weekday: "long" });
    const list = births.map((b) => { const y = +today.slice(0, 4), day = at(y, b.born) >= today ? at(y, b.born) : at(y + 1, b.born); return { ...b, day, age: day.slice(0, 4) - b.born.slice(0, 4), left: Math.round((new Date(day) - new Date(today)) / 864e5) }; }).sort((a, b) => a.left - b.left || a.name.localeCompare(b.name, "tr"));
    actions.birthday = (id) => {
      const b = list.find((x) => x.id == id);
      openSheet(b ? "Doğum gününü düzenle" : "Doğum günü ekle", html`${field("Ad soyad", "name", b?.name, html`maxlength="80"`)}${field("Doğum tarihi", "born", b?.born, html`type="date" min="1920-01-01" max="${today}"`)}`, {
        extra: b && html`<button type="button" class="btn ghost" ${act("delBirthday", b.id)}>Sil</button>`,
        submit: async (v) => {
          const name = v.name.trim(); if (name.length < 2) throw new Error("Ad soyad yaz");
          need(v.born, "Doğum tarihini seç"); if (v.born < "1920-01-01" || v.born > today) throw new Error("Doğum tarihini kontrol et");
          await api.saveBirthday({ id: b?.id, name, born: v.born }); await done("Doğum günü kaydedildi");
        },
      });
    };
    actions.delBirthday = (id) => ask("Doğum gününü sil", `${list.find((x) => x.id == id).name} listeden çıkar, hatırlatması gelmez.`, "Sil", async () => { await api.delBirthday(+id); await done("Doğum günü silindi"); });
    const row = (b) => html`<strong>${b.name}</strong><span>${dayText(b.day, { day: "numeric", month: "long", weekday: "long" })} · ${b.age} yaşına ${b.left ? "girecek" : "girdi"}</span><em class="tag">${b.left > 1 ? `${b.left} gün` : b.left ? "Yarın" : "Bugün 🎂"}</em>`;
    return html`<section class="in">${adminNav("yonetim-dogum")}<h1>Hatırlatma</h1><h2>Yapılacak işler</h2><button class="btn" ${act("todo")}>İş ekle</button>
      ${open.length ? html`<ul class="rows" id="isler">${open.map((t) => html`<li class="pend"><div><strong>${t.title}</strong>${(t.who || t.due) && html`<span>${t.who}${t.who && t.due && " · "}${t.due && (t.due <= today ? html`<b>${son(t.due)}</b>` : son(t.due))}</span>`}<button class="link" ${act("todo", t.id)}>Düzenle</button></div><button class="btn" ${act("todoDone", t.id)}>Yapıldı</button></li>`)}</ul>` : empty("Yapılacak iş yok.")}
      ${past.length > 0 && html`<details id="biten" class="past"><summary>Tamamlananlar (${past.length})</summary><ul class="rows">${past.map((t) => html`<li class="pend"><div><strong>${t.title}</strong><span>${t.who && t.who + " · "}${dayText(isoDay(new Date(t.done_at)))} tamamlandı</span></div><button class="btn ghost" ${act("todoBack", t.id)}>Geri al</button></li>`)}</ul></details>`}
      <h2>Pacer doğum günleri</h2><p class="hint">Doğum gününden bir gün önce saat 10.00'da Admin, Kaptan ve Coach'a bildirim gider.</p>${isAdmin() && html`<button class="btn" ${act("birthday")}>Doğum günü ekle</button>`}
      ${list.length ? html`<ul class="rows ${isAdmin() ? "" : "plain"}" id="dogum">${list.map((b) => html`<li>${isAdmin() ? html`<button ${act("birthday", b.id)}>${row(b)}</button>` : row(b)}</li>`)}</ul>` : empty("Henüz doğum günü eklenmedi.")}</section>`;
  },
  async "yonetim-hedefler"() {
    const now = isoDay().slice(0, 8) + "01", mon = S.month || now, cur = mon === now, [all, km] = await Promise.all([api.members(), api.kmTotals(monday(), mon)]);
    const tot = Object.fromEntries(km.map((x) => [x.user_id, x])), g = (x, p) => +(x.goals.find((z) => z.period === p)?.km || 0), k = (x, p) => +(tot[x.id]?.[p] || 0);
    const m = all.filter((x) => x.status === "active").sort((a, b) => k(b, "month") - k(a, "month")), cell = (x, p) => { const a = k(x, p), b = g(x, p); return html`<td>${num(a)}${b && (p === "week" || cur) ? html`<small> / ${num(b)}${a >= b && " ✓"}</small>` : ""}</td>`; };
    actions.month = (n) => { const d = new Date(mon + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() + +n); S.month = d.toISOString().slice(0, 10); return render(); };
    return html`<section class="in">${adminNav("yonetim-hedefler")}<h1>Hedef ve km</h1><p class="hint">Hedefini her koşucu kendi panosundan belirler. Km'ler üyelerin girdiği koşulardan toplanır.</p>
      <div class="week"><button class="icon" ${act("month", -1)} aria-label="Önceki ay">‹</button><div><strong>${dayText(mon, { month: "long", year: "numeric" })}</strong><small>Grup toplamı ${num(m.reduce((a, x) => a + k(x, "month"), 0))} km</small></div><button class="icon" ${act("month", 1)} ${cur && html`disabled`} aria-label="Sonraki ay">›</button></div>
      <table><thead><tr><th>Üye</th>${cur && html`<th>Bu hafta</th>`}<th>${cur ? "Bu ay" : "Toplam km"}</th></tr></thead><tbody>${m.map((x) => html`<tr><td>${x.full_name}</td>${cur && cell(x, "week")}${cell(x, "month")}</tr>`)}</tbody></table></section>`;
  },
  async "yonetim-tanitim"() {
    const inf = await api.info();
    actions.about = () => openSheet("Tanıtım yazısı", area("Onay bekleyenlerin göreceği yazı", "about", inf.about, 4000), { submit: async (v) => { await api.saveAbout(v.about.trim()); await done("Yazı kaydedildi"); } });
    // Misafir sayfasındaki haftalık antrenman günleri
    const GUN = ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"];
    const trainRow = (x, i) => html`<div class="gun">${select("Gün", "d" + i, [["", "Boş"], ...GUN.map((g) => [g, g])], x?.day || "")}${field("Saat", "t" + i, x?.time, T("time"))}${field("Adres", "a" + i, x?.place, html`maxlength="200"`)}</div>`;
    actions.training = () => {
      const l = inf.training || [];
      openSheet("Haftalık antrenman", html`<p class="hint">Misafir sayfasında tablo olarak görünür. Bir günü kaldırmak için günü "Boş" yap.</p><div class="gunler">${[...l, null].map(trainRow)}</div><button type="button" class="btn ghost" ${act("trainAdd")}>+ Gün ekle</button>${area("Not (isteğe bağlı)", "note", inf.training_note, 500)}`, {
        submit: async (v) => {
          const rows = [...Array(20).keys()].filter((i) => v["d" + i]).map((i) => ({ day: v["d" + i], time: need(v["t" + i], `${v["d" + i]} için saati seç`), place: need(v["a" + i].trim(), `${v["d" + i]} için adresi yaz`) }));
          rows.sort((a, b) => GUN.indexOf(a.day) - GUN.indexOf(b.day) || (a.time < b.time ? -1 : 1));
          await api.saveInfo({ training: rows, training_note: v.note.trim() }); await done("Haftalık antrenman güncellendi");
        },
      });
    };
    actions.trainAdd = () => { const w = $(".gunler", sheet), n = w.children.length; if (n >= 14) throw new Error("En fazla 14 satır olabilir"); w.insertAdjacentHTML("beforeend", String(trainRow(null, n))); $(`[name=d${n}]`, sheet).focus(); };
    // Bölümleri oklarla taşı, işaretini kaldırınca gizle
    actions.layout = () => openSheet("Sayfa düzeni", html`<p class="hint">Oklarla taşı. İşaretini kaldırdığın bölüm misafir sayfasında görünmez.</p><ul class="layout">${layoutOf(inf.layout).map((x) => html`<li data-k="${x.k}"><label class="day"><input type="checkbox" ${x.on ? html`checked` : ""}><span>${BOLUM[x.k]}</span></label><button type="button" ${act("layUp", x.k)} aria-label="${BOLUM[x.k]} yukarı">↑</button><button type="button" ${act("layDown", x.k)} aria-label="${BOLUM[x.k]} aşağı">↓</button></li>`)}</ul>`, {
      submit: async (v, f) => { await api.saveInfo({ layout: [...f.querySelectorAll(".layout li")].map((l) => ({ k: l.dataset.k, on: $("input", l).checked })) }); await done("Sayfa düzeni güncellendi"); },
    });
    actions.social = () => openSheet("Sosyal medya", html`<p class="hint">Boş bıraktığın görünmez. İşaretli olanları misafirler de görür, diğerlerini yalnızca onaylı üyeler görür.</p>${Object.entries(SOSYAL).map(([k, [ad]]) => { const x = inf.links.find((l) => l.kind === k); return html`${field(ad, k, x?.url, html`inputmode="url" maxlength="300" placeholder="https://..."`)}<label class="check"><input type="checkbox" name="g_${k}" ${(x ? x.guest : k !== "whatsapp") ? html`checked` : ""}><span>Misafirler de görsün</span></label>`; })}`, {
      submit: async (v) => { await api.saveLinks(Object.keys(SOSYAL).map((kind) => ({ kind, url: readUrl(v[kind]), guest: !!v["g_" + kind] }))); await done("Sosyal medya güncellendi"); },
    });
    actions.layUp = (k) => { const l = $(`.layout [data-k=${k}]`, sheet); l.previousElementSibling?.before(l); };
    actions.layDown = (k) => { const l = $(`.layout [data-k=${k}]`, sheet); l.nextElementSibling?.after(l); };
    actions.showcase = () => openSheet("Misafir sayfası", html`${field("Slogan", "slogan", inf.slogan, html`maxlength="80"`)}${area("Kısa tanıtım", "intro", inf.intro, 1000)}${area("Üyelere özel avantajlar", "benefits", inf.benefits, 2000)}<small>Her satıra bir avantaj yaz.</small>${area("Künye", "facts", inf.facts, 1500)}<small>Her satıra bir bilgi yaz. Örnek:<br>Kuruluş: yıl<br>Şehir: şehir adı<br>Antrenman günleri: günler<br>İletişim: numara veya e-posta</small>`, {
      submit: async (v) => { const t = (x) => x.replace(/\r/g, "").trim(); await api.saveInfo({ slogan: need(t(v.slogan), "Slogan yaz"), intro: t(v.intro), benefits: t(v.benefits), facts: t(v.facts) }); await done("Misafir sayfası kaydedildi"); },
    });
    actions.code = (id) => {
      const c = inf.codes.find((x) => x.id == id) || {};
      openSheet(c.id ? "İndirim kodunu düzenle" : "İndirim kodu ekle", html`${field("Yarış veya marka", "race", c.race, html`maxlength="100"`)}${field("İndirim", "discount", c.discount, html`maxlength="80" placeholder="%20 indirim"`, "Misafirler de görür. Kodu buraya yazma.")}${field("Kod", "code", c.code, html`maxlength="60" autocapitalize="characters" autocomplete="off"`, "Yalnızca üyeler görür.")}${field("Son gün (isteğe bağlı)", "valid_until", c.valid_until, T("date"))}${field("Web adresi (isteğe bağlı)", "url", c.url, html`inputmode="url" maxlength="300" placeholder="https://..."`)}`, {
        extra: c.id && html`<button type="button" class="btn ghost" ${act("delCode", c.id)}>Sil</button>`,
        submit: async (v) => { await api.saveCode({ id: c.id, race: need(v.race.trim(), "Yarış veya marka adını yaz"), discount: need(v.discount.trim(), "İndirimi yaz"), code: need(v.code.trim(), "Kodu yaz"), valid_until: v.valid_until || null, url: readUrl(v.url) }); await done("İndirim kodu kaydedildi"); },
      });
    };
    actions.delCode = (id) => ask("İndirim kodunu sil", "Kod üyelerin ekranından kalkar.", "Sil", async () => { await api.delCode(+id); await done("İndirim kodu silindi"); });
    actions.sponsor = (id) => {
      const s = inf.sponsors.find((x) => x.id == id) || {};
      openSheet(s.id ? "Sponsoru düzenle" : "Sponsor ekle", html`${field("Sponsor adı", "name", s.name, html`maxlength="80"`)}<label>Logo<input type="file" name="file" accept="image/png,image/jpeg,image/webp"><small>${s.logo ? "Yeni dosya seçmezsen mevcut logo kalır." : "PNG, JPG veya WebP. Seçmezsen adı yazılır."}</small></label>${s.logo && html`<label class="check"><input type="checkbox" name="nologo"><span>Mevcut logoyu kaldır</span></label>`}${field("Web sitesi veya Instagram adresi (isteğe bağlı)", "url", s.url, html`inputmode="url" maxlength="300" placeholder="https://..."`)}${field("Kısa açıklama (isteğe bağlı)", "detail", s.detail, html`maxlength="300" placeholder="Üyelere %10 indirim"`)}${field("Sıra", "sort", s.sort ?? inf.sponsors.length + 1, html`inputmode="numeric"`, "Küçük sayı önce görünür.")}`, {
        extra: s.id && html`<button type="button" class="btn ghost" ${act("delSponsor", s.id)}>Sil</button>`,
        submit: async (v) => {
          const name = need(v.name.trim(), "Sponsor adını yaz"), url = readUrl(v.url);
          if (!/^\d{1,4}$/.test(v.sort.trim())) throw new Error("Sırayı sayı olarak yaz");
          const logo = v.file?.size ? await shrink(v.file) : v.nologo ? null : s.logo || null;
          await api.saveSponsor({ id: s.id, name, url, detail: v.detail.trim(), sort: +v.sort, logo }); await done("Sponsor kaydedildi");
        },
      });
    };
    actions.delSponsor = (id) => ask("Sponsoru sil", "Sponsor herkesin ekranından kalkar.", "Sil", async () => { await api.delSponsor(+id); await done("Sponsor silindi"); });
    return html`<section class="in">${adminNav("yonetim-tanitim")}<h1>Tanıtım</h1><h2>Misafir sayfası</h2><p class="hint">Üye olmayanlar etkinliklerle birlikte buradaki bilgileri görür.</p><div class="btns"><button class="btn" ${act("showcase")}>Yazıları düzenle</button><button class="btn" ${act("training")}>Haftalık antrenman</button><button class="btn" ${act("social")}>Sosyal medya</button><button class="btn" ${act("layout")}>Sayfa düzeni</button><a class="btn ghost" href="kayit.html" target="_blank" rel="noopener">Sayfayı gör</a></div>
      <h2>İndirim kodları</h2><p class="hint">Yarış veya marka indirimleri. Kodu yalnızca üyeler görür, misafirler adını ve indirimi görür.</p><button class="btn" ${act("code")}>İndirim kodu ekle</button>${inf.codes.length ? html`<ul class="rows">${inf.codes.map((c) => html`<li><button ${act("code", c.id)}><strong>${c.race}</strong><span>${[c.discount, c.code, until(c.valid_until)].filter(Boolean).join(" · ")}</span>${c.valid_until && c.valid_until < isoDay() && html`<em class="tag">Süresi doldu</em>`}</button></li>`)}</ul>` : empty("Henüz indirim kodu yok.")}
      <h2>Onay bekleyen ekranı</h2><p class="hint">Kayıt olup onay bekleyenler bu yazıyı, sponsorları ve Instagram bağlantısını görür.</p><p class="body quote">${inf.about || "Yazı yok."}</p><button class="btn ghost" ${act("about")}>Yazıyı düzenle</button>
      <h2>Sponsorlar</h2><p class="hint">Misafir sayfasında, üyelerin Pano ekranında ve onay bekleyen ekranında görünür.</p><button class="btn" ${act("sponsor")}>Sponsor ekle</button>${inf.sponsors.length ? html`<ul class="rows">${inf.sponsors.map((s) => html`<li><button ${act("sponsor", s.id)}><strong>${s.name}</strong><span>${s.url || "Bağlantı yok"}</span><em class="tag">${s.logo ? "Logolu" : "Logosuz"}</em></button></li>`)}</ul>` : empty("Henüz sponsor yok.")}</section>`;
  },
  async "yonetim-yetkiler"() {
    const m = (await api.members()).filter((x) => x.status === "active"); roleActions(m);
    const staff = m.filter((x) => x.role === "admin" || x.title || x.perms.length).sort((a, b) => (b.role === "admin") - (a.role === "admin"));
    return html`<section class="in">${adminNav("yonetim-yetkiler")}<h1>Yetkiler</h1><p class="hint">Admin her şeyi yönetir ve vasıfları yalnızca o verir. Diğerleri panelde yalnızca izin verdiğin bölümleri görür.</p><button class="btn" ${act("role")}>Vasıf ver</button><ul class="rows">${staff.map((x) => { const t = html`<strong>${x.full_name}</strong><span>${x.role === "admin" ? "Tüm yetkiler" : x.perms.length ? x.perms.map((p) => PERMS[p][0]).join(", ") : "Yalnızca unvan, panel izni yok"}</span><em class="tag">${vasif(x)}</em>`; return html`<li>${x.role === "admin" ? html`<div class="fixed">${t}</div>` : html`<button ${act("role", x.id)}>${t}</button>`}</li>`; })}</ul></section>`;
  },
};
const manage = (x) => isAdmin() || (can("uyeler") && x.role !== "admin" && !x.perms.length);
const STAFF = { waiting: "Ödeme bekleniyor", declared: "Ödeme bildirildi", approved: "Onaylandı", cancelled: "İptal" };
const STATUS = { pending: "Onay bekliyor", active: "Aktif", frozen: "Dondurulmuş" };
const groups = (m, extra) => [...new Set([...m.map((x) => x.group_name), extra].filter(Boolean))].sort((a, b) => a.localeCompare(b, "tr"));
const ADMIN = [["yonetim", "Özet"], ["yonetim-uyeler", "Üyeler"], ["yonetim-program", "Program"], ["yonetim-yoklama", "Yoklama"], ["yonetim-duyurular", "Duyurular"], ["yonetim-etkinlikler", "Etkinlikler"], ["yonetim-hedefler", "Hedefler"], ["yonetim-hatirlatma", "Strava"], ["yonetim-dogum", "Hatırlatma"], ["yonetim-tanitim", "Tanıtım"], ["yonetim-yetkiler", "Yetkiler"]];
const need_ = { yonetim: "uyeler" };
const sections = () => ADMIN.filter(([k]) => ["yonetim-yetkiler", "yonetim-tanitim"].includes(k) ? isAdmin() : k === "yonetim-uyeler" ? can("uyeler") || can("hedefler") : ["yonetim-dogum", "yonetim-yoklama"].includes(k) ? isLead() : can(need_[k] || k.slice(8)));
const adminNav = (cur) => html`<nav class="sub" aria-label="Yönetim bölümleri">${sections().map(([k, t]) => html`<a href="#${k}" ${k === cur ? html`aria-current="page"` : ""}>${t}</a>`)}</nav>`;

function roleActions(m) {
  actions.role = (id) => {
    const x = m.find((y) => y.id === id), people = m.filter((y) => y.role !== "admin" && y.status === "active").sort((a, b) => a.full_name.localeCompare(b.full_name, "tr"));
    if (!people.length) return toast("Önce bir üyeyi onayla", true);
    openSheet(x ? x.full_name : "Vasıf ver", html`${!x && select("Kime", "who", people.map((y) => [y.id, y.full_name + (y.title ? ` (${y.title})` : "")]), people[0].id)}<div class="chips">${Object.keys(PRESETS).map((p) => html`<button type="button" ${act("preset", p)}>${p}</button>`)}</div>${field("Vasıf", "title", x?.title, html`maxlength="40" placeholder="Pacer"`, "Hazır birini seç veya kendin yaz.")}<fieldset><legend>Panelde neleri yönetebilir?</legend>${Object.entries(PERMS).map(([k, [n, d]]) => html`<label class="check"><input type="checkbox" name="perm" value="${k}" ${x?.perms.includes(k) ? html`checked` : ""}><span>${n}<small>${d}</small></span></label>`)}</fieldset>`, {
      extra: x && (x.title || x.perms.length) && html`<button type="button" class="btn ghost" ${act("clearRole", x.id)}>Vasfı kaldır</button>`,
      submit: async (v, f) => {
        const t = v.title.trim(), perms = [...f.querySelectorAll("[name=perm]:checked:not(:disabled)")].map((c) => c.value);
        if (t.length < 2) throw new Error("Vasıf adını yaz");
        if (t.toLocaleLowerCase("tr") === "admin") throw new Error("Admin yalnızca sensin, başka bir vasıf adı yaz");
        await api.setRole(x?.id || v.who, t, perms); await done("Vasıf kaydedildi");
      },
    });
    $("[name=title]", sheet).oninput = stravaKutusu; stravaKutusu();
  };
  const stravaKutusu = () => { $("[name=perm][value=hatirlatma]", sheet).disabled = !stravaVasfi($("[name=title]", sheet).value); };
  actions.preset = (p) => { $("[name=title]", sheet).value = p; sheet.querySelectorAll("[name=perm]").forEach((c) => { c.checked = PRESETS[p].includes(c.value); }); stravaKutusu(); };
  actions.clearRole = async (id) => { await api.setRole(id, "", []); await done("Vasıf kaldırıldı"); };
}
function memberActions(m) {
  actions.openMember = async (id) => { S.member = id; await render(); scrollTo(0, 0); };
  actions.back = async () => { S.member = null; await render(); };
  actions.approve = async (id) => { await api.updateMember({ ...m.find((x) => x.id === id), status: "active" }); toast("Üye onaylandı"); await render(); };
  actions.member = (id) => {
    const x = m.find((y) => y.id === id);
    openSheet("Üyeyi düzenle", html`${field("Ad soyad", "full_name", x.full_name, html`maxlength="80"`)}${field("Grup", "group_name", x.group_name, html`maxlength="40" list="gl"`, "Aynı adı yazdığın üyeler aynı grupta olur.")}<datalist id="gl">${groups(m).map((g) => html`<option value="${g}">`)}</datalist>${select("Durum", "status", Object.entries(STATUS), x.status)}`, {
      extra: x.role !== "admin" && html`<button type="button" class="btn ghost" ${act("delMember", id)}>Sil</button>`,
      submit: async (v) => { if (v.full_name.trim().length < 2) throw new Error("Ad soyad yaz"); await api.updateMember({ id, ...v, full_name: v.full_name.trim(), group_name: v.group_name.trim() }); await done("Üye güncellendi"); },
    });
  };
  actions.delMember = (id) => ask("Üyeyi sil", `${m.find((x) => x.id === id).full_name} hesabı, koşuları ve süreleriyle silinir. Geri alınamaz.`, "Sil", async () => { await api.delMember(id); S.member = null; await done("Üye silindi"); });
  actions.resetPw = (id) => { const x = m.find((y) => y.id === id); ask("Şifreyi sıfırla", `${x.full_name} için geçici şifre oluşturulacak. Eski şifresi geçersiz olur, açık oturumları kapanır.`, "Geçici şifre oluştur", async () => { const p = await api.resetPassword(id); openSheet("Geçici şifre", html`<p>${x.full_name} kişisine yalnızca kendisinin göreceği şekilde ilet. Girince yeni şifre belirlemesi istenecek. Bu pencere kapanınca şifre bir daha gösterilmez.</p><p class="code">${p}</p><button type="button" class="btn" ${act("copy", p)}>Kopyala</button>`); }); };
  actions.exportMembers = () => download("uyeler.csv", [["Ad Soyad", "E-posta", "Telefon", "Grup", "Durum", "Vasıf", "Haftalık hedef", "Aylık hedef"], ...m.map((x) => [x.full_name, x.email, fmtPhone(x.phone), x.group_name, STATUS[x.status], vasif(x), ...["week", "month"].map((p) => { const g = x.goals.find((y) => y.period === p); return g ? num(+g.km) : ""; })])]);
}
// Logoyu telefonda küçültür; veritabanına küçük bir resim olarak gider.
async function shrink(file) {
  const img = new Image(), src = URL.createObjectURL(file);
  try { img.src = src; await img.decode(); } catch { throw new Error("Bu dosya resim olarak açılamadı, PNG veya JPG dene"); } finally { URL.revokeObjectURL(src); }
  for (const max of [480, 320, 220]) {
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    // Safari webp üretemezse png döner; küçük olan gider.
    const d = [c.toDataURL("image/webp", 0.85), c.toDataURL("image/png")].filter((x) => /^data:image\/(webp|png)/.test(x)).sort((a, b) => a.length - b.length)[0]; if (d.length < 190000) return d;
  }
  throw new Error("Logo çok büyük, daha sade bir dosya dene");
}
async function download(name, rows) {
  if (api.demo) return toast("Dosya aktarma demoda kapalı");
  const file = new File([csv(rows)], name.replace(/[^\p{L}\d ._-]/gu, ""), { type: "text/csv" });
  if (ios && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* vazgeçti */ } return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}

// Bildirim --------------------------------------------------------------------
const key = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function subscribe() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(CFG.VAPID_PUBLIC) });
  await api.savePush(sub.toJSON());
}
async function unsubscribe() {
  if (!pushable()) return;
  const reg = await navigator.serviceWorker.getRegistration(), sub = await reg?.pushManager.getSubscription();
  if (sub) { await api.delPush(sub.endpoint).catch(() => {}); await sub.unsubscribe(); }
}
const setUnread = (an) => { const a = an.find((x) => new Date(x.publish_at) <= new Date()); S.unread = !!a && (!store.get("rz5-seen") || new Date(a.publish_at) > new Date(store.get("rz5-seen"))); };

const PHONE_WHY = "Etkinlik kayıtlarında dolu gelir. Yalnızca yetkili yöneticiler görür.";
const common = {
  async hideHelp(k) { store.set("rz5-kart-" + k, String(Date.now())); await render(); },
  async install() { const p = S.install; S.install = null; await p.prompt(); await render(); },
  async push() {
    if (api.demo) return toast("Bildirimler kurulumdan sonra çalışır");
    if (!pushable()) return toast(ios ? "Önce uygulamayı ana ekrana ekle ve oradan aç" : "Bu tarayıcı bildirim desteklemiyor", true);
    if (await Notification.requestPermission() !== "granted") return toast(PUSH_HOW(), true);
    await subscribe(); store.set("rz5-push", "on"); if (sheet.open) sheet.close(); toast("Bildirimler açıldı"); await render();
  },
  async pushOff() { await unsubscribe(); store.set("rz5-push", "off"); store.set("rz5-kart-bildirim", String(Date.now())); sheet.close(); toast("Bildirimler kapatıldı"); await render(); },
  async profile() {
    const on = !api.demo && pushable() && Notification.permission === "granted" && store.get("rz5-push") !== "off";
    openSheet(S.me.full_name, html`<p class="meta">${vasif(S.me)} · ${S.me.email}${S.me.phone && ` · ${fmtPhone(S.me.phone)}`}${S.me.group_name ? ` · ${S.me.group_name} grubu` : ""}</p><button type="button" class="btn ghost" ${act(on ? "pushOff" : "push")}>${on ? "Bildirimleri kapat" : "Bildirimleri aç"}</button>${ios && !standalone() && html`<p class="hint">iPhone'da bildirim için: Paylaş, Ana Ekrana Ekle, sonra uygulamayı oradan aç.</p>`}<button type="button" class="btn ghost" ${act("phone")}>${S.me.phone ? "Telefonumu değiştir" : "Telefonumu ekle"}</button><button type="button" class="btn ghost" ${act("changePw")}>Şifremi değiştir</button><a class="btn ghost" href="nasil.html">Nasıl kullanılır?</a><button type="button" class="btn ghost" ${act("logout")}>Çıkış yap</button>${S.me.role !== "admin" && html`<button type="button" class="link" ${act("delMe")}>Hesabımı sil</button>`}<p class="ver">Sürüm ${VERSION} · <a href="gizlilik.html">Gizlilik</a></p><p class="ver hak">${HAK}</p>`);
  },
  changePw: () => openSheet("Şifremi değiştir", pwField("Yeni şifre", "new-password"), { submit: async (v) => { checkPw(v.password); await api.changePassword(v.password); await done("Şifren değişti"); } }),
  phone: () => openSheet("Telefonum", phoneField(S.me.phone, PHONE_WHY), { submit: async (v) => { await api.setPhone(readPhone(v)); S.me = await api.me() || S.me; await done("Telefonun kaydedildi"); } }),
  async copy(v) { await navigator.clipboard.writeText(v); toast("Kopyalandı"); },
  async logout() { if (!api.demo) await unsubscribe().catch(() => {}); await api.signOut(); store.set("rz5-ben", ""); sheet.close(); S.me = null; S.member = null; S.auth = "giris"; await render(); },
  delMe: () => ask("Hesabını sil", "Koşuların, sürelerin ve hedeflerin silinir. Geri alınamaz. Kayıt formuyla katıldığın etkinliklerin kaydı düzenleyende kalır.", "Hesabımı sil", async () => { await api.delMember(S.me.id); try { bodyClear(); } catch { /* gizli mod */ } await common.logout(); }),
  async asMember() { S.asMember = !S.asMember; pages = {}; if (S.asMember && location.hash.startsWith("#yonetim")) location.hash = "pano"; else await render(); },
  async auth(v) { S.auth = v; await render(); },
  async recheck() { S.me = await api.me(); await render(); if (S.me?.status === "pending") toast("Henüz onaylanmadı"); },
};

// Giriş -----------------------------------------------------------------------
const pwField = (l, a) => field(l, "password", "", html`type="password" autocomplete="${a}" minlength="8" required`, a === "new-password" && "En az 8 karakter");
const checkPw = (p) => { if (p.length < 8) throw new Error("Şifre en az 8 karakter olmalı"); };
function authView() {
  const m = S.auth, em = field("E-posta", "email", S.email, html`type="email" autocomplete="email" required`), pw = pwField;
  const F = {
    giris: ["Giriş yap", html`${em}${pw("Şifre", "current-password")}`, html`<button class="link" type="button" ${act("auth", "kayit")}>Üye değil misin? Kayıt ol</button><button class="link" type="button" ${act("auth", "unuttum")}>Şifremi unuttum</button>`],
    kayit: ["Kayıt ol", html`${field("Ad soyad", "name", "", html`autocomplete="name" maxlength="80" required`)}${phoneField("", PHONE_WHY)}${em}${pw("Şifre", "new-password")}`, html`<button class="link" type="button" ${act("auth", "giris")}>Zaten üyeyim</button>`],
    unuttum: [null, html`<h2>Şifreni mi unuttun?</h2><p>Grup yöneticine yaz, sana geçici bir şifre versin. Onunla girince kendi yeni şifreni belirlersin.</p>`, html`<button class="btn" type="button" ${act("auth", "giris")}>Girişe dön</button>`],
    yeni: ["Kaydet ve devam et", html`<h2>Yeni şifreni belirle</h2><p>Geçici şifreyle giriş yaptın. Devam etmek için kendi şifreni yaz.</p>${pw("Yeni şifre", "new-password")}`, html`<button class="link" type="button" ${act("logout")}>Çıkış yap</button>`],
  }[m];
  return html`<main class="auth"><div class="brand"><h1><picture><source srcset="icons/logo-koyu.png" media="(prefers-color-scheme: dark)"><img src="icons/logo.png" alt="RunZone5" width="600" height="248"></picture></h1><p>Program, etkinlikler ve hedeflerin tek yerde.</p></div><form id="auth">${F[1]}<p class="err" role="alert"></p>${F[0] && html`<button class="btn">${F[0]}</button>`}${F[2]}${!api.demo && ["giris", "kayit"].includes(m) && html`<div class="guest"><p>Etkinliklere katıl, üye avantajlarını ve RunZone5'i tanı.</p><a class="btn ghost" href="kayit.html">Misafir olarak katıl</a><a class="btn ghost" href="nasil.html">Nasıl kullanılır?</a></div>`}</form>${insta}<p class="ver">Sürüm ${VERSION} · <a href="gizlilik.html">Gizlilik</a></p><p class="ver hak">${HAK}</p></main>`;
}
async function submitAuth(f) {
  const v = Object.fromEntries(new FormData(f)), b = $(".btn", f), err = $(".err", f);
  b.disabled = true; err.textContent = "";
  try {
    if (S.auth === "yeni") { checkPw(v.password); await api.changePassword(v.password); S.auth = "giris"; S.me = await api.me(); await render(); toast("Şifren değişti"); return syncPush(); }
    v.email = (v.email || "").trim(); S.email = v.email;
    if (!/^\S+@\S+\.\S+$/.test(v.email)) throw new Error("E-posta adresini yaz");
    checkPw(v.password);
    if (S.auth === "giris") await api.signIn(v.email, v.password);
    else { if (v.name.trim().length < 2) throw new Error("Ad soyad yaz"); await api.signUp(v.name.trim(), readPhone(v), v.email, v.password); }
    S.auth = "giris"; S.me = await api.me(); await render(); syncPush();
  } catch (x) {
    if (S.auth === "yeni" && x.message.startsWith("Oturumun")) { await common.logout(); return toast("Oturumun kapanmış, geçici şifreyle yeniden gir", true); }
    err.textContent = x.message;
  } finally { b.disabled = false; }
}

// Çizim -----------------------------------------------------------------------
const TABS = [["pano", "Pano", "M4 13h4v7H4zM10 8h4v12h-4zM16 4h4v16h-4z"], ["program", "Program", "M5 5h14v15H5zM5 10h14M9 3v4M15 3v4"], ["yarislar", "Yarışlar", "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8 20h8M9.5 17h5"], ["etkinlikler", "Etkinlikler", "M6 21V4M6 4h12l-3 4 3 4H6"], ["duyurular", "Duyurular", "M4 10v4h3l7 5V5L7 10zM17.5 9a4 4 0 0 1 0 6"]];
const ADM = ["yonetim", "Yönetim", "M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5"];
const route = () => {
  let r = location.hash.slice(1); if (!Object.hasOwn(views, r) || (r.startsWith("yonetim") && !sections().length)) r = "pano";
  return r.startsWith("yonetim") && !sections().some(([k]) => k === r) ? sections()[0][0] : r;
};
// shown: ekrandaki sayfanın düğmeleri. pages: açılmış sayfaların son hali, sekme değişince hemen gösterilir.
let shown = {}, pages = {}, page = {};
function paint(r, body, acts) {
  shown = acts; body = String(body);
  const tabs = sections().length ? [...TABS, ADM] : TABS, sx = $(".sub")?.scrollLeft || 0;
  const top = String(html`${api.demo && html`<div class="demo"><span>Demo: örnek veriler, yenileyince sıfırlanır</span><button ${act("asMember")}>${S.asMember ? "Admin ol" : "Üye gözüyle bak"}</button></div>`}
    <header class="top"><div class="in"><img src="icons/logo-koyu.png" alt="RunZone5" width="600" height="248"><button class="me" ${act("profile")} aria-label="Profil ve ayarlar">${S.me.full_name.split(/\s+/).map((x) => x[0]).slice(0, 2).join("")}${myBadge()}</button></div></header>`);
  const nav = String(html`<nav class="tabs" aria-label="Ana menü">${tabs.map(([k, n, p]) => html`<a href="#${k}" ${(k === "yonetim" ? r.startsWith(k) : r === k || (k === "pano" && r === "gelisim")) ? html`aria-current="page"` : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>${n}${k === "duyurular" && S.unread && html`<i class="dot" aria-label="okunmamış"></i>`}</a>`)}</nav>`);
  const same = page.r === r && page.top === top && $(".tabs");
  if (same && page.body === body && page.nav === nav) return;
  if (same) { if (page.body !== body) $("main").innerHTML = body; if (page.nav !== nav) $(".tabs").outerHTML = nav; }
  else app.innerHTML = `${top}<main class="${r}${S.slide ? S.slide > 0 ? " from-right" : " from-left" : ""}">${body}</main>${nav}`;
  page = { r, top, nav, body }; S.slide = 0;
  const sub = $(".sub"); if (sub) { sub.scrollLeft = sx; const c = $("[aria-current]", sub); if (c.offsetLeft + c.offsetWidth > sub.scrollLeft + sub.clientWidth || c.offsetLeft < sub.scrollLeft) sub.scrollLeft = c.offsetLeft - 16; }
  filter(); if (r === "yarislar") filterRaces(app, S.rk === "benim" ? "" : S.rq, S.rk === "benim" ? "" : S.rc);
}
async function render() {
  const t = ++token;
  if (!S.me) pages = {};
  if (!S.me) { actions = {}; if (S.auth === "yeni") S.auth = "giris"; app.innerHTML = authView(); return; }
  if (S.me.status === "pending") {
    actions = {}; let inf = { about: "", sponsors: [] };
    try { inf = await api.info(); } catch (x) { console.error(x); }
    if (t !== token) return;
    const on = pushable() && Notification.permission === "granted" && store.get("rz5-push") === "on";
    app.innerHTML = html`<header class="top"><div class="in"><img src="icons/logo-koyu.png" alt="RunZone5" width="600" height="248"><button class="link light" ${act("logout")}>Çıkış yap</button></div></header><main class="wait"><section class="hero"><div class="in"><h1>Onay bekleniyor</h1><p>Merhaba ${S.me.full_name.split(" ")[0]}, kaydın yöneticiye ulaştı.</p>${on ? html`<p><b>Onaylanınca telefonuna bildirim gelecek.</b></p>` : ios && !standalone() ? html`<p>Onaylanınca haber almak için: Paylaş, Ana Ekrana Ekle, sonra uygulamayı oradan aç.</p>` : pushable() && html`<button class="btn" ${act("push")}>Onaylanınca haber ver</button>`}<button class="btn ghost" ${act("recheck")}>Tekrar kontrol et</button></div></section>
      <section class="in">${inf.about && html`<h2>RunZone5</h2><p class="body">${inf.about}</p>`}${sponsorView(inf.sponsors)}${socialView(inf.links) || insta}</section></main>`;
    return;
  }
  if (S.me.status !== "active") {
    actions = {}; app.innerHTML = html`<main class="auth"><div class="brand"><h1>Üyeliğin dondurulmuş</h1><p>Yeniden açmak için yöneticine yaz.</p></div><div class="fields"><button class="btn" ${act("recheck")}>Tekrar kontrol et</button><button class="btn ghost" ${act("logout")}>Çıkış yap</button>${insta}</div></main>`; return;
  }
  if (!api.demo) store.set("rz5-ben", JSON.stringify({ name: S.me.full_name, phone: fmtPhone(S.me.phone), email: S.me.email })); // kayit.html formu dolu gelsin
  if (S.me.must_change_password) { actions = {}; S.auth = "yeni"; app.innerHTML = authView(); return; }
  const r = route(); if (r !== "yonetim-uyeler") S.member = null;
  actions = {}; let body;
  try { body = await views[r](); } catch (x) { console.error(x); body = html`<section class="in">${empty(x.message)}<button class="btn" ${act("retry")}>Tekrar dene</button></section>`; actions.retry = render; }
  await lap;
  // Parmak ekrandayken sayfayı değiştirmek kaydırmayı yarıda keser; bırakmasını bekle.
  for (let i = 0; drag && i < 60 && t === token; i++) await new Promise((ok) => setTimeout(ok, 50));
  if (t !== token) return;
  if (!S.member) pages[r] = { body, acts: actions };
  paint(r, body, actions);
  if (S.party && r === "pano" && !S.ask && !sheet.open) { kutla(S.party); S.party = null; }
  if (S.ask && r === "pano" && actions.askRun) { const day = S.ask; S.ask = null; if (day <= isoDay() && day >= addDays(isoDay(), -7)) actions.askRun(day); }
}
// Sekme değişince beklemeden geç: varsa sayfanın son hali görünür, yenisi arkadan gelir.
async function go() {
  if (S.me?.status === "active" && !S.me.must_change_password) {
    const r = route(), c = pages[r]; if (r !== "yonetim-uyeler") S.member = null;
    paint(r, c?.body ?? html([nabiz]), c?.acts || {}); scrollTo(0, 0);
  }
  await render();
}
const filter = () => { const q = S.q.trim().toLocaleLowerCase("tr"); document.querySelectorAll("#mlist li").forEach((l) => { l.hidden = !l.dataset.s.includes(q); }); };

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]"); if (!b || b.disabled) return;
  const f = actions[b.dataset.act] || shown[b.dataset.act] || common[b.dataset.act]; if (!f) return;
  b.disabled = true;
  try { await f(b.dataset.id); } catch (x) { console.error(x); toast(x.message, true); } finally { b.disabled = false; }
});
document.addEventListener("submit", (e) => { if (e.target.id === "auth") { e.preventDefault(); submitAuth(e.target); } });
document.addEventListener("input", (e) => { if (e.target.id === "q") { S.q = e.target.value; filter(); } if (e.target.id === "yq" || e.target.id === "yc") { S[e.target.id === "yq" ? "rq" : "rc"] = e.target.value; filterRaces(app, S.rq, S.rc); } });
addEventListener("hashchange", () => { if (sheet.open) sheet.close(); go(); });
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); S.install = e; });
// Sağa sola kaydırınca alttaki sekmeler arasında geçer. Ekran kenarı telefonun geri hareketine bırakılır.
let drag = null;
const dragMain = (x, move) => { const m = $("main"); if (!m) return; m.style.transition = move ? "none" : "transform .2s ease-out, opacity .2s"; m.style.transform = x ? `translateX(${x}px)` : ""; };
const neighbor = (dir) => { const a = [...document.querySelectorAll(".tabs a")]; const i = a.findIndex((x) => x.hasAttribute("aria-current")); return dir < 0 && route() === "gelisim" ? a[i] : a[i + dir]; };
document.addEventListener("touchstart", (e) => {
  if (drag?.on) dragMain(0);
  const t = e.touches[0]; drag = null;
  if (e.touches.length > 1 || sheet.open || !$(".tabs") || e.target.closest("header, .tabs, input, select, textarea, .sub") || t.clientX < 24 || t.clientX > innerWidth - 24) return;
  drag = { x: t.clientX, y: t.clientY, at: e.timeStamp, dx: 0, on: false };
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  if (!drag) return;
  const t = e.touches[0], dx = t.clientX - drag.x, dy = t.clientY - drag.y;
  if (!drag.on) { if (Math.hypot(dx, dy) < 10) return; if (e.touches.length > 1 || Math.abs(dx) < Math.abs(dy)) { drag = null; return; } drag.on = true; }
  drag.dx = dx; dragMain(neighbor(dx < 0 ? 1 : -1) ? dx : dx / 4, true);
}, { passive: true });
document.addEventListener("touchend", (e) => {
  const d = drag; drag = null; if (!d?.on) return;
  const dir = d.dx < 0 ? 1 : -1, len = Math.abs(d.dx), to = neighbor(dir);
  if (!to || len < 60 && (len < 30 || len / (e.timeStamp - d.at) < 0.4)) return dragMain(0);
  dragMain(-dir * innerWidth); S.slide = dir; location.hash = to.getAttribute("href");
}, { passive: true });
document.addEventListener("touchcancel", () => { if (drag?.on) dragMain(0); drag = null; }, { passive: true });
let hiddenAt = 0;
document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { hiddenAt = Date.now(); S.perm = pushable() && Notification.permission; return; }
  const izin = pushable() && Notification.permission !== S.perm; if (izin) syncPush(); // ayarlardan açıp döndü
  if (!S.me || api.demo || sheet.open || !izin && Date.now() - hiddenAt < 3e4) return;
  try { S.me = await api.me(); await render(); } catch { /* çevrimdışı: eldeki ekran kalsın */ }
});
const ASK = /^#?kosu-(\d{4}-\d\d-\d\d)$/;
async function openPage(p) {
  lap = null;
  const ask = ASK.exec(p); if (ask) { S.ask = ask[1]; p = "pano"; }
  if (p === "program") { S.prog = S.at = null; S.per = "week"; }
  if (S.me && S.me.status !== "active") { try { S.me = await api.me(); } catch (x) { console.error(x); } }
  if (location.hash === "#" + p) await render(); else location.hash = p;
}
// Onay bekleyen ekranı açıkken arada bir kendisi kontrol eder.
setInterval(async () => {
  if (S.me?.status !== "pending" || document.hidden || !api) return;
  try { const m = await api.me(); if (m?.status !== "pending") { S.me = m; await render(); if (m?.status === "active") toast("Üyeliğin onaylandı, hoş geldin!"); } } catch { /* çevrimdışı */ }
}, 30000);
// Yeni sürüm gelince, kişi bir şey yazmıyorsa sayfa kendini yeniler.
function refresh() { if (S.stale && !sheet.open && S.me) { S.stale = false; location.reload(); } }
function syncPush() { if (!api.demo && ["active", "pending"].includes(S.me?.status) && pushable() && Notification.permission === "granted" && store.get("rz5-push") !== "off") subscribe().catch(console.error); }

(async () => {
  const ask = ASK.exec(location.hash); if (ask) { S.ask = ask[1]; history.replaceState(null, "", "#pano"); }
  const live = CFG.SUPABASE_URL && CFG.SUPABASE_KEY;
  try {
    if (live && "serviceWorker" in navigator) {
      const old = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register("sw.js").then((r) => document.addEventListener("visibilitychange", () => { if (!document.hidden) r.update().catch(() => {}); }), console.error);
      navigator.serviceWorker.addEventListener("controllerchange", () => { if (old) { S.stale = true; refresh(); } });
      setInterval(refresh, 5000);
      navigator.serviceWorker.addEventListener("message", (e) => { if (["duyurular", "yonetim", "pano", "program", "etkinlikler", "yonetim-etkinlikler", "yarislar", "yonetim-dogum"].includes(e.data) || ASK.test(e.data)) { openPage(e.data); } });
    }
    api = await (await import(live ? "./api.js" : "./demo.js")).create();
    S.me = await api.me(); if (S.me?.status !== "active") await lap;
    await render(); syncPush();
  } catch (x) { console.error(x); app.innerHTML = html`<main class="auth"><div class="brand"><h1>Bağlanamadık</h1><p>${x.message || "İnternetini kontrol et."}</p></div><a class="btn" href="">Tekrar dene</a></main>`; }
})();
