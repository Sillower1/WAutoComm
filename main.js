const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron')
const path = require('path')
const { Client, LocalAuth } = require('whatsapp-web.js')
const qrcode = require('qrcode')
const fs = require('fs')
const XLSX = require('xlsx')

// Dil desteği
let currentLanguage = 'tr'
let translations = {}

function loadTranslations() {
  try {
    const trPath = path.join(__dirname, 'locales', 'tr.json')
    const enPath = path.join(__dirname, 'locales', 'en.json')
    
    if (fs.existsSync(trPath)) {
      translations.tr = JSON.parse(fs.readFileSync(trPath, 'utf8'))
    }
    if (fs.existsSync(enPath)) {
      translations.en = JSON.parse(fs.readFileSync(enPath, 'utf8'))
    }
    
    console.log('Translations loaded:', Object.keys(translations))
  } catch (error) {
    console.error('Translation loading error:', error)
  }
}

function t(key, lang = currentLanguage) {
  return translations[lang]?.[key] || key
}

let mainWindow
let whatsappClient = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'WAutoComm - Enterprise WhatsApp Messaging Solution',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
    titleBarStyle: 'default',
    show: false
  })

  // Uygulama hazır olduğunda göster
  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
  })

  // HTML dosyasını yükle
  const htmlPath = path.join(__dirname, 'renderer', 'index.html')
  console.log('HTML dosya yolu:', htmlPath)
  console.log('ASAR durumu:', process.defaultApp ? 'Development' : 'Production')
  mainWindow.loadFile(htmlPath)

  // Development modunda DevTools aç
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools()
  }
  
  // DevTools sadece development modunda aç
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools()
  }
  
  // Window kapatıldığında cleanup
  mainWindow.on('closed', async () => {
    console.log('Main window kapatıldı')
    mainWindow = null
    
    // WhatsApp client'ı temizle
    if (whatsappClient) {
      try {
        console.log('WhatsApp client destroy ediliyor...')
        await whatsappClient.destroy()
        whatsappClient = null
        console.log('WhatsApp client destroy edildi')
      } catch (error) {
        console.error('WhatsApp client destroy hatası:', error)
      }
    }
  })
}

// WhatsApp client başlat
async function initializeWhatsApp() {
  console.log('WhatsApp client başlatılıyor...')
  console.log('App packaged:', app.isPackaged)
  console.log('Current directory:', __dirname)
  
  // ASAR uyumlu konfigürasyon
  const puppeteerArgs = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu',
    '--no-first-run',
    '--disable-extensions',
    '--disable-default-apps',
    '--disable-sync',
    '--disable-translate',
    '--hide-scrollbars',
    '--mute-audio',
    '--no-default-browser-check',
    '--disable-web-security',
    '--disable-features=VizDisplayCompositor',
    '--disable-ipc-flooding-protection',
    '--disable-blink-features=AutomationControlled',
    '--disable-features=TranslateUI',
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-gpu-sandbox',
    '--disable-software-rasterizer',
    '--disable-dev-shm-usage',
    '--disable-background-networking',
    '--disable-client-side-phishing-detection',
    '--disable-hang-monitor',
    '--disable-prompt-on-repost',
    '--disable-web-resources',
    '--metrics-recording-only',
    '--safebrowsing-disable-auto-update',
    '--enable-automation',
    '--password-store=basic',
    '--use-mock-keychain'
  ]

  // Puppeteer executable path'ini belirle
  let executablePath = null
  if (app.isPackaged) {
    // Build edilmiş uygulamada unpack edilen Chrome'u kullan
    executablePath = path.join(__dirname, '..', 'app.asar.unpacked', 'node_modules', 'puppeteer-core', '.local-chromium', 'win64-1045629', 'chrome-win', 'chrome.exe')
    console.log('Chrome executable path:', executablePath)
  }

  whatsappClient = new Client({
    authStrategy: new LocalAuth({
      clientId: 'wautocomm-desktop',
      dataPath: app.isPackaged ? path.join(app.getPath('userData'), '.wwebjs_auth') : undefined
    }),
    puppeteer: {
      headless: true,
      args: puppeteerArgs,
      timeout: 60000, // 60 saniye timeout
      protocolTimeout: 60000,
      executablePath: executablePath
    }
  })

  whatsappClient.on('qr', async (qr) => {
    try {
      console.log('=== QR kod alındı ===')
      console.log('QR kod uzunluğu:', qr.length)
      const qrDataURL = await qrcode.toDataURL(qr)
      console.log('QR kod oluşturuldu, gönderiliyor...')
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('qr-code', qrDataURL)
        console.log('QR kod renderer\'a gönderildi')
      }
    } catch (error) {
      console.error('QR kod oluşturma hatası:', error)
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('whatsapp-error', 'QR kod oluşturulamadı: ' + error.message)
      }
    }
  })

  whatsappClient.on('ready', () => {
    console.log('WhatsApp bağlantısı hazır!')
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('whatsapp-ready')
    }
  })

  whatsappClient.on('loading_screen', (percent, message) => {
    console.log('Yükleniyor:', percent, '%', message)
    console.log('Loading screen event triggered')
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('whatsapp-loading', { percent, message })
    }
  })

  whatsappClient.on('authenticated', () => {
    console.log('WhatsApp kimlik doğrulandı!')
    console.log('Auth data path:', app.isPackaged ? path.join(app.getPath('documents'), 'WAutoComm', '.wwebjs_auth') : 'default')
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('whatsapp-authenticated')
    }
  })

  whatsappClient.on('disconnected', () => {
    console.log('WhatsApp bağlantısı kesildi!')
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('whatsapp-disconnected')
    }
  })

  whatsappClient.on('auth_failure', (msg) => {
    console.error('WhatsApp kimlik doğrulama hatası:', msg)
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('whatsapp-auth-failure', msg)
    }
  })

  whatsappClient.on('loading_screen', (percent, message) => {
    console.log('Yükleniyor:', percent, '%', message)
  })

  try {
    console.log('WhatsApp client başlatılıyor...')
    console.log('App packaged:', app.isPackaged)
    console.log('Current directory:', __dirname)
    console.log('Process argv:', process.argv)
    console.log('Node version:', process.version)
    console.log('Platform:', process.platform)
    console.log('Puppeteer args:', puppeteerArgs)
    
    // WhatsApp client'ı başlat
    console.log('initialize() çağrılıyor...')
    await whatsappClient.initialize()
    console.log('WhatsApp client başlatıldı')
  } catch (error) {
    console.error('WhatsApp client başlatma hatası:', error)
    console.error('Error stack:', error.stack)
    console.error('Error name:', error.name)
    console.error('Error message:', error.message)
    console.error('Error code:', error.code)
    console.error('Error errno:', error.errno)
    console.error('Error syscall:', error.syscall)
    
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('whatsapp-error', error.message)
    }
  }
}

