// Sürüm değişince sw.js içindeki CACHE ve SURUMLER.md de güncellenir.
export const VERSION = "1.30.0";
export const HAK = "© 2026 RunZone5 · Emre Savaş\nTüm hakları saklıdır.";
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
export const BOLUM = { etkinlik: "Etkinlikler", antrenman: "Haftalık antrenman", avantaj: "Üye olunca", kod: "Üyelere özel indirim kodları", sponsor: "Sponsorlarımız", kunye: "RunZone5 künyesi", takip: "Bizi takip et" };
export const layoutOf = (l) => { const ok = (l || []).filter((x, i, a) => Object.hasOwn(BOLUM, x.k) && a.findIndex((y) => y.k === x.k) === i); return [...ok, ...Object.keys(BOLUM).filter((k) => !ok.some((x) => x.k === k)).map((k) => ({ k, on: true }))]; };
export const insta = html`<a class="insta" href="https://www.instagram.com/runnzone5" target="_blank" rel="noopener"><strong>Instagram'da takip et</strong><span>@runnzone5</span></a>`;
// Sosyal medya: logolar simple-icons'tan, adresler veritabanından (Yönetim > Tanıtım > Sosyal medya)
export const SOSYAL = {
  instagram: ["Instagram", "#ff0069", "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"],
  strava: ["Strava", "#fc4c02", "M15.387 17.944l-2.089-4.116h-3.065L15.387 24l5.15-10.172h-3.066m-7.008-5.599l2.836 5.598h4.172L10.463 0l-7 13.828h4.169"],
  garmin: ["Garmin Connect", "currentColor", "M6.265 12.024a.289.289 0 0 0-.236-.146h-.182a.289.289 0 0 0-.234.146l-1.449 3.025c-.041.079.004.138.094.138h.335c.132 0 .193-.061.228-.134.037-.073.116-.234.13-.266.02-.045.083-.071.175-.071h1.559c.089 0 .148.016.175.071.018.035.098.179.136.256a.24.24 0 0 0 .234.142h.486c.089 0 .13-.069.098-.132-.034-.061-1.549-3.029-1.549-3.029zm-.914 2.224c-.089 0-.132-.067-.094-.148l.571-1.222c.039-.081.1-.081.136 0l.555 1.222c.037.081-.006.148-.096.148H5.351zm12.105-2.201v3.001c0 .083.073.138.163.138h.396c.089 0 .163-.057.163-.146v-2.998c0-.089-.059-.163-.148-.163h-.411c-.09-.001-.163.054-.163.168zm-6.631 1.88c-.051-.073-.022-.154.063-.181 0 0 .342-.102.506-.25.165-.146.246-.36.246-.636a1 1 0 0 0-.096-.457.787.787 0 0 0-.27-.303 1.276 1.276 0 0 0-.423-.171c-.165-.035-.386-.047-.386-.047a8.81 8.81 0 0 0-.325-.008H8.495a.164.164 0 0 0-.163.163v2.998c0 .089.073.146.163.146h.388c.089 0 .163-.057.163-.146v-1.193s.002 0 .002-.002l.738-.002c.089 0 .205.061.258.134l.766 1.077c.071.096.138.132.228.132h.508c.089 0 .104-.085.073-.128-.032-.038-.794-1.126-.794-1.126zm-.311-.61a1.57 1.57 0 0 1-.213.028 8.807 8.807 0 0 1-.325.006h-.763a.164.164 0 0 1-.163-.163v-.608c0-.089.073-.163.163-.163h.762c.089 0 .236.004.325.006 0 0 .114.004.213.028a.629.629 0 0 1 .24.098.358.358 0 0 1 .126.148.473.473 0 0 1 0 .374.352.352 0 0 1-.126.148.617.617 0 0 1-.239.098zm11.803-1.439c-.089 0-.163.059-.163.146v1.919c0 .089-.051.11-.114.047l-1.921-1.992a.376.376 0 0 0-.276-.118h-.362c-.114 0-.163.061-.163.122v3.068c0 .061.059.12.148.12h.362c.089 0 .152-.049.152-.132l.002-2.021c0-.089.051-.11.114-.045l2.004 2.082a.36.36 0 0 0 .279.116h.272a.164.164 0 0 0 .163-.163v-2.986a.164.164 0 0 0-.163-.163h-.334zm-7.835 1.87c-.043.079-.116.077-.159 0l-.939-1.724a.262.262 0 0 0-.236-.146h-.51a.164.164 0 0 0-.163.163v2.996c0 .089.059.15.163.15h.317c.089 0 .154-.057.154-.142 0-.041.002-2.179.004-2.179.004 0 1.173 2.177 1.173 2.177a.105.105 0 0 0 .189 0s1.179-2.173 1.181-2.173c.004 0 .002 2.11.002 2.173 0 .087.069.142.159.142h.364c.089 0 .163-.045.163-.163V12.04a.164.164 0 0 0-.163-.163h-.488a.265.265 0 0 0-.244.142l-.967 1.729zM0 13.529c0 1.616 1.653 1.697 1.984 1.697 1.098 0 1.561-.297 1.58-.309a.29.29 0 0 0 .152-.264v-1.116a.186.186 0 0 0-.187-.187H2.151c-.104 0-.171.083-.171.187v.116c0 .104.067.187.171.187h.797a.14.14 0 0 1 .14.14v.52c-.157.065-.874.274-1.451.136-.836-.199-.901-.89-.901-1.096 0-.173.053-1.043 1.079-1.13.831-.071 1.378.264 1.384.268.098.051.199.014.254-.089l.104-.209c.043-.085.028-.175-.077-.246-.006-.004-.59-.319-1.494-.319C.055 11.813 0 13.354 0 13.529zm22.134-2.478h-2.165c-.079 0-.148-.039-.187-.108s-.039-.146 0-.215l1.084-1.874a.21.21 0 0 1 .187-.108.21.21 0 0 1 .187.108l1.084 1.874a.203.203 0 0 1 0 .215.22.22 0 0 1-.19.108zm1.488 3.447c.207 0 .378.169.378.378a.379.379 0 0 1-.378.378.379.379 0 0 1-.378-.378.38.38 0 0 1 .378-.378zm.002.7c.173 0 .305-.14.305-.321s-.13-.321-.305-.321-.307.14-.307.321c0 .18.13.321.307.321zm-.146-.543h.169c.102 0 .152.041.152.124 0 .071-.045.122-.114.122l.126.195h-.077l-.124-.195h-.061v.195h-.073v-.441h.002zm.073.189h.085c.055 0 .091-.012.091-.069 0-.051-.045-.065-.091-.065h-.085v.134z"],
  tiktok: ["TikTok", "currentColor", "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"],
  whatsapp: ["Sohbet grubu", "#25d366", "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"],
};
export const socialView = (list) => { const l = Object.keys(SOSYAL).map((k) => (list || []).find((x) => x.kind === k)).filter(Boolean); return l.length ? html`<h2>Bizi takip et</h2><div class="social">${l.map(({ kind, url }) => { const [ad, renk, d] = SOSYAL[kind], g = kind === "garmin"; return html`<a class="${kind}" href="${url}" target="_blank" rel="noopener" aria-label="${ad}"><svg viewBox="${g ? "0 8.6 24 6.8" : "0 0 24 24"}" fill="${renk}" aria-hidden="true"><path d="${d}"/></svg><strong>${g ? "Connect" : ad}</strong></a>`; })}</div>` : ""; };
export const sponsorView = (list) => list.length ? html`<h2>Sponsorlarımız</h2><div class="sponsors">${list.map((s) => {
  const body = html`${s.logo ? html`<img src="${s.logo}" alt="${s.name}">` : html`<strong>${s.name}</strong>`}${(s.logo || s.detail) && html`<span>${s.logo ? html`<b>${s.name}</b>` : ""}${s.detail}</span>`}`;
  return s.url ? html`<a href="${s.url}" target="_blank" rel="noopener">${body}</a>` : html`<div>${body}</div>`;
})}</div>` : "";
export const lines = (t) => (t || "").split("\n").map((x) => x.trim()).filter(Boolean);
export const until = (d) => d ? `Son gün ${dayText(d, { day: "numeric", month: "long", ...(d.slice(0, 4) !== isoDay().slice(0, 4) && { year: "numeric" }) })}` : "";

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

