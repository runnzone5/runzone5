/**
 * RunZone5 uygulamasındaki kayıtları bu tabloya kopyalar (tek yönlü).
 * Kurulum: menüden RunZone5 > Uygulamaya bağla, sonra yönetim panelindeki anahtarı yapıştır.
 * Üye bilgileri bu tabloda kalır; özel etkinlik kayıtları paylaşılabilen ayrı dosyaya yazılır.
 */
const ADRES = 'https://hwnwatijpseefgxpejmn.supabase.co/rest/v1/rpc/';
const ACIK_ANAHTAR = 'sb_publishable_2HFmelHy_Xuvq1WUuEq7tg_5p_M9mcZ'; // herkese açık değer
const SEKMELER = {
  uyeler: ['Üyeler', ['Ad Soyad', 'E-posta', 'Telefon', 'Grup', 'Durum', 'Vasıf', 'Haftalık hedef km', 'Aylık hedef km', 'Kayıt tarihi']],
  kosular: ['Koşular', ['Gün', 'Ad Soyad', 'E-posta', 'Km', 'Not']],
  sureler: ['En iyi süreler', ['Ad Soyad', 'E-posta', 'Mesafe', 'Süre', 'Tarih']],
  etkinlikler: ['Etkinlik kayıtları', ['Etkinlik', 'Etkinlik zamanı', 'Ad Soyad', 'E-posta', 'Kayıt zamanı']],
};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('RunZone5')
    .addItem('Şimdi güncelle', 'simdiGuncelle')
    .addItem('Şimdi yedek al', 'simdiYedekle')
    .addItem('Uygulamaya bağla', 'bagla')
    .addToUi();
}

function bagla() {
  const ui = SpreadsheetApp.getUi();
  const c = ui.prompt('Uygulamaya bağla', 'Uygulamada Yönetim > Özet > Google Sheet bölümündeki anahtarı yapıştır:', ui.ButtonSet.OK_CANCEL);
  if (c.getSelectedButton() !== ui.Button.OK) return;
  const anahtar = c.getResponseText().trim();
  yaz_(getir_(anahtar)); // yanlışsa burada durur, kaydedilmez
  PropertiesService.getScriptProperties().setProperty('ANAHTAR', anahtar);
  zamanlayiciKur();
  ui.alert('Bağlandı. Tablo her saat başı kendiliğinden güncellenecek.');
}

/** 5 dakikada bir bakar: saat başı geldiyse veya panelden istendiyse günceller. */
function zamanlayiciKur() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('kontrol').timeBased().everyMinutes(5).create();
}

function kontrol() {
  const anahtar = PropertiesService.getScriptProperties().getProperty('ANAHTAR');
  if (!anahtar) return;
  if (sor_('export_due', anahtar)) yaz_(getir_(anahtar));
  // Her haftanın ilk çalışmasında (Pazartesi 00.00'dan sonra) tarihli yedek
  const p = PropertiesService.getScriptProperties(), hafta = Utilities.formatDate(new Date(), 'Europe/Istanbul', "YYYY-'W'ww");
  if (p.getProperty('YEDEK_HAFTA') !== hafta) yedekle_(anahtar, () => p.setProperty('YEDEK_HAFTA', hafta));
}

function simdiYedekle() {
  const anahtar = PropertiesService.getScriptProperties().getProperty('ANAHTAR');
  if (!anahtar) throw new Error('Önce menüden RunZone5 > Uygulamaya bağla adımını yap');
  SpreadsheetApp.getActiveSpreadsheet().toast(yedekle_(anahtar) + ' Drive\'ına kaydedildi', 'RunZone5', 10);
}

/** Uygulamadaki bütün kayıtların o anki kopyası: Drive'da ayrı, tarihli bir dosya. Her bölüm bir sekme. */
function yedekle_(anahtar, alindi) {
  const veri = sor_('backup_data', anahtar), ad = 'RunZone5 Yedek ' + Utilities.formatDate(new Date(), 'Europe/Istanbul', 'yyyy-MM-dd HH.mm');
  if (alindi) alindi(); // yazarken hata olursa 5 dakikada bir yeni dosya açılmasın; hata e-postayla gelir
  const ss = SpreadsheetApp.create(ad), ilk = ss.getSheets()[0];
  Object.keys(veri).forEach((k) => {
    const baslik = veri[k].length ? Object.keys(veri[k][0]) : ['kayıt yok'];
    sekmeYaz_(ss, k, baslik, veri[k].map((s) => baslik.map((b) => {
      const v = s[b] !== null && typeof s[b] === 'object' ? JSON.stringify(s[b]) : s[b];
      return typeof v === 'string' && v.length > 49000 ? 'çok uzun, yedeklenmedi' : v;
    })));
  });
  ss.deleteSheet(ilk);
  return ad;
}