// IPC Handlers
ipcMain.handle('start-whatsapp', async () => {
  console.log('=== start-whatsapp IPC handler called ===')
  console.log('Current time:', new Date().toISOString())
  console.log('WhatsApp client exists:', !!whatsappClient)
  
  if (!whatsappClient) {
    console.log('Initializing WhatsApp client...')
    try {
      await initializeWhatsApp()
      console.log('WhatsApp client initialized successfully')
    } catch (error) {
      console.error('WhatsApp client initialization failed:', error)
      return { success: false, error: error.message }
    }
  } else {
    console.log('WhatsApp client already exists')
  }
  
  console.log('=== start-whatsapp IPC handler completed ===')
  return { success: true }
})

// Dil değiştirme
ipcMain.handle('change-language', (event, language) => {
  console.log('Language change requested:', language)
  currentLanguage = language
  
  // Tüm çevirileri gönder
  const allTranslations = {}
  Object.keys(translations[language] || {}).forEach(key => {
    allTranslations[key] = t(key, language)
  })
  
  return { success: true, translations: allTranslations }
})

// Mevcut dili al
ipcMain.handle('get-current-language', () => {
  return { language: currentLanguage }
})

// WhatsApp bağlantısını unut
ipcMain.handle('forget-whatsapp', async () => {
  try {
    if (whatsappClient) {
      await whatsappClient.destroy()
      whatsappClient = null
    }
    
    // Auth dosyalarını sil
    const fs = require('fs')
    const path = require('path')
    const authDir = path.join(__dirname, '.wwebjs_auth')
    const userDataDir = path.join(app.getPath('userData'), '.wwebjs_auth')
    
    if (fs.existsSync(authDir)) {
      fs.rmSync(authDir, { recursive: true, force: true })
      console.log('WhatsApp auth dosyaları silindi')
    }
    
    if (fs.existsSync(userDataDir)) {
      fs.rmSync(userDataDir, { recursive: true, force: true })
      console.log('WhatsApp userData auth dosyaları silindi')
    }
    
    // Kısa bir bekleme süresi
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    // Yeni client başlat
    initializeWhatsApp()
    
    // QR kod event'ini tetikle
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('qr-code', null)
      }
    }, 2000)
    
    return { success: true, message: 'WhatsApp bağlantısı sıfırlandı' }
  } catch (error) {
    console.error('WhatsApp unutma hatası:', error)
    return { success: false, error: error.message }
  }
})

