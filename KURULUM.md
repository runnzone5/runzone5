# RunZone5 kurulum notları

Ekranlar GitHub Pages'te, veriler ve bildirimler Supabase'de çalışır.

## Yapılanlar
- Veritabanı: `supabase/1-veritabani.sql`, `2-bildirim.sql`, `3-zamanlayici.sql` (sırayla)
- Bildirim servisi: `supabase/functions/notify` (Verify JWT kapalı, yetkiyi kendi kontrol eder). Bildirim anahtarları ilk çağrıda kendiliğinden üretildi.
- Uygulama ayarları: `config.js`

## İlk yönetici
İlk kayıt olan hesap otomatik yönetici olur. Adresi paylaşmadan önce kendi kaydını yap.

## Şifremi unuttum e-postası (isteğe bağlı)
Supabase'in hazır e-postası yalnızca proje ekibine gider. Üyelere de gitmesi için **Authentication > SMTP Settings** bölümünde kendi e-posta servisini tanımla, sonra **Email Templates > Reset password** metnine ekle: `Şifre yenileme kodun: {{ .Token }}`

## Bilmen gerekenler
- Ücretsiz Supabase projesi yaklaşık 7 gün az kullanılırsa duraklatılabilir; panelden yeniden açılır. İndirilebilir yedek ücretsiz planda yok, üye listesini ara sıra Excel'e aktar.
- Üye adı, e-postası ve koşu kayıtları kişisel veridir (KVKK). Üyelere kısa bir aydınlatma metni sun.
- Adres değişirse üyeler uygulamayı yeniden ekleyip bildirimi yeniden açar.
