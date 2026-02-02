const { contextBridge, ipcRenderer } = require('electron')

// Güvenli API'yi expose et
contextBridge.exposeInMainWorld('electronAPI', {
  // WhatsApp işlemleri
  startWhatsApp: () => ipcRenderer.invoke('start-whatsapp'),
  sendMessages: (data) => ipcRenderer.invoke('send-messages', data),
  forgetWhatsApp: () => ipcRenderer.invoke('forget-whatsapp'),
  
          // Dosya işlemleri
        selectExcelFile: () => ipcRenderer.invoke('select-excel-file'),
        readExcelFile: (filePath) => ipcRenderer.invoke('read-excel-file', filePath),
  
  // Dil işlemleri
  changeLanguage: (language) => ipcRenderer.invoke('change-language', language),
  getCurrentLanguage: () => ipcRenderer.invoke('get-current-language'),
  
  // Event listeners
  onQRCode: (callback) => ipcRenderer.on('qr-code', callback),
  onWhatsAppReady: (callback) => ipcRenderer.on('whatsapp-ready', callback),
  onWhatsAppDisconnected: (callback) => ipcRenderer.on('whatsapp-disconnected', callback),
  onWhatsAppAuthFailure: (callback) => ipcRenderer.on('whatsapp-auth-failure', callback),
  onWhatsAppError: (callback) => ipcRenderer.on('whatsapp-error', callback),
  
  // Event listener'ları temizle
  removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel)
}) 