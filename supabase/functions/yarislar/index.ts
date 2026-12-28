// Yarış takvimi taraması: her sabah 07.00'de zamanlayıcı, ayrıca Yönetim'deki "Şimdi tara" çağırır.
// Aynı yarışı tekrar eklemez; bir kaynak okunamazsa o kaynaktaki yarışlara dokunmaz.
import { createClient } from "npm:@supabase/supabase-js@2";
import { bundle, clubCity, clubKind, kosunezaman, merge, passtiming, runbo, same, taf, wanted } from "./tara.js";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const reply = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const env = (k: string) => Deno.env.get(k) ?? "";
const get = async (u: string) => {
  const r = await fetch(u, { headers: { "User-Agent": "RunZone5-YarisTakvimi/1.0 (+https://runnzone5.github.io/runzone5/yarislar.html)" }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  return await r.text();
};
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
const SITES: Record<string, () => Promise<Row[]>> = {
  pt: async () => passtiming(await get("https://www.passtiming.org/yarisma-takvimi")),
  ta: async () => taf(await get("https://kosu.taf.org.tr/")),
  tr: async () => runbo(await get("https://teamrunbo.com/yaristakvimimiz/")),
  kn: async () => {
    const home = "https://kosunezaman.com", js = bundle(await get(home + "/"));
    if (!js) throw new Error("Liste dosyası bulunamadı");
    return kosunezaman(await get(home + js));
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
    // deno-lint-ignore no-explicit-any
    const ok = (r: any) => { if (r.error) throw r.error; return r.data; };
    const cron = req.headers.get("x-cron-secret");
    if (!cron || cron !== ok(await db.from("push_config").select("cron_secret").single()).cron_secret) {
      const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
      const user = jwt ? (await db.auth.getUser(jwt)).data.user : null;
      const p = user && ok(await db.from("profiles").select("role,status,perms").eq("id", user.id).maybeSingle());
      if (!p || p.status !== "active" || !(p.role === "admin" || p.perms.includes("program"))) return reply({ error: "Yetkin yok" }, 403);
      const last = ok(await db.from("race_scans").select("at").order("id", { ascending: false }).limit(1))[0];
      if (last && Date.now() - Date.parse(last.at) < 6e5) return reply({ error: "Az önce tarandı. 10 dakika sonra tekrar dene." }, 429);
    }
    const dry = new URL(req.url).searchParams.has("dry");
    const today = new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10);
    const report: Row = {}, found: Row[] = [];
    await Promise.all(Object.entries(SITES).map(async ([k, f]) => {
      try {
        const l = (await f()).filter((r) => r.day >= today && wanted(r));
        if (!l.length) throw new Error("Yarış bulunamadı");
        report[k] = { n: l.length }; found.push(...l);
      } catch (e) { console.error(k, e); report[k] = { error: String((e as Error).message ?? e).slice(0, 120) }; }
    }));
    const club: Row[] = ok(await db.from("races").select("id,name,day,place,url").gte("day", today));
    found.push(...club.map((c) => ({ src: "rz", key: String(c.id), name: c.name, day: c.day, city: clubCity(c.name), place: c.place, kind: clubKind(c.name), dist: "", url: c.url, rank: 0 })));
    const list: Row[] = merge(found as never[]).sort((a: Row, b: Row) => a.day < b.day ? -1 : 1);
    if (dry) return reply({ report, n: list.length, list });

    const old: Row[] = ok(await db.from("race_calendar").select("*").gte("day", new Date(Date.parse(today) - 60 * 864e5).toISOString().slice(0, 10)).limit(3000));
    const first = !ok(await db.from("race_scans").select("id").limit(1)).length, used = new Set<number>(), fresh: Row[] = [], ups: Row[] = [];
    // Aynı kaynaktaki aynı kayıt, yoksa benzer ad + yakın tarih
    const keyed = (a: Row, b: Row) => Object.keys(a.src).some((s) => (b.src[s] ?? []).some((k: string) => a.src[s].includes(k)));
    const open = (fn: (o: Row) => boolean) => old.find((o) => !used.has(o.id) && fn(o));
    const pair = list.map((r) => { const o = open((o) => keyed(r, o)); if (o) used.add(o.id); return o; });
    list.forEach((r, i) => {
      let o = pair[i]; if (!o) { o = open((o) => same(r as never, o as never)); if (o) used.add(o.id); }
      // Bugün okunamayan kaynağın eski anahtarını koru
      const src = { ...r.src }; if (o) for (const s of Object.keys(o.src)) if (report[s]?.error && !src[s]) src[s] = o.src[s];
      const row = { ...r, src, club_id: r.src.rz ? +r.src.rz[0] : null, active: true, seen_on: today };
      if (o) ups.push({ ...o, ...row }); else if (!r.cancelled) fresh.push({ ...row, fresh_on: first ? null : today });
    });
    const bad = Object.keys(report).filter((k) => report[k].error);
    // Kaynaklarından kalkan yarış 3 gün görünmezse listeden düşer (seçenler görmeye devam eder)
    const limit = new Date(Date.parse(today) - 3 * 864e5).toISOString().slice(0, 10);
    const gone = old.filter((o) => !used.has(o.id) && o.active && o.seen_on < limit && !Object.keys(o.src).some((s) => bad.includes(s))).map((o) => o.id);
    if (ups.length) ok(await db.from("race_calendar").upsert(ups));
    if (fresh.length) ok(await db.from("race_calendar").insert(fresh));
    if (gone.length) ok(await db.from("race_calendar").update({ active: false }).in("id", gone));
    const news = fresh.filter((r) => !r.src.rz);
    ok(await db.from("race_scans").insert({ found: list.length, added: first ? 0 : news.length, names: first ? "" : news.map((r) => r.name).join(", ").slice(0, 400), report }));
    return reply({ found: list.length, added: first ? 0 : news.length, removed: gone.length, report });
  } catch (e) {
    console.error(e);
    return reply({ error: "Tarama yapılamadı" }, 500);
  }
});
