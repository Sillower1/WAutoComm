# WAutoComm - Mac Kurulum ve Kullanım Kılavuzu

## 🍎 Mac Kurulumu

### Otomatik Kurulum (Önerilen)
1. `WAutoComm.dmg` dosyasını çift tıklayın
2. Açılan pencerede `WAutoComm.app` dosyasını `Applications` klasörüne sürükleyin
3. `Applications` klasöründen uygulamayı başlatın

### Manuel Kurulum
```bash
# Terminal'de
cd /path/to/WAutoComm
npm install
npm run build:mac
```

## 🔐 İzin Yönetimi

### Normal Kullanım (Önerilen)
- Uygulama normal kullanıcı izinleri ile çalışır
- Entitlements dosyası gerekli izinleri sağlar
- Güvenli ve kullanıcı dostu

### Yönetici İzinleri (Gerekirse)
Eğer izin sorunları yaşarsanız:

#### Terminal ile:
```bash
sudo /Applications/WAutoComm.app/Contents/MacOS/WAutoComm
```

#### Launch Script ile:
```bash
chmod +x launch-mac-admin.sh
./launch-mac-admin.sh
```

## ⚠️ Güvenlik Uyarıları

### İlk Çalıştırma
- macOS "Güvenilmeyen geliştirici" uyarısı gösterebilir
- System Preferences > Security & Privacy > General
- "Yine de aç" seçeneğini tıklayın

### Gatekeeper
- macOS güvenlik sistemi uygulamayı engelleyebilir
- Bu normal bir durumdur
- Kullanıcı onayı ile çözülür

## 🔧 Sorun Giderme

### Uygulama Açılmıyor
1. System Preferences > Security & Privacy kontrol edin
2. "Yine de aç" seçeneğini deneyin
3. Uygulamayı yeniden başlatın

### WhatsApp Bağlantı Sorunu
1. İnternet bağlantınızı kontrol edin
2. QR kodu tekrar okutmayı deneyin
3. Uygulamayı yeniden başlatın

### İzin Sorunları
1. Normal kullanıcı modunda çalıştırmayı deneyin
2. Gerekirse yönetici modunu kullanın
3. Entitlements dosyasının doğru olduğundan emin olun

## 📱 Kullanım

1. Uygulamayı başlatın
2. WhatsApp QR kodunu telefonunuzla okutun
3. Bağlantı kurulduktan sonra mesaj göndermeye başlayın
4. Excel dosyası veya manuel telefon numaraları kullanabilirsiniz

## 🌐 Destek

Sorun yaşarsanız:
- Uygulama loglarını kontrol edin
- Farklı izin modlarını deneyin
- WhatsApp Web'in çalıştığından emin olun

## 🔄 Güncellemeler

Yeni versiyonlar için:
1. Eski uygulamayı kaldırın
2. Yeni DMG dosyasını indirin
3. Yukarıdaki kurulum adımlarını tekrarlayın 