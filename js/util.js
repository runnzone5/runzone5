// Sürüm değişince sw.js içindeki CACHE ve SURUMLER.md de güncellenir.
export const VERSION = "1.16.0";
// Güvenli HTML: ${} içindeki her değer kaçışlanır; iç içe html`` ve diziler olduğu gibi kalır.
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = (v) => v instanceof Safe ? v.s : Array.isArray(v) ? v.map(esc).join("")
  : v == null || v === false ? "" : String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const html = (s, ...v) => new Safe(s.reduce((a, x, i) => a + esc(v[i - 1]) + x));

// Tarihler: günler "YYYY-MM-DD", saat dilimi her zaman İstanbul.
const TZ = "Europe/Istanbul";
export const isoDay = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
export const addDays = (day, n) => { const d = new Date(day + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const monday = (day = isoDay()) => addDays(day, -((new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7));
export const dayText = (day, o = { day: "numeric", month: "long" }) => new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", ...o }).format(new Date(day + "T00:00:00Z"));
export const when = (ts) => new Intl.DateTimeFormat("tr-TR", { timeZone: TZ, day: "numeric", month: "long", weekday: "long", hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
// Etkinlik saati 00:00 ise henüz belli değildir, yalnızca gün yazılır.
export const whenE = (ts) => { const s = when(ts); return s.endsWith("00:00") ? s.slice(0, -5).trim() : s; };
export const toInput = (ts) => ts ? isoDay(new Date(ts)) + "T" + new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(ts)) : "";
export const fromInput = (v) => v ? new Date(v + ":00+03:00").toISOString() : null;

export const num = (n) => new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 1 }).format(n);
export const parseKm = (v) => { const n = Number(String(v).trim().replace(",", ".")); return n > 0 ? n : null; };
export const DIST = { "5K": ["5K", 5], "10K": ["10K", 10], "21K": ["Yarı maraton", 21.0975], "42K": ["Maraton", 42.195] };
export const fmtTime = (s) => { const h = Math.floor(s / 3600), p = (n) => String(n).padStart(2, "0"), m = Math.floor(s / 60) % 60; return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
export const parseTime = (v) => {
  const a = String(v).trim().split(/[:.]/);
  if (a.length < 2 || a.length > 3 || a.some((x) => !/^\d{1,2}$/.test(x))) return null;
  if (a.slice(1).some((x) => +x > 59)) return null;
  return a.reduce((t, x) => t * 60 + +x, 0);
};
export const csv = (rows) => "\ufeff" + rows.map((r) => r.map((c) => {
  let s = String(c ?? ""); if (/^[=+\-@\t]/.test(s)) s = "'" + s; // Excel formül olarak çalıştırmasın
  return `"${s.replace(/"/g, '""')}"`;
}).join(";")).join("\r\n");

// Etkinlik kaydı (uygulama ve herkese açık sayfa ortak kullanır)
export const money = (n) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);
export const parsePhone = (v) => {
  let d = String(v).replace(/[\s().-]/g, "");
  if (/^00/.test(d)) d = "+" + d.slice(2);
  if (/^0?5\d{9}$/.test(d)) d = "+90" + d.replace(/^0/, "");
  else if (/^90\d{10}$/.test(d)) d = "+" + d;
  return /^\+\d{10,15}$/.test(d) ? d : null;
};
export const fmtPhone = (p) => (p || "").replace(/^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/, "0$1 $2 $3 $4");
export const parseIban = (v) => {
  const s = String(v).replace(/\s/g, "").toUpperCase();
  if (!/^TR\d{24}$/.test(s)) return null;
  let m = 0; for (const c of (s.slice(4) + "2927" + s.slice(2, 4))) m = (m * 10 + +c) % 97; // T=29, R=27
  return m === 1 ? s : null;
};
// Kişi sayısı: kaydı yapan + adı soyadı yazılan en çok 2 kişi
export const peopleFields = (price, left) => {
  const max = Math.min(3, left ?? 3);
  return html`<label>Kişi sayısı<select name="count">${[1, 2, 3].filter((n) => n <= max).map((n) => html`<option value="${n}">${n} kişi</option>`)}</select>${max < 3 && html`<small>Kontenjanda ${max} kişilik yer kaldı.</small>`}</label>
    ${[2, 3].map((n) => html`<label data-guest="${n}" hidden>${n}. kişinin adı soyadı<input name="guest${n}" maxlength="80" autocomplete="off"></label>`)}${price && html`<p class="total" aria-live="polite">Ödenecek tutar <strong>${money(price)}</strong></p>`}`;
};
export const bindPeople = (f, price) => {
  f.elements.count.onchange = () => {
    const n = +f.elements.count.value;
    f.querySelectorAll("[data-guest]").forEach((l) => { l.hidden = +l.dataset.guest > n; });
    if (price) f.querySelector(".total strong").textContent = money(price * n);
  };
};
export const readGuests = (f) => [2, 3].filter((n) => n <= +f.elements.count.value).map((n) => {
  const s = f.elements["guest" + n].value.trim().replace(/\s+/g, " ");
  if (!/^\S{2,} \S.*$/.test(s)) throw new Error(`${n}. kişinin adını ve soyadını yaz`);
  return s;
});
export const party = (r) => r.guests?.length ? html`<p><b>${r.guests.length + 1} kişi:</b> ${[r.name || r.full_name, ...r.guests].join(", ")}</p>` : "";
export const fmtIban = (s) => s.replace(/(.{4})(?=.)/g, "$1 ");
export const REG = { waiting: "Ödeme bekleniyor", declared: "Ödeme kontrol ediliyor", approved: "Kaydın kesinleşti", cancelled: "Kayıt iptal edildi" };
export const STEPS = (r) => html`<div class="status ${r.status}"><strong>${REG[r.status]}</strong><span>${{
  waiting: "Yerin ayrıldı. Kaydının kesinleşmesi için ödemeyi yapıp aşağıdaki düğmeye bas.",
  declared: "Ödeme bildirimin ulaştı. Yönetici hesabı kontrol edince burada onayı göreceksin.",
  approved: `${r.name}, görüşmek üzere!`, cancelled: "Yeniden katılmak istersen tekrar kayıt olabilirsin.",
}[r.status]}</span></div>`;
const row = (label, value, copy) => html`<div><span>${label}</span><strong>${value}</strong><button type="button" class="link" data-act="copy" data-id="${copy}" data-copy="${copy}">Kopyala</button></div>`;
export const payBox = (r) => r.iban ? html`<div class="pay">${row("Tutar", money(r.amount), String(r.amount))}${row("IBAN", fmtIban(r.iban), r.iban)}${row("Hesap adı", r.iban_name, r.iban_name)}${row("Açıklamaya yaz", `${r.ref} ${r.name}`, `${r.ref} ${r.name}`)}${r.pay_note && html`<p class="body">${r.pay_note}</p>`}</div>` : "";

// Vitrin ve pano ortak parçaları
// Açıklamadaki adresleri dokununca açılır yapar.
export const linked = (t) => (t || "").split(/((?:https?:\/\/|(?:[a-z0-9-]+\.)+(?:com|org|net|io|tr)\/)[^\s<>"]*[^\s<>".,;:!?)])/i).map((x, i) => i % 2 ? html`<a href="${/^https?:/i.test(x) ? x : "https://" + x}" target="_blank" rel="noopener">${x}</a>` : x);
// Misafir sayfasının bölümleri; kayıtlı sırada olmayan yeni bölüm sona eklenir.
export const BOLUM = { etkinlik: "Etkinlikler", antrenman: "Haftalık antrenman", avantaj: "Üye olunca", kod: "Üyelere özel indirim kodları", sponsor: "Sponsorlarımız", kunye: "RunZone5 künyesi" };
export const layoutOf = (l) => { const ok = (l || []).filter((x, i, a) => Object.hasOwn(BOLUM, x.k) && a.findIndex((y) => y.k === x.k) === i); return [...ok, ...Object.keys(BOLUM).filter((k) => !ok.some((x) => x.k === k)).map((k) => ({ k, on: true }))]; };
export const insta = html`<a class="insta" href="https://www.instagram.com/runnzone5" target="_blank" rel="noopener"><strong>Instagram'da takip et</strong><span>@runnzone5</span></a>`;
export const sponsorView = (list) => list.length ? html`<h2>Sponsorlarımız</h2><div class="sponsors">${list.map((s) => {
  const body = html`${s.logo ? html`<img src="${s.logo}" alt="${s.name}">` : html`<strong>${s.name}</strong>`}${(s.logo || s.detail) && html`<span>${s.logo ? html`<b>${s.name}</b>` : ""}${s.detail}</span>`}`;
  return s.url ? html`<a href="${s.url}" target="_blank" rel="noopener">${body}</a>` : html`<div>${body}</div>`;
})}</div>` : "";
export const lines = (t) => (t || "").split("\n").map((x) => x.trim()).filter(Boolean);
export const until = (d) => d ? `Son gün ${dayText(d)}` : "";

// Ödüller: rozetler saklanmaz, koşu kayıtlarından hesaplanır; kayıt silinirse rozet de gider.
// Hafta: 2 ayrı günde en az 2 km'lik koşu. Ayda bir hafta mola hakkı seriyi bozmaz, artırmaz da.
export const SERI = [4, 8, 12, 26, 52], AYLIK = [50, 100, 150], EN_AZ = 2;
export function awards(log, today = isoDay()) {
  const weeks = {}, months = {}, earned = [], used = new Set(), now = monday(today);
  for (const r of [...log].filter((x) => x.day <= today).sort((a, b) => a.day < b.day ? -1 : 1)) {
    const m = r.day.slice(0, 7), old = months[m] || 0, km = months[m] = Math.round((old + +r.km) * 100) / 100;
    for (const n of AYLIK) if (old < n && km >= n) earned.push({ id: `${m}:${n}`, kind: "ay", n, month: m, at: r.day });
    if (+r.km >= EN_AZ) (weeks[monday(r.day)] ??= new Set()).add(r.day);
  }
  let streak = 0, best = 0;
  for (let w = Object.keys(weeks).sort()[0]; w && w <= now; w = addDays(w, 7)) {
    const days = [...(weeks[w] || [])];
    if (days.length >= 2) {
      streak++;
      if (streak > best) { best = streak; if (SERI.includes(best)) earned.push({ id: "h" + best, kind: "hafta", n: best, at: days[1] }); }
    } else if (w < now && streak) { if (used.has(w.slice(0, 7))) streak = 0; else used.add(w.slice(0, 7)); }
  }
  return { streak, best, week: weeks[now]?.size || 0, rest: !used.has(now.slice(0, 7)), km: months[today.slice(0, 7)] || 0, earned: earned.sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0) };
}
