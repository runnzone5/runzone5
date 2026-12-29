// Demo: tamamı uydurma, bellekte duran örnek veri. Sayfa yenilenince sıfırlanır.
import { addDays, isoDay, monday, fromInput } from "./util.js";
export async function create() {
  const today = isoDay(), mon = monday(); let n = 100; const id = () => ++n;
  const people = [["Deniz Örnek", "admin", "active", "Hızlı"], ["Ada Örnek", "member", "active", "Hızlı"], ["Bora Örnek", "member", "active", "Başlangıç"], ["Ceren Örnek", "member", "active", "Başlangıç"], ["Emre Örnek", "member", "frozen", ""], ["Selin Örnek", "member", "pending", ""]]
    .map(([full_name, role, status, group_name], i) => ({ id: "u" + i, title: i === 1 ? "Coach" : i === 2 ? "Pacer" : i === 3 ? "Sosyal Medya" : null, perms: i === 1 ? ["program", "hedefler"] : [], full_name, role, status, group_name, email: `uye${i}@example.com`, phone: i ? `+90500000000${i}` : null, created_at: fromInput(addDays(today, -i * 9) + "T10:00") }));
  const S = (d, start_time, title, detail, place, group_name = null, plan = null) => ({ id: id(), day: d, start_time, title, detail, place, group_name, plan });
  const week = (m) => [
    S(addDays(m, 1), "19:30", "İnterval 6 x 800 m", "2 km ısınma, 6 tekrar, aralarda 400 m yavaş koşu.", "Stadyum girişi", "Hızlı"),
    S(addDays(m, 1), "19:30", "Salı Koşusu", "", "Stadyum girişi", null, { type: "tempo", items: ["6K, 5:15 pace", "6K, 6:30 pace", "5K, 7:00 pace", "Yürü-koş"] }),
    S(addDays(m, 3), "19:30", "Perşembe İntervali", "", "Stadyum", null, { type: "kulvar", items: ["2 km ısınma\n8 x 400 m, 1:25\nAralarda 200 m yavaş\n1 km soğuma", "2 km ısınma\n6 x 400 m, 1:45", "1 km ısınma\n5 x 400 m, 2:00", ""] }),
    S(addDays(m, 6), "08:00", "Uzun koşu 16 km", "Su ve jel almayı unutma. 10 km sonrası serbest dönüş var.", "Orman girişi")];
  const db = {
    sessions: [...week(addDays(mon, -7)), ...week(mon), ...week(addDays(mon, 7))],
    races: [
      { id: id(), name: "Örnek Yarı Maraton", code: "ORNEK5", code_note: "", url_note: "", shuttle: "Planlanacak", extras: "Konaklama: Otel planlanacak\nGezi: Organize edilecek", day: addDays(today, 45), place: "Örnek Şehir", program: "1. hafta: 3 koşu, toplam 25 km\n2. hafta: 3 koşu, toplam 30 km\n3. hafta: 4 koşu, uzun koşu 14 km", wa_url: "https://chat.whatsapp.com/ornek", url: "https://example.com" },
      { id: id(), name: "Örnek Trail 30K", code: null, code_note: "Bekleniyor", url_note: "Kayıt açılınca eklenecek", shuttle: "Planlanmayacak", extras: "", day: addDays(today, 90), place: "Orman", program: "", wa_url: null, url: null },
      { id: id(), name: "Geçen Yılın 10K'sı", day: addDays(today, -20), place: "Sahil", program: "Bitti.", wa_url: null, url: null }],
    announcements: [
      { id: id(), title: "Pazar uzun koşusu 08:00'de", body: "Buluşma orman girişinde. Hava soğuk, eldiven ve ince bir üst katman getirin.", publish_at: new Date(Date.now() - 3 * 36e5).toISOString(), notified_at: today },
      { id: id(), title: "Yeni sezon tişörtleri", body: "Beden bilgini hafta sonuna kadar ilet.", publish_at: new Date(Date.now() - 50 * 36e5).toISOString(), notified_at: today },
      { id: id(), title: "Yılbaşı koşusu programı", body: "Detaylar bu duyuruda.", publish_at: fromInput(addDays(today, 3) + "T09:00"), notified_at: null }],
    events: [
      { id: id(), title: "Doğa Yürüyüşü", detail: "Yaklaşık 12 km, orta seviye. Kaymaz ayakkabı gerekli.", place: "Göl kenarı otoparkı", starts_at: fromInput(addDays(today, 11) + "T09:00"), capacity: 40, who: ["u1", "u2"] },
      { id: id(), title: "Örnek Rafting", detail: "Parkur: Detaylar paylaşılacak\nServis: Planlanacak", place: "", starts_at: fromInput(addDays(today, 100) + "T00:00"), capacity: null, price: null, signup: "soon", wa_url: "https://chat.whatsapp.com/rafting", who: [] },
      { id: id(), title: "Göl yürüyüşü", detail: "Buluşma: 06:45\nHareket: 07:00\nAyrıntılar: example.com/yuruyus.", place: "Göl", starts_at: fromInput(addDays(today, 25) + "T07:00"), capacity: null, price: 1000, signup: "link", signup_url: "https://example.com/yuruyus", who: [] },
      { id: id(), title: "10K deneme koşusu", detail: "Süre tutulacak, sonuçlar panona işlenebilir.", place: "Sahil parkuru", starts_at: fromInput(addDays(today, 18) + "T08:30"), capacity: 3, who: ["u1", "u2", "u3"] }],
    todos: [{ id: id(), title: "Örnek: servis firmasını ara", who: "Ada", due: addDays(today, 1), done_at: null }, { id: id(), title: "Örnek: tişört bedenlerini topla", who: "", due: null, done_at: null }],
    birthdays: [["Örnek Pacer Bir", addDays(today, 1), 1990], ["Örnek Pacer İki", addDays(today, 40), 1985], ["Örnek Pacer Üç", addDays(today, -5), 1998]].map(([name, d, y]) => ({ id: id(), name, born: y + d.slice(4) })),
    picks: {}, calendar: [
      { id: 1, name: "Örnek Kış Koşusu", day: addDays(today, 12), city: "İstanbul", place: "İstanbul, Sahil", kind: "yol", dist: "10K", url: "https://example.com/kis", club_id: 1 },
      { id: 2, name: "Örnek Yarı Maratonu", day: addDays(today, 40), city: "Ankara", place: "Ankara", kind: "yol", dist: "10K, 21K", url: "https://example.com/yari", fresh_on: today },
      { id: 3, name: "Örnek Ultra Trail", day: addDays(today, 27), end_day: addDays(today, 28), city: "Antalya", place: "Antalya, Yayla", kind: "trail", dist: "12K, 30K, 60K", url: "https://example.com/ultra" },
      { id: 4, name: "Örnek Dağ Koşusu", day: addDays(today, 70), city: "Bursa", place: "Bursa", kind: "trail", dist: "15K", url: null, tbc: true }].map((r) => ({ end_day: null, club_id: null, fresh_on: null, tbc: false, cancelled: false, active: true, src: { tr: ["a"], kn: ["1"] }, ...r })),
    runs: [], goals: [], bests: [], about: "Grubumuza hoş geldin! Bu yazıyı Yönetim > Tanıtım bölümünden değiştirebilirsin.",
    site: { slogan: "Birlikte koşuyoruz", intro: "Örnek tanıtım.", benefits: "Haftalık program\nHedef km", facts: "Şehir: Örnek", training: [{ day: "Salı", time: "19:30", place: "Stadyum girişi" }], training_note: "", layout: [], links: [["instagram", "https://www.instagram.com/runnzone5", true], ["strava", "https://example.com/strava", true], ["garmin", "https://example.com/garmin", true], ["tiktok", "https://example.com/tiktok", true], ["whatsapp", "https://example.com/sohbet", false]].map(([kind, url, guest]) => ({ kind, url, guest })) }, codes: [{ id: 1, race: "Örnek Maraton", discount: "%20 indirim", code: "ORNEK20", url: null, valid_until: addDays(today, 30) }],
    sponsors: [{ id: 1, name: "Örnek Spor", detail: "Üyelere mağazada %10 indirim", url: "https://example.com", logo: null, sort: 1 }, { id: 2, name: "Örnek Kahve", detail: "", url: null, logo: null, sort: 2 }],
  };
  db.att = {}; db.sessions.forEach((s) => { db.att[s.id + "u1"] = { going: true, came: false }; db.att[s.id + "u2"] = { going: true, came: false }; });
  people.slice(0, 4).forEach((p, i) => {
    for (let w = 0; w < 6; w++) for (const [d, km] of [[1, 8.2], [3, 7.5], [6, 15]]) {
      const day = addDays(mon, d - 7 * w); if (day <= today) db.runs.push({ id: id(), user_id: p.id, day, km: Math.round((km - i - w * 0.7) * 10) / 10, note: "" });
    }
    db.goals.push({ user_id: p.id, period: "week", km: 40 - i * 7 }, { user_id: p.id, period: "month", km: 150 - i * 25 });
    db.bests.push({ user_id: p.id, distance: "5K", seconds: 1342 + i * 95, day: addDays(today, -40) }, { user_id: p.id, distance: "10K", seconds: 2815 + i * 210, day: addDays(today, -73) }, { user_id: p.id, distance: "21K", seconds: 6310 + i * 500, day: addDays(today, -120) });
  });
  const regs = [], ev1 = db.events[0];
  Object.assign(ev1, { signup: "form", signup_open: true, price: 450, iban: "TR330006100519786457841326", iban_name: "Örnek Hesap", pay_note: "", public_code: "demo" });
  const addReg = (e, r, status) => { const x = { id: id(), event_id: e.id, amount: e.price, status, token: "t" + n, created_at: new Date().toISOString(), user_id: null, guests: [], ...r }; regs.push(x); return x.token; };
  addReg(ev1, { full_name: "Mert Misafir", phone: "+905000000001", email: "misafir@example.com", guests: ["Ece Misafir"], amount: 900 }, "declared"); addReg(ev1, { full_name: "Ada Örnek", phone: "+905000000002", email: "uye1@example.com", user_id: "u1" }, "approved");
  const copy = (x) => structuredClone(x), me = people[0]; let signed = true, waiting = false;
  const save = (t) => async ({ id: i, ...o }) => { if (i) Object.assign(db[t].find((x) => x.id === i), o); else db[t].push({ id: id(), ...(t === "events" ? { who: [] } : {}), ...(t === "announcements" ? { publish_at: new Date().toISOString(), notified_at: null } : {}), ...o }); };
  const del = (t) => async (i) => { db[t] = db[t].filter((x) => x.id !== i); };
  const by = (k) => (a, b) => (a[k] || "") < (b[k] || "") ? -1 : 1;
  return {
    demo: true,
    me: async () => signed ? copy(me) : null,
    signUp: async () => { signed = true; }, signIn: async () => { signed = true; }, signOut: async () => { signed = false; },
    changePassword: async () => {}, setPhone: async (p) => { me.phone = p; }, resetPassword: async () => "ornek23456", newExportKey: async () => "demo-anahtari", requestExport: async () => { waiting = true; }, exportStatus: async () => ({ connected: true, waiting, done_at: new Date(Date.now() - 15 * 6e4).toISOString() }),
    sessions: async (a, b) => copy(db.sessions.filter((s) => s.day >= a && s.day <= b).sort((x, y) => (x.day + x.start_time < y.day + y.start_time ? -1 : 1))),
    saveSession: save("sessions"), delSession: del("sessions"),
    addSessions: async (list) => { list.forEach((s) => db.sessions.push({ id: id(), detail: "", group_name: null, ...s })); },
    calendar: async () => copy(db.calendar.filter((r) => r.day >= today).sort(by("day")).map((r) => ({ ...r, ...(db.picks[r.id] != null && { picked: true, registered: db.picks[r.id] }) }))),
    myRaces: async () => copy(db.calendar.filter((r) => r.day >= today && db.picks[r.id] != null).sort(by("day")).map((r) => ({ ...r, picked: true, registered: db.picks[r.id] }))),
    setPick: async (i, v) => { if (v == null) delete db.picks[i]; else db.picks[i] = v; },
    lastScan: async () => ({ at: new Date(Date.now() - 36e5).toISOString(), found: db.calendar.length, added: 0, report: { tr: { n: 3 }, kn: { n: 4 }, pt: { n: 2 }, ta: { error: "HTTP 500" } } }), scanRaces: async () => ({ found: db.calendar.length, added: 0, report: {} }),
    races: async () => copy(db.races.sort(by("day"))), saveRace: save("races"), delRace: del("races"),
    announcements: async () => copy(db.announcements.sort(by("publish_at")).reverse()),
    saveAnnouncement: save("announcements"), delAnnouncement: del("announcements"),
    notify: async () => { db.announcements.forEach((a) => { if (new Date(a.publish_at) <= new Date()) a.notified_at ||= today; }); return { announcements: 1, sent: 3, failed: 0 }; },
    events: async () => copy(db.events.sort(by("starts_at")).map(({ who, ...e }) => { const rs = regs.filter((r) => r.event_id === e.id && r.status !== "cancelled"), mine = rs.find((r) => r.user_id === me.id); return { signup: "simple", signup_open: true, price: null, public_code: "demo", ...e, joined_count: who.length + rs.reduce((t, r) => t + 1 + r.guests.length, 0), joined: who.includes(me.id) || !!mine, my_token: mine?.token, my_status: mine?.status, declared_count: rs.filter((r) => r.status === "declared").length }; })),
    saveEvent: save("events"), delEvent: del("events"),
    joinEvent: async (i) => { const e = db.events.find((x) => x.id === i); if (e.capacity && e.who.length >= e.capacity) throw new Error("Kontenjan doldu"); e.who.push(me.id); },
    leaveEvent: async (i, u) => { const e = db.events.find((x) => x.id === i); e.who = e.who.filter((x) => x !== (u || me.id)); },
    register: async (code, r) => { me.phone ||= r.phone; const e = db.events.find((x) => x.public_code === code); return addReg(e, { full_name: r.name, guests: r.guests, amount: e.price * (1 + r.guests.length), phone: r.phone, email: r.email, user_id: me.id }, "waiting"); },
    registration: async (t) => { const r = regs.find((x) => x.token === t), e = db.events.find((x) => x.id === r.event_id); return { ...e, name: r.full_name, guests: r.guests, status: r.status, amount: r.amount, ref: "RZ0" + r.id, ...(["waiting", "declared"].includes(r.status) ? {} : { iban: null }) }; },
    declarePayment: async (t) => { regs.find((x) => x.token === t).status = "declared"; }, cancelRegistration: async (t) => { regs.find((x) => x.token === t).status = "cancelled"; },
    registrations: async (i) => copy(regs.filter((r) => r.event_id === i)), setRegistration: async (i, s) => { regs.find((x) => x.id === i).status = s; }, delRegistration: async (i) => { regs.splice(regs.findIndex((x) => x.id === i), 1); },
    eventSheet: async () => null,
    participants: async (i) => db.events.find((x) => x.id === i).who.map((u) => ({ ...people.find((p) => p.id === u), user_id: u, joined_at: new Date().toISOString() })),
    board: async (u, from) => copy({ runs: db.runs.filter((r) => r.user_id === u && r.day >= from).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.id - a.id), goals: db.goals.filter((g) => g.user_id === u), bests: db.bests.filter((b) => b.user_id === u), log: db.runs.filter((r) => r.user_id === u) }),
    saveRun: save("runs"), delRun: del("runs"),
    saveBest: async (b) => { db.bests = db.bests.filter((x) => !(x.user_id === b.user_id && x.distance === b.distance)); db.bests.push(b); },
    delBest: async (u, d) => { db.bests = db.bests.filter((x) => !(x.user_id === u && x.distance === d)); },
    setGoal: async (us, period, km) => { db.goals = db.goals.filter((g) => !(us.includes(g.user_id) && g.period === period)); if (km) us.forEach((user_id) => db.goals.push({ user_id, period, km })); },
    info: async () => copy({ about: db.about, ...db.site, codes: db.codes, sponsors: db.sponsors.sort((a, b) => a.sort - b.sort) }), saveAbout: async (t) => { db.about = t; }, saveInfo: async (v) => { Object.assign(db.site, v); }, saveLinks: async (l) => { db.site.links = l.filter((x) => x.url); }, saveCode: save("codes"), delCode: del("codes"), saveSponsor: save("sponsors"), delSponsor: del("sponsors"),
    going: async (a, b) => db.sessions.filter((s) => s.day >= a && s.day <= b).map((s) => { const p = people.filter((x) => db.att[s.id + x.id]?.going); return { session_id: s.id, going: p.length, mine: p.some((x) => x.id === me.id), leads: p.filter((x) => x.title).map((x) => `${x.full_name} (${x.title})`), names: p.map((x) => x.full_name) }; }).filter((x) => x.going),
    setGoing: async (i, going) => { db.att[i + me.id] = { ...db.att[i + me.id], going }; },
    roll: async (i) => people.filter((p) => p.status === "active" && ["Pacer", "Sosyal Medya"].includes(p.title)).map((p) => ({ user_id: p.id, full_name: p.full_name, title: p.title, going: false, came: false, ...db.att[i + p.id] })),
    setCame: async (i, u, came) => { db.att[i + u] = { ...db.att[i + u], came }; },
    absentees: async () => ({ taken: 4, list: [{ name: "Ceren Örnek", last: addDays(today, -30), phone: "+905000000003" }, { name: "Bora Örnek", last: null, phone: null }] }),
    todos: async () => copy(db.todos), saveTodo: save("todos"), delTodo: del("todos"),
    birthdays: async () => copy(db.birthdays), saveBirthday: save("birthdays"), delBirthday: del("birthdays"),
    pushMembers: async () => people.slice(0, 2).map((p) => p.id),
    members: async () => copy(people.map((p) => ({ ...p, goals: db.goals.filter((g) => g.user_id === p.id) })).sort((a, b) => a.full_name.localeCompare(b.full_name, "tr"))),
    updateMember: async (m) => { if (m.id === me.id && m.status !== "active") throw new Error("Admin hesabı dondurulamaz"); const { full_name, status, group_name } = m; Object.assign(people.find((p) => p.id === m.id), { full_name, status, group_name }); },
    setRole: async (i, title, perms) => { Object.assign(people.find((p) => p.id === i), { title: title || null, perms }); },
    groups: async () => [...new Set(people.map((p) => p.group_name).filter(Boolean))].sort(),
    delMember: async (i) => { if (i === me.id) throw new Error("Admin hesabı silinemez"); people.splice(people.findIndex((p) => p.id === i), 1); db.events.forEach((e) => { e.who = e.who.filter((x) => x !== i); }); },
    kmTotals: async (w, m) => people.map((p) => { const t = (f) => db.runs.filter((r) => r.user_id === p.id && f(r.day)).reduce((a, r) => a + r.km, 0); return { user_id: p.id, week: t((d) => d >= w && d < addDays(w, 7)), month: t((d) => d.slice(0, 7) === m.slice(0, 7)) }; }),
    savePush: async () => {}, delPush: async () => {},
  };
}
