// Herkese açık etkinlik kaydı. ?e=KOD: form, #ANAHTAR: kişinin kendi kayıt sayfası.
import { html, whenE, isoDay, monday, money, parsePhone, payBox, STEPS, peopleFields, bindPeople, readGuests, party, insta, socialView, sponsorView, lines, until, linked, layoutOf, HAK } from "./util.js";
const C = window.APP_CONFIG, root = document.getElementById("kayit"), bar = document.querySelector(".top"), code = new URLSearchParams(location.search).get("e");
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* gizli mod */ } } };
const key = "rz5-kayit-" + code;
async function rpc(name, body) {
  let r;
  try { r = await fetch(`${C.SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers: { apikey: C.SUPABASE_KEY, "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw new Error("Bağlantı kurulamadı, internetini kontrol et"); }
  const d = r.status === 204 ? null : await r.json();
  if (!r.ok) throw new Error(d?.code === "P0001" ? d.message : d?.code === "23514" ? "Bilgilerden biri geçersiz, kontrol et" : "Bir sorun oldu, tekrar dene");
  return d;
}
let tt; const toast = (m) => { const t = document.getElementById("toast"); t.textContent = m; t.className = "on"; clearTimeout(tt); tt = setTimeout(() => { t.className = ""; }, 3500); };
const head = (e) => html`<h1>${e.title}</h1><p class="meta">${whenE(e.starts_at)}${e.place && ` · ${e.place}`}</p>`;

const home = html`<p><a class="link" href="kayit.html">‹ Tüm etkinlikler ve RunZone5</a></p>`;
// Vitrin: etkinlikler, üye avantajları, indirimler, sponsorlar, künye
async function showList() {
  const [list, v] = await Promise.all([rpc("public_events", {}), rpc("public_showcase", {})]), good = lines(v.benefits), facts = lines(v.facts);
  const join = html`<a class="btn" href="./#uye-ol">Üye ol</a>`;
  const part = {
    etkinlik: html`<h2>Etkinlikler</h2>${list.length ? list.map((e) => { const day = isoDay(new Date(e.starts_at)); return html`<article class="event"><h2>${e.title}</h2><p class="meta">${whenE(e.starts_at)}${e.place && ` · ${e.place}`}${monday(day) === monday() && html` <em class="tag declared">Bu hafta</em>`}</p><div class="foot"><span>${e.price ? `${money(e.price)} kişi başı` : e.soon ? "" : "Ücretsiz"}</span>${e.soon ? html`<span class="tag">Kayıt yakında</span>` : e.full ? html`<span class="tag">Kontenjan doldu</span>` : html`<a class="btn" href="${e.url || `?e=${e.code}`}">Misafir olarak katıl</a>`}</div></article>`; }) : html`<p class="empty">Şu an planlanan etkinlik yok. Yenileri için bizi takip et.</p>`}`,
    antrenman: html`${v.training?.length || v.training_note ? html`<h2>Haftalık antrenman</h2>${v.training?.length ? html`<table class="train"><thead><tr><th>Gün</th><th>Saat</th><th>Adres</th></tr></thead><tbody>${v.training.map((x) => html`<tr><th scope="row">${x.day}</th><td>${x.time}</td><td>${linked(x.place)}</td></tr>`)}</tbody></table>` : ""}${v.training_note && html`<p class="hint body">${linked(v.training_note)}</p>`}` : ""}`,
    avantaj: html`${good.length ? html`<h2>Üye olunca</h2><ul class="good">${good.map((x) => html`<li>${x}</li>`)}</ul>` : ""}`,
    kod: html`${v.codes.length ? html`<h2>Üyelere özel indirim kodları</h2><ul class="rows codes">${v.codes.map((c) => html`<li><div><strong>${c.race}</strong><span>${[c.discount, until(c.valid_until)].filter(Boolean).join(" · ")}</span></div><span class="code"><i aria-hidden="true">•••••</i><small>Kod üyelere açık</small></span></li>`)}</ul>` : ""}`,
    sponsor: html`${sponsorView(v.sponsors)}`,
    kunye: html`${facts.length ? html`<h2>RunZone5 künyesi</h2><dl class="facts">${facts.map((x) => { const i = x.indexOf(":"); return i > 0 ? html`<div><dt>${x.slice(0, i).trim()}</dt><dd>${x.slice(i + 1).trim()}</dd></div>` : html`<div><dd>${x}</dd></div>`; })}</dl>` : ""}`,
    takip: html`${socialView(v.links) || insta}`,
  };
  const blocks = layoutOf(v.layout).filter((x) => x.on).map((x) => part[x.k]);
  bar.hidden = true; root.className = "vitrin";
  root.innerHTML = html`<section class="hero"><div class="in"><img src="icons/logo-koyu.png" alt="RunZone5" width="600" height="248"><h1>${v.slogan}</h1>${v.intro && html`<p class="body">${v.intro}</p>`}${join}</div></section><div class="in">
    ${blocks}
    <div class="join"><h2>Aramıza katıl</h2><p>Kaydını yap, yönetici onaylayınca hepsi açılır.</p>${join}<a class="btn ghost" href="nasil.html?misafir">Uygulama nasıl kullanılır?</a><a class="link" href="./">Zaten üyeyim, giriş yap</a></div><p class="ver"><a href="gizlilik.html">Gizlilik</a></p><p class="ver hak">${HAK}</p></div>`;
}
async function showForm(other) {
  if (!code) return showList();
  bar.hidden = false; root.className = "in signup";
  let me = {}; if (!other) try { me = JSON.parse(store.get("rz5-ben")) || {}; } catch { /* üye değil */ }
  const e = code && await rpc("public_event", { p_code: code });
  if (!e) { root.innerHTML = html`<h1>Etkinlik bulunamadı</h1><p>Bağlantı eksik kopyalanmış veya etkinlik kaldırılmış olabilir.</p>${home}`; return; }
  root.innerHTML = html`${head(e)}${e.detail && html`<p class="body">${linked(e.detail)}</p>`}<p class="price">${e.price ? html`${money(e.price)}<small> kişi başı</small>` : "Ücretsiz"}</p>
    ${!e.open ? html`<p class="empty">Bu etkinliğin kaydı kapandı.</p>` : e.url ? html`<a class="btn" href="${e.url}">Kayıt ol</a>` : e.full ? html`<p class="empty">Kontenjan doldu.</p>` : html`<form class="fields" novalidate>
      <label>Ad soyad<input name="name" autocomplete="name" maxlength="80" value="${me.name || ""}"></label>
      <label>Telefon<input name="phone" type="tel" autocomplete="tel" placeholder="05xx xxx xx xx" value="${me.phone || ""}"></label>
      <label>E-posta<input name="email" type="email" autocomplete="email" maxlength="200" value="${me.email || ""}"></label>
      ${peopleFields(e.price, e.left)}
      <label class="check"><input type="checkbox" name="consent"><span>Bilgilerimin bu etkinliğin kaydı ve organizasyonu için kullanılmasını kabul ediyorum.</span></label>
      <p class="err" role="alert"></p><button class="btn">Kayıt ol</button></form>`}${home}`;
  const f = root.querySelector("form"); if (!f) return;
  bindPeople(f, e.price);
  f.onsubmit = async (ev) => {
    ev.preventDefault(); const b = f.querySelector(".btn"), err = f.querySelector(".err"); b.disabled = true; err.textContent = "";
    try {
      const phone = parsePhone(f.phone.value), email = f.email.value.trim();
      if (f.elements.name.value.trim().length < 3) throw new Error("Ad soyad yaz");
      if (!phone) throw new Error("Telefonu 05xx xxx xx xx gibi yaz");
      if (!/^[^\s@"<>]+@[^\s@"<>]+\.[^\s@"<>]+$/.test(email)) throw new Error("E-posta adresini kontrol et");
      const guests = readGuests(f);
      if (!f.consent.checked) throw new Error("Devam etmek için onay kutusunu işaretle");
      const token = await rpc("register_event", { p_code: code, p_name: f.elements.name.value.trim(), p_phone: phone, p_email: email, p_consent: true, p_guests: guests });
      store.set(key, token); history.replaceState(null, "", location.pathname + location.search + "#" + token); await showStatus(token); scrollTo(0, 0);
    } catch (x) { err.textContent = x.message; b.disabled = false; }
  };
}
async function showStatus(token) {
  const r = await rpc("registration_status", { p_token: token });
  if (!r) { store.set(key, null); history.replaceState(null, "", location.pathname + location.search); return showForm(); }
  bar.hidden = false;
  root.innerHTML = html`${head(r)}${STEPS(r)}${party(r)}${payBox(r)}
    <div class="fields">${r.status === "waiting" ? html`<button class="btn" data-do="paid">Ödemeyi yaptım</button>` : ""}
    ${r.status !== "cancelled" && html`<button class="btn ghost" data-do="link">Bu sayfanın bağlantısını kopyala</button><p class="hint">Kaydının durumunu görmek için bu sayfayı sakla. Bağlantı sana özeldir.</p>`}
    ${r.status === "waiting" || (r.status === "approved" && !r.amount) ? html`<button class="link" data-do="cancel">Kaydımı iptal et</button>` : ""}
    ${code && html`<button class="link" data-do="new">Başka biri için kayıt yap</button>`}</div><p class="err" role="alert"></p>${home}`;
  root.onclick = async (e) => {
    const b = e.target.closest("[data-do],[data-copy]"); if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.copy) { await navigator.clipboard.writeText(b.dataset.copy); toast("Kopyalandı"); }
      else if (b.dataset.do === "link") { await navigator.clipboard.writeText(location.href); toast("Bağlantı kopyalandı"); }
      else if (b.dataset.do === "new") { root.onclick = null; store.set(key, null); history.replaceState(null, "", location.pathname + location.search); return await showForm(true); }
      else if (b.dataset.do === "cancel" && !b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "Emin misin? İptal için tekrar dokun"; }
      else { await rpc(b.dataset.do === "paid" ? "declare_payment" : "cancel_registration", { p_token: token }); return await showStatus(token); }
    } catch (x) { root.querySelector(".err").textContent = x.message || "Olmadı, tekrar dene"; } finally { b.disabled = false; }
  };
}
const start = async () => {
  try { const t = location.hash.slice(1) || (code && store.get(key)); await (t ? showStatus(t) : showForm()); }
  catch (x) { root.innerHTML = html`<h1>Açılamadı</h1><p>${x.message}</p><a class="btn" href="">Tekrar dene</a>`; }
};
document.addEventListener("visibilitychange", () => { if (!document.hidden && location.hash.length > 1) showStatus(location.hash.slice(1)).catch(() => {}); });
start();
