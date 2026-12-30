# Sürümler

Numara `BÜYÜK.YENİ.DÜZELTME` biçimindedir: `1.0.1` düzeltme, `1.1.0` yeni özellik, `2.0.0` kullanımı değiştiren büyük yenilik.
Yeni sürümde üç yer güncellenir: `js/util.js` (VERSION), `sw.js` (CACHE) ve bu dosya.

## 1.30.0 (30 Aralık 2026)

- Pano sadeleşti: geçmiş km'ler, ödüller, en iyi süreler ve vücut kitle endeksi yeni "Gelişimim" sayfasında

## 1.29.0 (30 Aralık 2026)

- Yönetim > Program: "Haftayı kopyala". Her günün en son programı seçilen haftaya gelir, kaydetmeden önce düzeltilir

## 1.28.0 (30 Aralık 2026)

- Giriş, profil, misafir ve "Nasıl kullanılır?" sayfalarının altında telif yazısı

## 1.27.2 (30 Aralık 2026)

- Giriş ekranında "Nasıl kullanılır?" düğme oldu, "Misafir olarak katıl"ın altında

## 1.27.1 (30 Aralık 2026)

- İndirimlerin son günü başka bir yıldaysa yıl da yazılır

## 1.27.0 (30 Aralık 2026)

- "Nasıl kullanılır?" sayfası (nasil.html): Strava'dan koşu ekleme, grup seçimi ve kurulum; profil, giriş ekranı, Koşu ekle kartı ve misafir sayfasından açılır
- Gizlilik sayfasına "Uygulamaya dön" bağlantısı

## 1.26.0 (30 Aralık 2026)

- Koşuda süre ve pace: görüntüden okunur veya elle yazılır, koşu listesinde görünür
- Koşu kartında "Panodan yapıştır": Strava'daki "Panoya Kopyala" ile gelen görüntüden km okunur; bilgisayarda Ctrl+V de çalışır

## 1.25.0 (30 Aralık 2026)

- Koşu kartında "Strava görüntüsünden doldur": seçilen ekran görüntüsünden km ve tarih okunur, üye kontrol edip kaydeder. Görüntü telefondan çıkmaz (vendor/ocr, Tesseract, Apache-2.0)

## 1.24.1 (30 Aralık 2026)

- "Son aylarda toplam km" bölümü kalktı; "Son 4 hafta" 1, 3, 6, 9 ve 12 ay düğmeleriyle değişir

## 1.24.0 (30 Aralık 2026)

- Gizlilik sayfası (Türkçe ve İngilizce); giriş, profil ve misafir sayfasından açılır

## 1.23.1 (30 Aralık 2026)

- Düzeltme: Pano "spon is not defined" hatasıyla açılmıyordu

## 1.23.0 (30 Aralık 2026)

- Pano'da "Son aylarda toplam km": 1, 3, 6, 9 ve 12 ay
- Haftalık tam yedek: Google Sheet'teki kod her hafta Drive'a tarihli ayrı dosya kaydeder
- Sponsor logoları hafifletildi, daha seyrek indirilir; eski sistem günlüğü her gece temizlenir

## 1.22.0 (30 Aralık 2026)

- Akıllı koşu kartı: Salı ve Pazar koşu grupları, Perşembe kulvarları o günün programından gelir; km ve not kendiliğinden yazılır
- "Özel" seçeneğiyle üye kendi koşusunu girer
- Kart, üyenin o gün en son seçtiği grubu hatırlar

## 1.21.2 (29 Aralık 2026)

- Yoklamada Pacer'ların yanında vasfı Sosyal Medya olanlar da görünür

## 1.21.1 (29 Aralık 2026)

- Yoklamada ve gelmeyenler listesinde yalnızca vasfı Pacer olanlar görünür

## 1.21.0 (29 Aralık 2026)

- Antrenmana "Geliyorum": Pano'daki "Sıradaki antrenman" kartında ve Program'da. Üye kaç kişinin ve hangi pacer'ın geleceğini görür
- Yönetim > Yoklama (Admin, Kaptan, Coach): gelenler tek dokunuşla işaretlenir, 3 haftadır gelmeyenler listelenir