// Yarış takvimi: uygulama ve herkese açık yarislar.html ortak kullanır
export const KAYNAK = { tr: ["Team Runbo", "https://teamrunbo.com/yaristakvimimiz/"], kn: ["Koşu Ne Zaman", "https://kosunezaman.com/"], pt: ["Passtiming", "https://www.passtiming.org/yarisma-takvimi"], ta: ["TAF Koşu", "https://kosu.taf.org.tr/"] };
export const daysLeft = (d) => Math.round((new Date(d) - new Date(isoDay())) / 864e5);
export const raceDays = (r, { weekday, ...o } = {}) => !r.end_day ? dayText(r.day, Object.keys(o).length ? { ...o, ...(weekday && { weekday }) } : undefined) : r.end_day.slice(0, 7) === r.day.slice(0, 7) ? `${+r.day.slice(8)}-${dayText(r.end_day, Object.keys(o).length ? o : undefined)}` : `${dayText(r.day)} - ${dayText(r.end_day, Object.keys(o).length ? o : undefined)}`;
export const isNew = (r) => !!r.fresh_on && r.fresh_on > addDays(isoDay(), -7);
export const raceTags = (r) => html`${r.cancelled && html`<em class="tag iptal">İptal</em>`}${r.club_id && html`<em class="tag declared">Grup yarışı</em>`}${isNew(r) && html`<em class="tag yeni">Yeni</em>`}${r.tbc && html`<em class="tag">Tarih kesin değil</em>`}`;
export const raceKey = (r) => `${r.name} ${r.city} ${r.place} ${r.dist}`.toLocaleLowerCase("tr");
// Aylara bölünmüş liste; row her yarışın satırını verir
export const byMonth = (list, row) => [...new Set(list.map((r) => r.day.slice(0, 7)))].map((m) => html`<section class="aylik"><h3 class="ay">${dayText(m + "-01", { month: "long", year: "numeric" })}</h3><ul class="yarislar">${list.filter((r) => r.day.startsWith(m)).map((r) => html`<li data-s="${raceKey(r)}" data-c="${r.city}"><time datetime="${r.day}"><b>${+r.day.slice(8)}${r.end_day ? html`<small>-${+r.end_day.slice(8)}</small>` : ""}</b>${dayText(r.day, { weekday: "short" })}</time>${row(r)}</li>`)}</ul></section>`);
export const cityList = (list) => { const n = {}; list.forEach((r) => { if (r.city) n[r.city] = (n[r.city] || 0) + 1; }); return Object.entries(n).sort((a, b) => a[0].localeCompare(b[0], "tr")); };
// Arama ve şehir süzgeci: listeyi yeniden çizmeden gizler
export const filterRaces = (root, q, city) => {
  q = q.trim().toLocaleLowerCase("tr"); let n = 0;
  root.querySelectorAll(".aylik li").forEach((l) => { l.hidden = !l.dataset.s.includes(q) || (!!city && l.dataset.c !== city); if (!l.hidden) n++; });
  root.querySelectorAll(".aylik").forEach((s) => { s.hidden = !s.querySelector("li:not([hidden])"); });
  const e = root.querySelector(".yok-yaris"); if (e) e.hidden = n > 0;
};
export const raceFilter = (list, q, city) => html`<div class="suz"><label class="search">Yarış ara<input id="yq" type="search" value="${q}" placeholder="Ad, şehir veya mesafe"></label><label>Şehir<select id="yc"><option value="">Hepsi</option>${cityList(list).map(([c, n]) => html`<option value="${c}" ${c === city ? html`selected` : ""}>${c} (${n})</option>`)}</select></label></div>`;
