// Duyuruları üyelere, yeni kayıtları yöneticilere, onayı ise onaylanan kişiye bildirir.
// Yalnızca duyuru izni olan kişi (oturumuyla) veya zamanlayıcı (gizli başlıkla) çağırabilir.
// Bildirim anahtarları ilk çağrıda burada üretilir ve sunucudan dışarı çıkmaz.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const env = (k: string) => Deno.env.get(k) ?? "";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
    const readCfg = async () => {
      const r = await db.from("push_config").select("vapid_public,vapid_private,cron_secret").single();
      if (r.error) throw r.error;
      return r.data;
    };
    let cfg = await readCfg();

    if (req.headers.get("x-cron-secret") !== cfg.cron_secret) {
      const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer /i, "");
      const user = jwt ? (await db.auth.getUser(jwt)).data.user : null;
      const p = user && (await db.from("profiles").select("role,status,perms").eq("id", user.id).maybeSingle()).data;
      if (!p || p.status !== "active" || !(p.role === "admin" || p.perms.includes("duyurular"))) return reply({ error: "Yetkin yok" }, 403);
    }

    if (!cfg.vapid_private) {
      const k = webpush.generateVAPIDKeys();
      const w = await db.from("push_config").update({ vapid_public: k.publicKey, vapid_private: k.privateKey })
        .eq("id", true).is("vapid_private", null);
      if (w.error) throw w.error;
      cfg = await readCfg();
    }
    const vapidDetails = {
      subject: "https://runnzone5.github.io/runzone5/", publicKey: cfg.vapid_public, privateKey: cfg.vapid_private,
    };

    const subs = await db.from("push_subscriptions")
      .select("endpoint,p256dh,auth,user_id,profiles!inner(status,role,perms)").eq("profiles.status", "active");
    if (subs.error) throw subs.error;

    // Tek adımda sahiplen: aynı duyuru iki kez gönderilmez.
    const now = new Date().toISOString();
    const due = await db.from("announcements").update({ notified_at: now })
      .is("notified_at", null).lte("publish_at", now).select("id,title,body");
    if (due.error) throw due.error;

    const fresh = await db.from("profiles").update({ admin_notified_at: now })
      .is("admin_notified_at", null).eq("status", "pending").select("full_name");
    if (fresh.error) throw fresh.error;

    const approved = await db.from("profiles").update({ welcome_due: false })
      .eq("welcome_due", true).eq("status", "active").select("id");
    if (approved.error) throw approved.error;

    // deno-lint-ignore no-explicit-any
    const admins = subs.data.filter((s: any) => s.profiles.role === "admin" || s.profiles.perms.includes("uyeler"));
    const jobs: { to: typeof subs.data; msg: Record<string, unknown>; ttl?: number }[] = due.data.map((a) => ({ to: subs.data, msg: { id: a.id, title: "Duyuru", body: [a.title, a.body].filter(Boolean).join("\n").slice(0, 220), page: "duyurular" } }));
    if (fresh.data.length) {
      const names = fresh.data.map((p) => p.full_name).join(", ").slice(0, 150);
      jobs.push({ to: admins, msg: { id: "uye-" + Date.now(), title: "Yeni üyelik başvurusu", body: `${names} onayını bekliyor`, page: "yonetim" } });
    }

    if (approved.data.length) {
      const ids = new Set(approved.data.map((p) => p.id));
      jobs.push({ to: subs.data.filter((s) => ids.has(s.user_id)), msg: { id: "onay", title: "Üyeliğin onaylandı", body: "Hoş geldin! Program, etkinlikler ve panon açıldı.", page: "pano" } });
    }

    // Etkinlik kayıtları: ödeme bildirimi görevliye, onay kayıtlı üyeye
    const declared = await db.from("registrations").update({ staff_due: false })
      .eq("staff_due", true).select("full_name,status,events(title)");
    if (declared.error) throw declared.error;
    if (declared.data.length) {
      // deno-lint-ignore no-explicit-any
      const staff = subs.data.filter((s: any) => s.profiles.role === "admin" || s.profiles.perms.includes("etkinlikler"));
      // deno-lint-ignore no-explicit-any
      const lines = declared.data.map((r: any) => `${r.full_name}, ${r.events.title}${r.status === "declared" ? " (ödeme yaptı)" : ""}`);
      jobs.push({ to: staff, msg: { id: "kayit-" + Date.now(), title: lines.length > 1 ? `${lines.length} etkinlik kaydı` : "Etkinlik kaydı", body: lines.join("\n").slice(0, 180), page: "yonetim-etkinlikler" } });
    }
    const paid = await db.from("registrations").update({ user_due: false })
      .eq("user_due", true).select("id,user_id,events(title)");
    if (paid.error) throw paid.error;
    // deno-lint-ignore no-explicit-any
    for (const r of paid.data as any[]) {
      jobs.push({ to: subs.data.filter((s) => s.user_id === r.user_id), msg: { id: "odeme-" + r.id, title: "Kaydın kesinleşti", body: `${r.events.title}: ödemen onaylandı, görüşmek üzere!`, page: "etkinlikler" } });
    }

    // Hatırlatmalar: program koşu günü, etkinlik bir gün önce koşu sonrası soru (saatleri 18-kosu-sorusu.sql belirler)
    const rem = await db.rpc("claim_reminders");
    if (rem.error) throw rem.error;
    // deno-lint-ignore no-explicit-any
    for (const r of rem.data as any[]) {
      const ids = new Set(r.users);
      const m = r.kind === "kosu" ? { title: r.title, body: r.body, page: `kosu-${r.day}` }
        : r.kind === "seri" ? { title: r.title, body: r.body, page: "pano" }
        : r.kind === "yaris" ? { title: r.title, body: r.body, page: "yarislar" }
        : r.kind === "dogum" ? { title: r.title, body: r.body, page: "yonetim-dogum" }
        : { title: r.kind === "program" ? "Program" : "Etkinlik", body: `${r.title}\n${r.body}`, page: r.kind === "program" ? "program" : "etkinlikler" };
      jobs.push({ to: subs.data.filter((s) => ids.has(s.user_id)), ttl: 36000, msg: { id: `${r.kind}-${r.id}-${r.day}`, ...m } });
    }

    let sent = 0, failed = 0;
    for (const { to, msg, ttl } of jobs) {
      const payload = JSON.stringify(msg);
      for (let i = 0; i < to.length; i += 50) {
        await Promise.all(to.slice(i, i + 50).map(async (s) => {
          try {
            const r = webpush.generateRequestDetails(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
              { vapidDetails, TTL: ttl ?? 86400, urgency: "high" });
            const headers = { ...r.headers } as Record<string, string>;
            delete headers["Content-Length"];
            const res = await fetch(r.endpoint, { method: "POST", headers, body: r.body, signal: AbortSignal.timeout(10000) });
            await res.body?.cancel();
            if (res.ok) sent++; else failed++;
            // Uygulamayı kaldıran cihazı listeden çıkar.
            if (res.status === 404 || res.status === 410) {
              await db.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
            }
          } catch (_) { failed++; }
        }));
      }
    }
    return reply({ announcements: due.data.length, reminders: rem.data.length, sent, failed });
  } catch (e) {
    console.error(e);
    return reply({ error: "Bildirim gönderilemedi" }, 500);
  }
});