## 1.20.0 (29 Aralık 2026)

- Yönetim > Hatırlatma: yapılacak işler. Admin, Kaptan ve Coach iş ekler, kimin yapacağını ve son günü yazar, tamamlar

## 1.19.0 (29 Aralık 2026)

- Yönetim > Hatırlatma: pacer doğum günleri. Admin, Kaptan ve Coach görür, Admin düzenler
- Doğum gününden bir gün önce 10.00'da bu kişilere bildirim gider
- Düzeltme: uygulama açıkken yeni yarış bildirimine dokununca Yarışlar sayfası açılır

## 1.18.0 (28 Aralık 2026)

- Yeni sekme: Yarışlar. Türkiye'deki yarışlar Yol ve Trail olarak ayrılır, arama ve şehir süzgeci var
- Üye yarış seçer, Pano'da "Yarışlarım" altında geri sayımla görür; kayıt olunca "Kayıt olundu" işaretler
- Her sabah 07.00'de Team Runbo, Koşu Ne Zaman, Passtiming ve TAF taranır; yeni yarışta program görevlilerine bildirim gider
- Herkese açık takvim sayfası: yarislar.html

## 1.17.0 (28 Aralık 2026)

- Misafir sayfasında ve üyenin Pano'sunda logolu "Bizi takip et" bölümü: Instagram, Strava, Garmin Connect, TikTok, sohbet grubu
- Yönetim > Tanıtım > Sosyal medya: adresler buradan değişir, her biri için "Misafirler de görsün" seçilir

## 1.16.1 (26 Aralık 2026)

- Koşucu hızlandı: turu 1,2 saniye ve her açılışta tamamlanıyor; bildirimden gelen beklemiyor

## 1.16.0 (26 Aralık 2026)

- Açılışta ve sayfa beklerken "Yükleniyor" yazısı yerine ortada nabız çizgisi; ışıkla birlikte minik bir koşucu ilerler
- Telefonunda hareketi azaltan kişide çizgi sabit durur

## 1.15.0 (25 Aralık 2026)

- Pano'da Ödüllerim: haftalık bağlılık (4, 8, 12, 26, 52 hafta) ve aylık km (50, 100, 150) rozetleri
- Hafta 2 ayrı günde en az 2 km'lik koşuyla tamamlanır; ayda bir hafta mola hakkı seriyi korur
- Yeni rozette kutlama ekranı; son kazanılan rozet profil düğmesinde görünür
- Haftayı 1 koşuyla geçirene Pazar 16.00'da hatırlatma

## 1.14.0 (25 Aralık 2026)

- Yönetim > Strava: koşu gönderisinin başlığı ve metni hazır gelir, kopyalanır (runzone5-hatirlatma projesi). Yalnızca Admin ile izin verilen Coach ve Kaptan görür

## 1.13.0 (25 Aralık 2026)

- Yönetim > Tanıtım > Sayfa düzeni: misafir sayfasındaki bölümler taşınır veya gizlenir
- Misafir sayfası: üstte etkinlikler (kaydı açılmayanlar dahil), altında haftalık antrenman tablosu

## 1.12.0 (25 Aralık 2026)

- Misafir sayfasında haftalık antrenman günleri, saatleri ve adresleri; Yönetim > Tanıtım'dan değiştirilir

## 1.11.0 (25 Aralık 2026)

- Yarışlar aylara göre: indirim kodu, kayıt linki, servis, konaklama, gezi gibi bilgiler ve WhatsApp grubu
- Yönetim: yarış formu bu alanlara göre yenilendi
- Etkinliklerde WhatsApp grubu düğmesi ve "Kayıt yakında" seçeneği; saati belli olmayan etkinlikte yalnızca gün yazar

## 1.10.0 (25 Aralık 2026)

- Program iki sekme: Antrenman programları ve Yarış programları
- Antrenman: haftalık ve aylık görünüm; yönetimde haftalık ve aylık toplu giriş
- Yarışlar: tarih, program ve WhatsApp grubuna katılma düğmesi (yalnızca üyeler görür)

