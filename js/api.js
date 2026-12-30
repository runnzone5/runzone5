// Supabase veri katmanı. demo.js aynı işlevleri örnek veriyle sunar.
import { isoDay } from "./util.js";
const C = window.APP_CONFIG || {};
const TR = [
  [/session.*(not found|missing)/i, "Oturumun kapanmış, yeniden giriş yap"],
  [/invalid login/i, "E-posta veya şifre hatalı"], [/database error saving/i, "Bu telefon zaten kayıtlı. Hesabın varsa giriş yap"], [/already registered/i, "Bu e-posta zaten kayıtlı"],
  [/password.*(least|weak|short)/i, "Şifre en az 8 karakter olmalı"], [/same.*password|different from the old/i, "Yeni şifre eskisinden farklı olmalı"],
  [/not confirmed/i, "E-posta henüz doğrulanmamış"], [/expired|invalid.*token/i, "Kod hatalı veya süresi dolmuş"],
  [/rate limit|security purposes/i, "Çok sık denendi, biraz sonra tekrar dene"], [/invalid.*email|email.*invalid/i, "E-posta adresi geçersiz"],
  [/fetch|network|load failed/i, "Bağlantı kurulamadı, internetini kontrol et"], [/row-level|permission/i, "Bu işlem için yetkin yok"],
  [/check constraint|numeric field/i, "Girilen değer uygun aralıkta değil"],
];
let spon = null; // sponsor listesi: { at, list }
const ok = (r) => {
  if (!r.error) return r.data;
  const m = r.error.message || "";
  console.error(r.error);
  throw new Error(r.error.code === "P0001" ? m : (TR.find(([k]) => k.test(m)) || [0, "Bir sorun oldu, tekrar dene"])[1]);
};

