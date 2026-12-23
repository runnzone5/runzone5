# RunZone5 uygulaması: tasarım

**Amaç:** Üyeler haftalık programı, duyuruları, etkinlikleri ve kendi hedeflerini telefondan tek yerde görsün; yönetici hepsini kod bilmeden panelden yönetsin. Mağaza onayı beklenmesin.

## Yaklaşımlar
1. **Seçilen:** PWA + GitHub Pages + Supabase. Km ve süreleri üye girer, yönetici düzeltir.
2. Strava bağlantısı: izin süreci ve veri paylaşım kısıtları nedeniyle ikinci aşama.
3. Google Sheets/Apps Script: giriş, kişiye özel veri ve web bildirimi için zayıf.

## Onaylanan kurallar
- E-postayla kayıt; yönetici onaylamadan hiçbir içerik görünmez.
- Üye yalnızca kendi panosunu görür. Etkinlikte katılımcı sayısı herkese, isimler yöneticiye açık.
- Duyuru yayınlandığı an (veya planlanan saatte) bir kez bildirilir.
- Yönetici: üye onay/dondurma/yetki, program ve hafta kopyalama, duyuru, etkinlik ve liste aktarma, kişiye/gruba hedef, süre düzeltme.

## Kurulumda verilen kararlar
- Giriş e-posta + şifre ile. iPhone'da e-postadaki bağlantı ana ekrandaki uygulamayı değil Safari'yi açar.
- İlk kayıt olan hesap otomatik yöneticidir.
- Hedef kalıcıdır: değiştirilene kadar her hafta/ay geçerli. Haftalar pazartesi başlar.
- Mesafeler: 5K, 10K, yarı maraton, maraton.
- Grup, üyeye yazılan serbest bir etikettir; program satırı bir gruba özel olabilir.
- Yetki kontrolü ekranda değil veritabanında yapılır (RLS). Kontenjan veritabanında kilitlenir.
- Derleme adımı yok; dosyalar GitHub Pages'e olduğu gibi yüklenir. `config.js` boşsa demo modu açılır.

## Kapsam dışı (şimdilik)
Strava, ödeme, sohbet, sıralama tablosu, mağaza paketi.
