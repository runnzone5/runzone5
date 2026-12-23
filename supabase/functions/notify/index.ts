// Zamanı gelmiş ve henüz bildirilmemiş duyuruları gönderir.
// Yalnızca yönetici (oturumuyla) veya zamanlayıcı (gizli başlıkla) çağırabilir.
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
      const p = user && (await db.from("profiles").select("role,status").eq("id", user.id).maybeSingle()).data;
      if (!p || p.role !== "admin" || p.status !== "active") return reply({ error: "Yetkin yok" }, 403);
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
      .select("endpoint,p256dh,auth,profiles!inner(status)").eq("profiles.status", "active");
    if (subs.error) throw subs.error;

    // Tek adımda sahiplen: aynı duyuru iki kez gönderilmez.
    const now = new Date().toISOString();
    const due = await db.from("announcements").update({ notified_at: now })
      .is("notified_at", null).lte("publish_at", now).select("id,title,body");
    if (due.error) throw due.error;

    let sent = 0, failed = 0;
    for (const a of due.data) {
      const payload = JSON.stringify({ id: a.id, title: a.title, body: a.body.slice(0, 180) });
      for (let i = 0; i < subs.data.length; i += 50) {
        await Promise.all(subs.data.slice(i, i + 50).map(async (s) => {
          try {
            const r = webpush.generateRequestDetails(
              { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
              { vapidDetails, TTL: 86400, urgency: "high" });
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
    return reply({ announcements: due.data.length, sent, failed });
  } catch (e) {
    console.error(e);
    return reply({ error: "Bildirim gönderilemedi" }, 500);
  }
});