ipcMain.handle('send-messages', async (event, { phoneNumbers, message }) => {
  if (!whatsappClient) {
    return { success: false, error: 'WhatsApp bağlantısı yok' }
  }

  try {
    const results = []
    
    for (const phoneNumber of phoneNumbers) {
      try {
        // Telefon numarasını normalize et
        let normalizedNumber = phoneNumber.replace(/\D/g, '')
        
        // Türkiye numarası için +90 ekle
        if (normalizedNumber.startsWith('0')) {
          normalizedNumber = '90' + normalizedNumber.substring(1)
        } else if (!normalizedNumber.startsWith('90')) {
          normalizedNumber = '90' + normalizedNumber
        }
        
        const chatId = normalizedNumber + '@c.us'
        console.log('Mesaj gönderiliyor:', chatId, message)
        
        await whatsappClient.sendMessage(chatId, message)
        
        results.push({
          success: true,
          phoneNumber: phoneNumber,
          message: 'Mesaj başarıyla gönderildi'
        })
        
        console.log('Mesaj başarıyla gönderildi:', phoneNumber)
        
        // Rate limiting - 3 saniye bekle
        await new Promise(resolve => setTimeout(resolve, 3000))
        
      } catch (error) {
        console.error('Mesaj gönderme hatası:', phoneNumber, error.message)
        results.push({
          success: false,
          phoneNumber: phoneNumber,
          error: error.message
        })
      }
    }
    
    return { success: true, results }
  } catch (error) {
    console.error('Genel hata:', error.message)
    return { success: false, error: error.message }
  }
})

        ipcMain.handle('select-excel-file', async () => {
          const result = await dialog.showOpenDialog(mainWindow, {
            properties: ['openFile'],
            filters: [
              { name: 'Excel Files', extensions: ['xlsx', 'xls'] }
            ]
          })

          if (!result.canceled) {
            return result.filePaths[0]
          }
          return null
        })

        // Excel dosyasından telefon numaralarını oku
        ipcMain.handle('read-excel-file', async (event, filePath) => {
          try {
            const workbook = XLSX.readFile(filePath)
            const sheetName = workbook.SheetNames[0]
            const worksheet = workbook.Sheets[sheetName]
            const data = XLSX.utils.sheet_to_json(worksheet, { header: 1 })

            // İlk satırı başlık olarak kabul et
            const headers = data[0] || []
            const phoneColumnIndex = headers.findIndex(header => 
              header && header.toString().toLowerCase().includes('telefon')
            )

            if (phoneColumnIndex === -1) {
              throw new Error('Excel dosyasında "Telefon" sütunu bulunamadı')
            }

            // Telefon numaralarını çıkar (başlık satırını atla)
            const phoneNumbers = []
            for (let i = 1; i < data.length; i++) {
              const row = data[i]
              if (row && row[phoneColumnIndex]) {
                const phone = row[phoneColumnIndex].toString().trim()
                if (phone) {
                  phoneNumbers.push(phone)
                }
              }
            }

            console.log(`${phoneNumbers.length} telefon numarası okundu`)
            return { success: true, phoneNumbers }
          } catch (error) {
            console.error('Excel okuma hatası:', error)
            return { success: false, error: error.message }
          }
        })



// App events
app.whenReady().then(() => {
  console.log('App ready event triggered')
  
  // Mac için izin kontrolü (opsiyonel)
  if (process.platform === 'darwin') {
    checkMacPermissions()
  }
  
  // Dil dosyalarını yükle
  loadTranslations()
  
  // Menü çubuğunu kaldır
  const { Menu } = require('electron')
  Menu.setApplicationMenu(null)
  
  createWindow()
  
  // WhatsApp'ı manuel olarak başlat (otomatik başlatma kapatıldı)
  console.log('App ready - WhatsApp will be started manually')
})

// Mac için izin kontrolü (opsiyonel)
function checkMacPermissions() {
  const { exec } = require('child_process')
  
  exec('whoami', (error, stdout, stderr) => {
    if (error) {
      console.error('Mac permission check error:', error)
      return
    }
    
    const username = stdout.trim()
    console.log('Current Mac user:', username)
    
    // Root kontrolü (yönetici)
    if (username === 'root') {
      console.log('Running as root (admin) - Full permissions available')
    } else {
      console.log('Running as regular user - Using entitlements for permissions')
      
      // Opsiyonel bilgi mesajı (sadece ilk çalıştırmada)
      const { dialog } = require('electron')
      dialog.showMessageBox({
        type: 'info',
        title: 'WAutoComm Başlatıldı',
        message: 'Uygulama normal kullanıcı izinleri ile çalışıyor.',
        detail: 'Eğer izin sorunları yaşarsanız, uygulamayı yönetici olarak çalıştırmayı deneyebilirsiniz.',
        buttons: ['Tamam'],
        defaultId: 0
      })
    }
  })
}

app.on('window-all-closed', async () => {
  console.log('Tüm window\'lar kapatıldı')
  
  // WhatsApp client'ı temizle
  if (whatsappClient) {
    try {
      console.log('WhatsApp client destroy ediliyor...')
      await whatsappClient.destroy()
      whatsappClient = null
      console.log('WhatsApp client destroy edildi')
    } catch (error) {
      console.error('WhatsApp client destroy hatası:', error)
    }
  }
  
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.on('before-quit', async () => {
  console.log('App kapatılıyor, cleanup yapılıyor...')
  
  // WhatsApp client'ı temizle
  if (whatsappClient) {
    try {
      console.log('WhatsApp client destroy ediliyor...')
      await whatsappClient.destroy()
      whatsappClient = null
      console.log('WhatsApp client destroy edildi')
    } catch (error) {
      console.error('WhatsApp client destroy hatası:', error)
    }
  }
  
  // Tüm browser window'ları kapat
  const windows = BrowserWindow.getAllWindows()
  for (const window of windows) {
    if (!window.isDestroyed()) {
      window.destroy()
    }
  }
  
  console.log('Cleanup tamamlandı')
}) 