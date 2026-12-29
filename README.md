# Gece Açık Mahalle Fırını & Çay Ocağı

iPhone dikey ekranında (portrait, tek elle) akıcı çalışacak şekilde tasarlanmış, dışarıdan görsel/ses/yazı tipi dosyası gerektirmeyen, saf HTML/CSS/JS ile yapılmış sıcak atmosferli bir **Idle Tycoon** oyunu.

## Canlı Oyna (GitHub Pages)
https://ozgur-cyber.github.io/gece-firini/

## Özellikler
- **Gece Atmosferi & Canlı SVG Sahne:** Koyu lacivert gece gökyüzü, sıcak kehribar/altın tezgâh ışıkları, semaver ve fırın buhar/parlama efektleri, sıraya giren müşteriler, yüzen `+...₺` kazanç yazıları ve ilerledikçe büyüyen dükkân dekoru.
- **İstasyonlar & Otomasyon:** Çay Ocağı, Simit Tezgâhı, Poğaça & Börek Fırını, Künefe & Tatlı Standı ve Çırak/Garson/Baş Usta; `1x / 10x / MAX` toplu alım ve seviye eşik çarpanları (`10, 25, 50, 75, 100...`).
- **Yükseltmeler, Olaylar & Görevler:** 20 yükseltme, rastgele sıcak olaylar (`Altın Simit`, `Gece Vardiyası`, vb.), sıralı ve günlük ödüllü görevler.
- **Prestij (Şubeler) & Çevrimdışı Kazanç:** `Ümraniye -> Kadıköy -> Beşiktaş -> Taksim -> ...` şube geçişiyle kalıcı çarpan kazanma ve `localStorage` tabanlı otomatik kayıt + çevrimdışı kazanç penceresi.
- **Mobil & Ses:** `viewport-fit=cover`, `env(safe-area-inset-*)`, 4 sekmeli başparmak dostu alt panel ve Web Audio API ile üretilen ses efektleri (+ tek tuşla sessize alma).

## Testleri Çalıştırma
```bash
bash tests/run_all.sh
```
