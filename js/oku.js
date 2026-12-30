// Koşu ekran görüntüsünden (Strava, Garmin ve benzeri) km, süre, pace ve tarih okur. Görüntü telefondan çıkmaz.
import { isoDay, addDays } from "./util.js";
const AY = [["oca", "jan"], ["sub", "feb"], ["mar"], ["nis", "apr"], ["may"], ["haz", "jun"], ["tem", "jul"], ["agu", "aug"], ["eyl", "sep"], ["eki", "oct"], ["kas", "nov"], ["ara", "dec"]];
const sade = (t) => t.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
const ayNo = (t) => AY.findIndex((l) => l.some((k) => sade(t).startsWith(k)));

// satirlar: [{ text, h }] (h: yazı yüksekliği). Tempo (5:32 /km) ve hız (10,8 km/sa) mesafe sayılmaz.
export function coz(satirlar, today = isoDay()) {
  let best = null, day = null;
  satirlar.forEach((s, i) => {
    for (const m of s.text.matchAll(/(?<![:\d.,/])(\d{1,3}(?:[.,]\d{1,3})?)\s*k[mn]\b(?!\s*\/)/gi)) {
      const km = +m[1].replace(",", "."); if (!(km > 0 && km <= 200)) continue;
      // Tur mesafesi ve haftalık toplam asıl mesafe değildir
      const once = satirlar[i - 1]?.text || "", yan = /\btur\b|\blap|split|hafta|week|\bay\b|month|hedef|goal/i.test(once + " " + s.text);
      const puan = (s.h || 10) * (yan ? 0.3 : /mesafe|distance/i.test(once + " " + s.text) ? 2 : 1) * (/[.,]/.test(m[1]) ? 1.3 : 1);
      if (!best || puan > best.puan) best = { km, puan };
    }
    if (day) return;
    const t = s.text, put = (y, a, g) => { const d = `${y}-${String(a).padStart(2, "0")}-${String(g).padStart(2, "0")}`, x = new Date(d + "T00:00:00Z"); if (!isNaN(x) && x.toISOString().slice(0, 10) === d && d <= today && d >= addDays(today, -365)) day = d; };
    const yil = (a, g, y) => { if (y) return put(+y, a, g); const b = +today.slice(0, 4); put(b, a, g); if (!day) put(b - 1, a, g); };
    let m;
    if (/\b(bug\S{1,3}n|today)\b/i.test(t)) day = today;
    else if (/\byesterday\b|\bd\S{1,2}n\b[,\s]+\d{1,2}[:.]\d\d/i.test(t)) day = addDays(today, -1);
    else if ((m = t.match(/\b(\d{1,2})[./](\d{1,2})[./](20\d\d)\b/))) put(+m[3], +m[2], +m[1]);
    else if ((m = t.match(/\b(\d{1,2})\s+([A-Za-zÇĞİÖŞÜçğıöşü]{3,9})\.?,?(?:\s+(20\d\d))?/)) && ayNo(m[2]) >= 0) yil(ayNo(m[2]) + 1, +m[1], m[3]);
    else if ((m = t.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})\b(?:,?\s+(20\d\d))?/)) && ayNo(m[1]) >= 0) yil(ayNo(m[1]) + 1, +m[2], m[3]);
  });
  const km = best && Math.round(best.km * 100) / 100;
  return { km, day, ...(km ? sure(satirlar, km) : { sn: null }) };
}
// Süre: pace biliniyorsa onunla sağlaması yapılır. Saniyesi yazmayan süre ("1 sa 6 dk") pace ile tamamlanır.
function sure(satirlar, km) {
  const t = satirlar.map((s) => s.text), hepsi = t.join("\n"), mantikli = (s) => s / km >= 150 && s / km <= 1500;
  const p = hepsi.match(/(?<![\d:])(\d{1,2})[:'’](\d\d)["”]?\s*(?:\/|dk\/|min\/)\s*k[mn]/i), pace = p && +p[1] * 60 + +p[2] >= 150 && +p[1] * 60 + +p[2] <= 1500 ? +p[1] * 60 + +p[2] : null;
  const aday = [], ekle = (s, tam, puan) => { if (mantikli(s)) aday.push({ s, tam, puan }); };
  t.forEach((x, i) => {
    const alt = x + " " + (t[i + 1] || ""), etiket = /s[uüií]{1,3}re|zaman|time|duration/i.test((t[i - 1] || "") + " " + x) && !/ba[sş]lang|start/i.test((t[i - 1] || "") + " " + x);
    let m;
    if ((m = x.match(/(\d{1,2})\s*(?:sa|hr|h)\D{0,4}(\d{1,2})\s*(?:dk|m|min)(?![a-zçğıöşü/])/i))) { const sn = alt.match(/(?:dk|m|min)\s+(\d{1,2})\s*(?:sn|s)\b/i); ekle(+m[1].slice(-1) * 3600 + +m[2] * 60 + (sn ? +sn[1] : 0), !!sn, 3); if (m[1].length > 1) ekle(+m[1] * 3600 + +m[2] * 60, false, 1); }
    else if ((m = alt.match(/(\d{1,3})\s*(?:dk|m|min)\s+(\d{1,2})\s*(?:sn|s)\b/i)) && x.includes(m[1])) ekle(+m[1] * 60 + +m[2], true, 3);
    else if ((m = x.match(/(\d{1,3})\s*(?:dk|min)(?![a-zçğıöşü/])/i))) ekle(+m[1] * 60, false, 2);
    for (const c of x.matchAll(/(?<![\d:.,])(\d{1,2}):(\d\d)(?::(\d\d))?(?![\d:])(?!["”]?\s*(?:\/|k[mn]|[ap]m\b))/gi)) {
      const s = c[3] ? +c[1] * 3600 + +c[2] * 60 + +c[3] : +c[1] * 60 + +c[2];
      ekle(s, true, c[3] ? 3 : etiket ? 2 : 0); // 0: etiketsiz, yalnızca pace doğrularsa (saat 19:52 olabilir)
    }
  });
  if (pace) {
    const h = Math.round(pace * km), uyan = aday.filter((a) => Math.abs(a.s - h) / h < (a.puan ? 0.05 : 0.015)).sort((a, b) => b.tam - a.tam || Math.abs(a.s - h) - Math.abs(b.s - h))[0];
    return { sn: uyan?.tam ? uyan.s : uyan && (h < uyan.s || h > uyan.s + 59) ? uyan.s : h };
  }
  return { sn: aday.filter((a) => a.puan).sort((a, b) => b.puan - a.puan || b.tam - a.tam)[0]?.s ?? null };
}

// Yazıyı okumayı kolaylaştırır: gri ton, koyu ekranda ters renk, uygun boy.
async function hazirla(file, beyaz) {
  const img = new Image(), src = URL.createObjectURL(file);
  try { img.src = src; await img.decode(); } catch { throw new Error("Bu dosya resim olarak açılamadı"); } finally { URL.revokeObjectURL(src); }
  const k = Math.min(2, 1800 / img.naturalWidth, 3600 / img.naturalHeight), c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const x = c.getContext("2d", { willReadFrequently: true }); x.fillStyle = "#000"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); // saydam Strava çıkartması: beyaz yazı koyu zeminde
  const im = x.getImageData(0, 0, c.width, c.height), p = im.data; let t = 0;
  for (let i = 0; i < p.length; i += 4) { const g = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; p[i] = p[i + 1] = p[i + 2] = g; t += g; }
  // Fotoğraf üstündeki beyaz yazı: yalnızca çok açık yerler kalsın
  if (beyaz) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (215 - p[i]) * 5));
  else if (t / (p.length / 4) < 110) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];
  x.putImageData(im, 0, 0); return c;
}
let motor;
export async function gorselOku(file) {
  const kok = new URL("vendor/ocr/", location.href).href;
  motor ||= import("../vendor/ocr/tesseract.esm.min.js").then((m) => (m.default || m).createWorker("eng", 1, { workerPath: kok + "worker.min.js", corePath: kok, langPath: kok, workerBlobURL: false, gzip: true }));
  let w; try { w = await motor; } catch { motor = null; throw new Error("Okuyucu indirilemedi, internetini kontrol et"); }
  let r;
  for (const beyaz of [false, true]) {
    const { data } = await w.recognize(await hazirla(file, beyaz), {}, { blocks: true });
    const satir = (data.blocks || []).flatMap((b) => b.paragraphs.flatMap((q) => q.lines)).map((l) => ({ text: l.text.trim(), h: l.bbox.y1 - l.bbox.y0 })), yeni = coz(satir);
    r = { km: yeni.km, sn: yeni.sn, day: r?.day || yeni.day, satir };
    if (r.km) break;
  }
  return r;
}
