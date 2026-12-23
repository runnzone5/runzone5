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
