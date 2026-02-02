#!/bin/bash

# WAutoComm Mac Launch Script
# Bu script uygulamayı normal veya yönetici izinleri ile çalıştırır

echo "WAutoComm - Başlatılıyor..."
echo ""

# Uygulama yolunu belirle
APP_PATH="/Applications/WAutoComm.app/Contents/MacOS/WAutoComm"

# Uygulama var mı kontrol et
if [ ! -f "$APP_PATH" ]; then
    echo "Hata: WAutoComm uygulaması bulunamadı!"
    echo "Lütfen uygulamayı /Applications klasörüne kurun."
    exit 1
fi

echo "Çalıştırma seçenekleri:"
echo "1) Normal kullanıcı izinleri ile (önerilen)"
echo "2) Yönetici izinleri ile (sorun yaşarsanız)"
echo ""
read -p "Seçiminiz (1 veya 2): " choice

case $choice in
    1)
        echo "Normal kullanıcı izinleri ile başlatılıyor..."
        "$APP_PATH"
        ;;
    2)
        echo "Yönetici izinleri ile başlatılıyor..."
        echo "Şifrenizi girmeniz istenecek..."
        sudo "$APP_PATH"
        ;;
    *)
        echo "Geçersiz seçim. Normal mod ile başlatılıyor..."
        "$APP_PATH"
        ;;
esac

echo "WAutoComm kapatıldı." 