## 1.9.0 (25 Aralık 2026)

- İndirim kodları Pano'da tek satır; dokununca pencerede açılır
- Kapalı bildirim kartı sarı renkte ve zil simgeli

## 1.8.0 (25 Aralık 2026)

- Bildirimi kapalı olan üyeye Pano'da hatırlatma kartı; "Sonra" denirse bir hafta çıkmaz
- "Koşuya katıldın mı?" sorusu bildirim gelmese de Pano'da görünür
- Yönetim > Üyeler: bildirimi kapalı olanlar işaretli

## 1.7.0 (25 Aralık 2026)

- Koşu bitince "Koşuya katıldın mı?" bildirimi. Dokununca hazır km düğmeleriyle koşu ekranı açılır
- O gün koşusunu girmiş olana bildirim gitmez

## 1.6.1 (25 Aralık 2026)

- Hazır vasıflar: Pacer, Kaptan, Coach, Sosyal Medya

## 1.6.0 (25 Aralık 2026)

- Vücut kitle endeksi: Gizle / Göster düğmesi ve Durum Değerlendirmesi

## 1.5.1 (25 Aralık 2026)

- Vücut kitle endeksi sonucu Pano'daki bölümün içinde görünür

## 1.5.0 (25 Aralık 2026)

- Pano: vücut kitle endeksi ve bel/boy oranı. Ölçüler yalnızca üyenin telefonunda durur, sunucuya gönderilmez

## 1.4.0 (25 Aralık 2026)

- Etkinlikte yeni katılım şekli: "Başka sayfada kayıt". "Kayıt ol" düğmesi verilen adresi açar
- Etkinlik açıklamasında satırlar ayrı görünür, adresler dokununca açılır

## 1.3.1 (25 Aralık 2026)

- Kaydırma kısa sayfalarda ve ekranın boş yerinde de çalışır
- Sekmeler beklemeden açılır, yeni bilgiler arkadan gelir

## 1.3.0 (25 Aralık 2026)

- Pano: son 4 hafta, yeniden eskiye, daha küçük görünüm
- Programda salı için tempo grupları, perşembe için 4 kulvar
- Hatırlatma bildirimleri: koşu günü 10.00, sabah koşularında bir akşam önce 20.00, etkinliklerde bir gün önce 10.00
- Ekranı sağa sola kaydırarak sekmeler arasında geçiş
- Hedefe göre değişen motive sözleri
- "Yarış indirimleri" bölümü "İndirim kodları" oldu, marka kodları da girilebilir
- Son koşu haftaların üstünde, yalnızca en yenisi; eskiler "Önceki koşular"da

## 1.2.0 (24 Aralık 2026)

- Koşucu haftalık ve aylık hedefini kendi panosundan belirler
- Yönetim > Hedefler: üyelerin haftalık ve aylık km toplamı, hedefi ve geçmiş aylar

## 1.1.0 (24 Aralık 2026)

- Program artık tarih ve adıyla liste halinde, yaklaşanlar üstte, geçmiş altta
- Yönetimde salı, perşembe ve pazar günleri hazır gelir

## 1.0.1 (24 Aralık 2026)

- Üst çubukta yazı yerine RunZone5 logosu

## 1.0.0 (24 Aralık 2026)

- Üyelik: e-posta ve telefonla kayıt, yönetici onayı, geçici şifre, vasıf ve izinler
- Pano: haftalık ve aylık hedef km, koşu kaydı, en iyi süreler
- Haftalık program, duyurular ve telefona bildirim
- Etkinlikler: tek dokunuşla katılım veya kayıt formu, 1-3 kişilik kayıt, ücret hesabı, IBAN ile ödeme bildirimi ve onayı
- Misafir sayfası: etkinlikler, üye avantajları, sponsorlar, yarış indirimleri, künye
- Google Sheet kopyası: üyeler `app_kayit`, özel etkinlikler ayrı dosya
- Yeni sürümün kendiliğinden yüklenmesi
