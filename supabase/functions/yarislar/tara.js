// Yarış takvimi kaynaklarını okur ve aynı yarışı tek kayıtta birleştirir. Ağ ve veritabanı bilmez; index.ts kullanır.
const AY = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];
const ENT = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " ", rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', ndash: "-", mdash: "-", hellip: "..." };
export const text = (h) => (h || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => { const c = parseInt(n, x ? 16 : 10); return c < 0x110000 ? String.fromCodePoint(c) : ""; }).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/\s+/g, " ").trim();
export const fold = (s) => (s || "").replace(/[İIı]/g, "i").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const link = (u) => { try { const x = new URL(text(u)); return /^https?:$/.test(x.protocol) && x.href.length <= 300 && !/[\s"<>]/.test(x.href) ? x.href : null; } catch { return null; } };
const iso = (y, m, d) => { const t = new Date(Date.UTC(+y, m - 1, +d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === +d ? t.toISOString().slice(0, 10) : null; };
const gap = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
const byName = (n) => /trail|ultra|patika|\bdag\b|dag kosu|sky|kanyon|doga|orman|cross|kir kosu|vertical/.test(fold(n)) ? "trail" : "yol";
// BÜYÜK yazılmış adları düzelt
const nice = (s) => { s = text(s).replace(/^[\s\-–•]+|[\s\-–•]+$/g, ""); const u = s.replace(/\dkm?\b/g, ""); s = s.replace(/^(\d+)\.(?=\p{L})/u, "$1. "); return u === u.toLocaleUpperCase("tr") && /\p{L}{4}/u.test(s) ? s.toLocaleLowerCase("tr").replace(/(^|[\s("'\-/]|\d\.)(\p{L})/gu, (_, a, b) => a + b.toLocaleUpperCase("tr")).replace(/(\d)k\b/gi, "$1K") : s; };
const YER = { afyon: "Afyonkarahisar", goreme: "Nevşehir", kapadokya: "Nevşehir", iznik: "Bursa", buyukcekmece: "İstanbul", silivri: "İstanbul", ayvalik: "Balıkesir", urfa: "Şanlıurfa", antep: "Gaziantep", tbc: "" };
const cityOf = (p) => { const c = nice(p.split(/[,/\-–(]/)[0]); return YER[fold(c)] ?? c; };

export function passtiming(h) {
  const out = [];
  for (const [, j] of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    let d; try { d = JSON.parse(j); } catch { continue; }
    for (const { item: e } of d["@type"] === "ItemList" ? d.itemListElement || [] : []) {
      if (e?.["@type"] !== "SportsEvent" || !/^\d{4}-\d\d-\d\d/.test(e.startDate || "")) continue;
      const s = fold(e.sport), place = nice(e.location?.name || "");
      out.push({ src: "pt", key: (e.url || "").split("/").pop(), name: nice(e.name), day: e.startDate.slice(0, 10), city: cityOf(e.location?.address?.addressLocality || place), place,
        kind: s === "yol kosusu" ? "yol" : /patika|ultra/.test(s) ? "trail" : /triatlon|bisiklet|yuzme/.test(s) ? null : byName(e.name),
        dist: text((/Mesafeler: (.*?)\.?$/.exec(e.description || "") || [])[1]), url: link(e.sameAs) || link(e.url), rank: e.sameAs ? 2 : 5, cancelled: /Cancelled/.test(e.eventStatus || "") });
    }
  }
  return out.filter((r) => r.kind && r.key);
}
export function runbo(h) {
  const out = [], cell = (r, n) => (new RegExp(`<td class="column-${n}"[^>]*>([\\s\\S]*?)</td>`).exec(r) || [])[1] || "";
  for (const [, r] of h.matchAll(/<tr class="row-\d+[^"]*">([\s\S]*?)<\/tr>/g)) {
    const ty = cell(r, 1), note = cell(r, 6), trail = /[🌳🌋]/u.test(ty);
    if (!note.includes("🇹🇷") || !(trail || ty.includes("🛣")) || /[🏊🚵🧭🚣🏋🎯🎢]/u.test(ty)) continue;
    const m = /^(\d{1,2})(?:\.(\d{1,2}))?(?:\s*-\s*(\d{1,2})\.(\d{1,2}))?\.(\d{4})/.exec(text(cell(r, 3)).replace(/\s*\.\s*/g, "."));
    if (!m || !(m[2] || m[4])) continue;
    // 27.12.2026 | 26-27.03.2027 | 25.04-02.05.2027
    const mo = +(m[2] || m[4]), last = +(m[4] || mo), day = iso(mo > last ? m[5] - 1 : m[5], mo, m[1]), name = nice(cell(r, 2)), place = text(cell(r, 4)), end = iso(m[5], last, m[3] || m[1]);
    if (!day || !name) continue;
    out.push({ src: "tr", key: fold(name) + " " + day.slice(0, 4), name, day, end, city: cityOf(place), place, kind: trail ? "trail" : "yol", dist: text(cell(r, 5)).replace(/\s*\(YENİ\)/g, ""), url: link((/href="([^"]+)"/.exec(cell(r, 2)) || [])[1]), rank: 3, cancelled: /iptal/i.test(text(note).replace(/İ/g, "I")) || /^\s*<s>/.test(cell(r, 2)), tbc: /TBC/i.test(cell(r, 3)) });
  }
  return out;
}
export const bundle = (h) => (/src="(\/assets\/index-[\w-]+\.js)"/.exec(h) || [])[1];
export function kosunezaman(js) {
  const out = [], parts = js.split(/(?=\{id:`\d+`,title:`)/).slice(1), str = (o, k) => ((new RegExp(`[,{]${k}:\`((?:\\\\.|[^\`\\\\])*)\``).exec(o) || [])[1] || "").replace(/\\(.)/g, "$1");
  for (const o of parts) {
    const head = o.slice(0, o.search(/,description(Tr)?:`/) + 1 || 6000), types = (/types:\[([^\]]*)\]/.exec(head) || [])[1] || "";
    if (!/^\w+\.RUNNING$/.test(types) || !/country:`Türkiye`/.test(head)) continue;
    const tags = ((/tags:\[([^\]]*)\]/.exec(head) || [])[1] || "").replace(/`/g, "").split(","), day = (/startDate:`(\d{4}-\d\d-\d\d)`/.exec(head) || /[,{]date:`(\d{4}-\d\d-\d\d)`/.exec(head) || [])[1], end = (/[,{](?:endDate|date):`(\d{4}-\d\d-\d\d)`/.exec(head) || [])[1]; // çok günlükte ilk gün
    const name = nice(str(head, "titleTr") || str(head, "title")), city = str(head, "city"), venue = str(head, "venue"); if (!day || !name) continue;
    const L = [...head.matchAll(/\{label:`[^`]*`,url:`([^`]+)`,type:`(\w+)`\}/g)].map((m) => ({ u: link(m[1]), t: m[2] })).filter((x) => x.u && x.t !== "instagram"), reg = L.find((x) => x.t === "registration"), web = reg || L.find((x) => x.t === "website") || L[0];
    const has = (...a) => a.some((t) => tags.includes(t));
    out.push({ src: "kn", key: str(head, "id"), name, day, end, city: cityOf(city), place: [city, venue].filter(Boolean).join(", "), kind: has("Trail", "Skyrunning") ? "trail" : has("Road") ? "yol" : has("Ultra", "Nature", "Mountain", "Forest", "Canyon") ? "trail" : byName(name),
      dist: [...new Set([...head.matchAll(/[,{]run:`([^`]+)`/g)].map((m) => m[1]))].join(", "), url: web?.u || null, rank: reg ? 0 : 1, cancelled: /[,{](?:isCancelled|cancelled|isCanceled):!0/.test(head) });
  }
  return out;
}
export function taf(h) {
  const out = [];
  for (const c of h.split(/(?=<div class="event-card)/).slice(1)) {
    const ic = (n) => text((new RegExp(`>${n}</span>([\\s\\S]*?)</span>`).exec(c) || [])[1]), d = /^(\d{1,2})(?:\s*-\s*\d{1,2})? (\S+) (\d{4})/.exec(ic("calendar_today")), m = d && AY.indexOf(fold(d[2])) + 1;
    const name = nice((/<h3[^>]*>([\s\S]*?)<\/h3>/.exec(c) || [])[1]), day = m && iso(d[3], m, d[1]), href = (/<a\s+href="([^"]+)"/.exec(c) || [])[1]; if (!day || !name) continue;
    out.push({ src: "ta", key: (href || fold(name)).replace(/^https:\/\/kosu\.taf\.org\.tr/, ""), name: name.replace(/\s*[-–]?\s*\b\d+(?:[.,]\d+)?\s*(?:k|km)\b\.?$/i, ""), day, city: cityOf(ic("location_on")), place: nice(ic("location_on")), kind: byName(name), dist: ic("straighten").toUpperCase(), url: href ? link(new URL(href, "https://kosu.taf.org.tr/").href) : null, rank: 4 });
  }
  return out;
}

const BOS = new Set("kosusu kosu maratonu maraton marathon yari half run runs race trail trails ultra ultramaratonu ultramaraton patika yol halk uluslararasi international geleneksel festivali festival the by ve and of de da k km turkiye turkey yarisi yarislari kupasi ilk".split(" "));
const IL = "adana adiyaman afyonkarahisar afyon agri aksaray amasya ankara antalya ardahan artvin aydin balikesir bartin batman bayburt bilecik bingol bitlis bolu burdur bursa canakkale cankiri corum denizli diyarbakir duzce edirne elazig erzincan erzurum eskisehir gaziantep giresun gumushane hakkari hatay igdir isparta istanbul izmir kahramanmaras karabuk karaman kars kastamonu kayseri kilis kirikkale kirklareli kirsehir kocaeli konya kutahya malatya manisa mardin mersin mugla mus nevsehir nigde ordu osmaniye rize sakarya samsun sanliurfa siirt sinop sirnak sivas tekirdag tokat trabzon tunceli usak van yalova yozgat zonguldak".split(" ");
const BIG = new Set(["istanbul", "ankara", "izmir"]);
const ES = { ephesus: "efes", cappadocia: "kapadokya", ceyrek: "quarter", winter: "kis", night: "gece", canyon: "kanyon" };
export const tokens = (r) => fold(r.name).split(" ").map((t) => ES[t] || t).filter((t) => t.length > 1 && !BOS.has(t) && !IL.includes(t) && !/^\d+(k|km|nci|inci|uncu|th|a)?$/.test(t));
const dice = (a, b) => { a = a.replace(/ /g, ""); b = b.replace(/ /g, ""); if (a.length < 3 || b.length < 3) return 0; const g = (s) => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const k = s.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; }, x = g(a), y = g(b); let n = 0; for (const [k, v] of x) n += Math.min(v, y.get(k) || 0); return 2 * n / (a.length + b.length - 2); };
const long = (r) => /yari|half/.test(fold(r.name)) ? "yari" : /maraton|marathon/.test(fold(r.name)) ? "maraton" : "";
// Aynı yarış mı? days: izin verilen gün farkı
export function same(a, b, days = 1) {
  if (gap(a.day, b.day) > days) return false;
  const ca = fold(a.city), cb = fold(b.city), il = (c) => IL.includes(c); if (ca && cb && ca !== cb && il(ca) && il(cb)) return false;
  const x = tokens(a), y = tokens(b), one = ca && ca === cb, na = fold(a.name).replace(/ /g, ""), nb = fold(b.name).replace(/ /g, ""), l = long(a);
  // "N Kolay İstanbul Yarı Maratonu" = "22. İstanbul Yarı Maratonu"
  if (l && l === long(b)) { const p = l === "yari" ? "yarimaratonu" : "maratonu"; if (IL.some((c) => na.includes(c + p) && nb.includes(c + p))) return true; if (one && a.day === b.day && a.kind === b.kind && !BIG.has(ca)) return true; }
  if (a.day === b.day && Math.min(na.length, nb.length) > 7 && (na.startsWith(nb) || nb.startsWith(na))) return true;
  if (!x.length && !y.length) return one || dice(fold(a.name), fold(b.name)) > .7;
  if (!x.length || !y.length) return one && a.day === b.day && !BIG.has(ca) && (a.kind === b.kind || long(a) === long(b)) ;
  const hit = x.filter((t) => y.some((u) => u === t || (t.length > 4 && u.length > 4 && (u.startsWith(t) || t.startsWith(u))))).length / Math.min(x.length, y.length);
  return hit >= .6 || (hit >= .5 && one && !BIG.has(ca)) || dice(x.join(" "), y.join(" ")) >= .55 || (one && !BIG.has(ca) && a.day === b.day && dice(fold(a.name), fold(b.name)) >= .6);
}
const ORD = { rz: 0, tr: 1, kn: 2, pt: 3, ta: 4 };
// Kaynakları birleştir: grubun her üyesi aynı yarışın bir kaynaktaki hâli
export function merge(list) {
  const groups = [];
  for (const r of [...list].sort((a, b) => ORD[a.src] - ORD[b.src])) {
    const fit = groups.filter((q) => q.some((x) => same(x, r))), g = fit.find((q) => q.some((x) => x.day === r.day)) || fit[0];
    if (g) g.push(r); else groups.push([r]);
  }
  const out = groups.map((g) => {
    const first = (f) => g.map(f).find(Boolean), src = {}, vote = { yol: 0, trail: 0 };
    for (const r of g) { (src[r.src] ??= []).push(r.key); if (r.src !== "rz") vote[r.kind] += r.src === "tr" || r.src === "pt" ? 1.1 : 1; }
    const days = {}; g.forEach((r) => { days[r.day] = (days[r.day] || 0) + (r.src === "rz" ? 9 : r.src === "ta" ? .4 : 1); });
    const d = ["tr", "kn", "pt"].map((s) => g.find((r) => r.src === s && r.dist)?.dist).find(Boolean) || [...new Set(g.map((r) => r.dist).filter(Boolean))].join(", ");
    const day = Object.entries(days).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0], end = g.map((r) => r.end || r.day).filter((x) => x > day && gap(x, day) <= 9).sort().pop() || null;
    return { name: g[0].name.slice(0, 120), day, end_day: end, city: first((r) => r.city) || "", place: (first((r) => r.src !== "rz" && r.place) || first((r) => r.place) || "").slice(0, 120), kind: vote.yol + vote.trail ? (vote.trail > vote.yol ? "trail" : "yol") : g[0].kind,
      dist: /^(sorunuz|tbc)$/i.test(d.trim()) ? "" : d.replace(/;/g, ", ").slice(0, 160), url: [...g].filter((r) => r.url).sort((a, b) => a.rank - b.rank)[0]?.url || null, cancelled: g.some((r) => r.cancelled) && !g.some((r) => r.src === "rz"), tbc: !!g.find((r) => r.src === "tr")?.tbc && !g.some((r) => ["rz", "kn", "pt"].includes(r.src)), src };
  });
  // Aynı kaynak aynı adı iki ayrı tarihe yazmışsa tarih kesin değildir
  for (const a of out) if (out.some((b) => b !== a && b.day !== a.day && fold(b.name) === fold(a.name) && Object.keys(a.src).join() === Object.keys(b.src).join())) a.tbc = true;
  return out;
}
export const clubKind = byName;
export const clubCity = (n) => { const t = fold(n).split(" "), y = t.find((x) => YER[x]); return y ? YER[y] : t.some((x) => IL.includes(x)) ? text(n).split(" ").find((w) => IL.includes(fold(w))) || "" : ""; };
// Pist, salon ve kros şampiyonaları halka açık yarış değil
export const wanted = (r) => !/salon|\bpist\b|\bkros\b|mesafeler kupasi/.test(fold(r.name));