function simdiGuncelle() {
  guncelle();
  SpreadsheetApp.getActiveSpreadsheet().toast('Tablo güncellendi', 'RunZone5');
}

function guncelle() {
  const anahtar = PropertiesService.getScriptProperties().getProperty('ANAHTAR');
  if (!anahtar) throw new Error('Önce menüden RunZone5 > Uygulamaya bağla adımını yap');
  yaz_(getir_(anahtar));
}

function getir_(anahtar) {
  return sor_('export_data', anahtar);
}

function sor_(islem, anahtar) {
  const r = UrlFetchApp.fetch(ADRES + islem, {
    method: 'post', contentType: 'application/json', headers: { apikey: ACIK_ANAHTAR },
    payload: JSON.stringify({ p_key: anahtar }), muteHttpExceptions: true,
  });
  if (r.getResponseCode() === 200) return JSON.parse(r.getContentText());
  if (r.getContentText().indexOf('Anahtar geçersiz') >= 0) throw new Error('Anahtar geçersiz. Uygulamadan yeni anahtar oluşturup yeniden bağla.');
  throw new Error('Uygulamaya ulaşılamadı (' + r.getResponseCode() + ')');
}

function yaz_(veri) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SEKMELER).forEach((k) => sekmeYaz_(ss, SEKMELER[k][0], SEKMELER[k][1], veri[k]));
  if (veri.ozel_dosya) ozelYaz_(ss.getSheetByName('Etkinlik kayıtları'), SpreadsheetApp.openById(veri.ozel_dosya), veri.ozel);
  const bos = ss.getSheetByName('Sayfa1');
  if (bos && bos.getLastRow() === 0) ss.deleteSheet(bos);
}

/** Her özel etkinlik ayrı dosyada kendi sekmesine; bu tabloya yalnızca bağlantısı. */
function ozelYaz_(liste, dosya, etkinlikler) {
  const baslik = ['Kod', 'Ad Soyad', 'Telefon', 'E-posta', 'Ücret', 'Ödeme durumu', 'Üye mi', 'Kayıt zamanı', 'Onay zamanı'];
  liste.getRange(1, 7, liste.getMaxRows(), 1).clearContent();
  liste.getRange(1, 7).setValue('Özel etkinlikler (tıkla, aç)').setFontWeight('bold').setBackground('#17181c').setFontColor('#ffffff');
  etkinlikler.forEach((e, i) => {
    const sh = sekmeYaz_(dosya, e.ad.replace(/[\[\]*?:\/\\']/g, ' ').slice(0, 90), baslik, e.satirlar);
    const link = dosya.getUrl().split('#')[0] + '#gid=' + sh.getSheetId();
    liste.getRange(i + 2, 7).setRichTextValue(SpreadsheetApp.newRichTextValue().setText(e.ad + ' (' + e.satirlar.filter((s) => s[5] !== 'İptal').length + ' kişi)').setLinkUrl(link).build());
  });
  if (etkinlikler.length) liste.autoResizeColumn(7);
  const bos = dosya.getSheetByName('Sayfa1');
  if (bos && bos.getLastRow() === 0 && dosya.getSheets().length > 1) dosya.deleteSheet(bos);
}

function sekmeYaz_(ss, ad, baslik, satirlar) {
  // Kişinin yazdığı metin formül olarak çalışmasın
  const satir = satirlar.map((s) => baslik.map((_, i) => s[i] === undefined ? null : s[i]).map((v) => v === null ? '' : typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v));
  const sh = ss.getSheetByName(ad) || ss.insertSheet(ad);
  // Yeni sekme 1000 satır, 26 sütundur; sığmazsa büyüt
  if (sh.getMaxRows() < satir.length + 1) sh.insertRowsAfter(sh.getMaxRows(), satir.length + 1 - sh.getMaxRows());
  if (sh.getMaxColumns() < baslik.length) sh.insertColumnsAfter(sh.getMaxColumns(), baslik.length - sh.getMaxColumns());
  sh.getRange(1, 1, sh.getMaxRows(), baslik.length).clearContent(); // sağdaki sütunlara yazılan notlara dokunmaz
  sh.getRange(1, 1, satir.length + 1, baslik.length).setValues([baslik].concat(satir));
  sh.getRange(1, 1, 1, baslik.length).setFontWeight('bold').setBackground('#17181c').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.autoResizeColumns(1, baslik.length);
  return sh;
}