export async function create() {
  await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "vendor/supabase.js"; s.onload = res; s.onerror = rej; document.head.append(s); });
  const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { auth: { detectSessionInUrl: false } });
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id;
  const save = (t) => async ({ id, ...o }) => ok(await (id ? sb.from(t).update(o).eq("id", id) : sb.from(t).insert(o)));
  const del = (t) => async (id) => ok(await sb.from(t).delete().eq("id", id));

  return {
    async me() {
      const id = await uid(); if (!id) return null;
      const p = ok(await sb.from("profiles").select("*").eq("id", id).maybeSingle());
      // Şifre sıfırlanınca eski oturumlar sunucuda kapanır; cihazda kalan oturumla devam edilmesin.
      if (p?.must_change_password) {
        const { error } = await sb.auth.getUser();
        if (error && (error.name === "AuthSessionMissingError" || [401, 403].includes(error.status))) { await sb.auth.signOut({ scope: "local" }); return null; }
        if (error) ok({ error });
      }
      return p;
    },
    async signUp(full_name, phone, email, password) { const d = ok(await sb.auth.signUp({ email, password, options: { data: { full_name, phone } } })); if (!d.session) throw new Error("Kayıt alındı. E-postana gelen bağlantıyla doğrula, sonra giriş yap"); },
    async signIn(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut({ scope: "local" }); },
    async changePassword(password) { ok(await sb.auth.updateUser({ password })); ok(await sb.rpc("password_changed")); },
    setPhone: async (phone) => ok(await sb.rpc("set_my_phone", { p_phone: phone })),

    sessions: async (from, to) => ok(await sb.from("sessions").select("*").gte("day", from).lte("day", to).order("day").order("start_time")),
    saveSession: save("sessions"), delSession: del("sessions"),
    addSessions: async (list) => ok(await sb.from("sessions").insert(list)),
    // Yarış takvimi: yaklaşanlar + üyenin seçtikleri (listeden kalksa bile)
    calendar: async () => {
      const [a, p] = await Promise.all([sb.from("race_calendar").select("*").eq("active", true).gte("day", isoDay()).order("day").order("name").limit(1000), sb.from("race_picks").select("registered,race:race_calendar(*)")]);
      const picks = ok(p).filter((x) => x.race?.day >= isoDay()), list = ok(a);
      picks.forEach(({ race, registered }) => { const r = list.find((x) => x.id === race.id); if (r) Object.assign(r, { picked: true, registered }); else list.push({ ...race, picked: true, registered }); });
      return list.sort((x, y) => x.day < y.day ? -1 : x.day > y.day ? 1 : 0);
    },
    myRaces: async () => ok(await sb.from("race_picks").select("registered,race:race_calendar(*)")).filter((x) => x.race?.day >= isoDay()).map((x) => ({ ...x.race, picked: true, registered: x.registered })).sort((a, b) => a.day < b.day ? -1 : 1),
    setPick: async (race_id, registered) => ok(await (registered == null ? sb.from("race_picks").delete().eq("race_id", race_id) : sb.from("race_picks").upsert({ race_id, registered }))),
    lastScan: async () => ok(await sb.from("race_scans").select("*").order("id", { ascending: false }).limit(1))[0],
    scanRaces: async () => {
      const { data, error } = await sb.functions.invoke("yarislar", { body: {} });
      if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || "Tarama yapılamadı, tekrar dene");
      return data;
    },
    races: async () => ok(await sb.from("races").select("*").order("day").order("id")),
    saveRace: save("races"), delRace: del("races"),

    announcements: async () => ok(await sb.from("announcements").select("*").order("publish_at", { ascending: false }).limit(100)),
    saveAnnouncement: save("announcements"), delAnnouncement: del("announcements"),
    async notify() { const r = await sb.functions.invoke("notify"); if (r.error) { console.error(r.error); return null; } return r.data; },

    events: async () => ok(await sb.rpc("list_events")),
    saveEvent: save("events"), delEvent: del("events"),
    joinEvent: async (id) => ok(await sb.rpc("join_event", { p_event: id })),
    leaveEvent: async (id, user) => ok(await sb.from("event_participants").delete().eq("event_id", id).eq("user_id", user || await uid())),
    register: async (code, r) => ok(await sb.rpc("register_event", { p_code: code, p_name: r.name, p_phone: r.phone, p_email: r.email, p_consent: true, p_guests: r.guests })),
    registration: async (token) => ok(await sb.rpc("registration_status", { p_token: token })),
    declarePayment: async (token) => ok(await sb.rpc("declare_payment", { p_token: token })),
    cancelRegistration: async (token) => ok(await sb.rpc("cancel_registration", { p_token: token })),
    registrations: async (id) => ok(await sb.from("registrations").select("id,full_name,guests,phone,email,amount,status,token,created_at,user_id").eq("event_id", id).order("id")),
    setRegistration: async (id, status) => ok(await sb.rpc("staff_set_registration", { p_id: id, p_status: status })),
    delRegistration: del("registrations"),
    eventSheet: async () => ok(await sb.rpc("staff_event_sheet")),
    participants: async (id) => ok(await sb.from("event_participants").select("user_id,joined_at,profiles(full_name,email,group_name)").eq("event_id", id).order("joined_at"))
      .map((p) => ({ user_id: p.user_id, joined_at: p.joined_at, ...p.profiles })),

    async board(id, from) {
      const [runs, goals, bests, log] = await Promise.all([
        sb.from("runs").select("*").eq("user_id", id).gte("day", from).order("day", { ascending: false }).order("id", { ascending: false }),
        sb.from("goals").select("*").eq("user_id", id), sb.from("bests").select("*").eq("user_id", id),
        sb.from("runs").select("day,km").eq("user_id", id).order("day", { ascending: false }).limit(1000)]); // ödüller için bütün koşular
      return { runs: ok(runs).map((r) => ({ ...r, km: +r.km })), goals: ok(goals), bests: ok(bests), log: ok(log) };
    },
    saveRun: save("runs"), delRun: del("runs"),
    saveBest: async (b) => ok(await sb.from("bests").upsert(b)),
    delBest: async (user, distance) => ok(await sb.from("bests").delete().eq("user_id", user).eq("distance", distance)),
    setGoal: async (users, period, km) => ok(await (km
      ? sb.from("goals").upsert(users.map((user_id) => ({ user_id, period, km })))
      : sb.from("goals").delete().in("user_id", users).eq("period", period))),

    info: async () => {
      // Logolar ağır: 10 dakikada bir indirilir, Pano her çizildiğinde değil.
      if (!spon || Date.now() - spon.at > 6e5) spon = { at: Date.now(), list: ok(await sb.from("sponsors").select("*").order("sort").order("id")) };
      const [a, c, l] = await Promise.all([sb.from("site_info").select("*").maybeSingle(), sb.from("race_codes").select("*").order("valid_until").order("id"), sb.from("social_links").select("*")]);
      return { about: "", ...ok(a), sponsors: spon.list, codes: ok(c), links: ok(l) };
    },
    saveAbout: async (about) => ok(await sb.from("site_info").update({ about }).eq("id", true)),
    saveInfo: async (v) => ok(await sb.from("site_info").update(v).eq("id", true)),
    saveLinks: async (list) => {
      const on = list.filter((x) => x.url), off = list.filter((x) => !x.url).map((x) => x.kind);
      if (on.length) ok(await sb.from("social_links").upsert(on));
      if (off.length) ok(await sb.from("social_links").delete().in("kind", off));
    },
    saveCode: save("race_codes"), delCode: del("race_codes"),
    saveSponsor: (v) => { spon = null; return save("sponsors")(v); }, delSponsor: (v) => { spon = null; return del("sponsors")(v); },

    going: async (from, to) => ok(await sb.rpc("list_going", { p_from: from, p_to: to })), setGoing: async (id, on) => ok(await sb.rpc("set_going", { p_session: id, p_on: on })),
    roll: async (id) => ok(await sb.rpc("roll", { p_session: id })), setCame: async (id, user, on) => ok(await sb.rpc("set_came", { p_session: id, p_user: user, p_on: on })),
    absentees: async () => ok(await sb.rpc("absentees")),
    todos: async () => { const [a, b] = await Promise.all([sb.from("todos").select("*").is("done_at", null).order("id"), sb.from("todos").select("*").not("done_at", "is", null).order("done_at", { ascending: false }).limit(30)]); return [...ok(a), ...ok(b)]; },
    saveTodo: save("todos"), delTodo: del("todos"),
    birthdays: async () => ok(await sb.from("birthdays").select("id,name,born")), saveBirthday: save("birthdays"), delBirthday: del("birthdays"),
    pushMembers: async () => ok(await sb.rpc("push_members")),
    members: async () => ok(await sb.from("profiles").select("*,goals(period,km)").order("full_name")),
    updateMember: async (m) => ok(await sb.rpc("admin_update_member", { p_id: m.id, p_name: m.full_name, p_status: m.status, p_group: m.group_name || "" })),
    setRole: async (id, title, perms) => ok(await sb.rpc("admin_set_role", { p_id: id, p_title: title, p_perms: perms })),
    groups: async () => ok(await sb.rpc("list_groups")),
    delMember: async (id) => ok(await sb.rpc("delete_member", { p_id: id })),
    resetPassword: async (id) => ok(await sb.rpc("admin_reset_password", { p_id: id })),
    requestExport: async () => ok(await sb.rpc("admin_request_export")),
    exportStatus: async () => ok(await sb.rpc("admin_export_status")),
    newExportKey: async () => ok(await sb.rpc("admin_new_export_key")),
    kmTotals: async (week, month) => ok(await sb.rpc("km_totals", { p_week: week, p_month: month })),

    savePush: async (s) => ok(await sb.rpc("save_push", { p_endpoint: s.endpoint, p_p256dh: s.keys.p256dh, p_auth: s.keys.auth })),
    delPush: async (endpoint) => ok(await sb.from("push_subscriptions").delete().eq("endpoint", endpoint)),
  };
}
