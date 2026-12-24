# RunZone5 kurulum notları

Ekranlar GitHub Pages'te, veriler ve bildirimler Supabase'de çalışır.

## Yapılanlar
- Veritabanı: `supabase` klasöründeki 1, 2, 4, 5, 6, 7, 8 ve en son 3 numaralı dosyalar
- Bildirim servisi: `supabase/functions/notify` (Verify JWT kapalı, yetkiyi kendi kontrol eder). Bildirim anahtarları ilk çağrıda kendiliğinden üretildi.
- Uygulama ayarları: `config.js`

## İlk yönetici
İlk kayıt olan hesap Admin olur. Diğer vasıf ve izinleri Admin, Yönetim > Yetkiler bölümünden verir.

## Şifre sıfırlama ve Google Sheet
Unutulan şifre, Yönetim > Üyeler > kişi > Şifre sıfırla ile yenilenir. Google Sheet kopyasının kodu: `google-sheet/Kod.gs`.

## Bilmen gerekenler
- Ücretsiz Supabase projesi yaklaşık 7 gün az kullanılırsa duraklatılabilir; panelden yeniden açılır. İndirilebilir yedek ücretsiz planda yok, üye listesini ara sıra Excel'e aktar.
- Üye adı, e-postası ve koşu kayıtları kişisel veridir (KVKK). Üyelere kısa bir aydınlatma metni sun.
- Adres değişirse üyeler uygulamayı yeniden ekleyip bildirimi yeniden açar.
