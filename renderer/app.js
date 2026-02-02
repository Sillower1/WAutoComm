// Global variables
let selectedFilePath = null;
let phoneNumbersFromFile = [];
let sendingQueue = [];
let isSending = false;
let sendingInterval = null;

// DOM elements
const statusBadge = document.getElementById('status-badge');
const qrSection = document.getElementById('qr-section');
const qrContainer = document.getElementById('qr-container');
const selectFileButton = document.getElementById('select-file');
const selectedFileSpan = document.getElementById('selected-file');
const phoneNumbersInput = document.getElementById('phone-numbers');
const messageInput = document.getElementById('message');
const sendButton = document.getElementById('send-button');
const messageForm = document.getElementById('message-form');
const resultsSection = document.getElementById('results');
const resultsContent = document.getElementById('results-content');
const forgetButton = document.getElementById('forget-button');

const langTrButton = document.getElementById('lang-tr');
const langEnButton = document.getElementById('lang-en');

// Dil değişkenleri
let currentLanguage = 'tr';
let translations = {};

// Initialize app
document.addEventListener('DOMContentLoaded', async () => {
    await initializeLanguage();
    initializeEventListeners();
    startWhatsApp();
});

// Dil başlatma
async function initializeLanguage() {
    try {
        const result = await window.electronAPI.getCurrentLanguage();
        currentLanguage = result.language;
        updateLanguageButtons();
    } catch (error) {
        console.error('Language initialization error:', error);
    }
}

// Dil değiştirme
async function changeLanguage(language) {
    try {
        const result = await window.electronAPI.changeLanguage(language);
        if (result.success) {
            currentLanguage = language;
            translations = result.translations;
            updateLanguageButtons();
            updateUIText();
        }
    } catch (error) {
        console.error('Language change error:', error);
    }
}

// Dil butonlarını güncelle
function updateLanguageButtons() {
    if (currentLanguage === 'tr') {
        langTrButton.className = 'px-2 py-1 bg-blue-600/20 text-blue-300 rounded hover:bg-blue-600/30 transition-all duration-200 text-xs border border-blue-500/30';
        langEnButton.className = 'px-2 py-1 bg-gray-600/20 text-gray-300 rounded hover:bg-gray-600/30 transition-all duration-200 text-xs border border-gray-500/30';
    } else {
        langTrButton.className = 'px-2 py-1 bg-gray-600/20 text-gray-300 rounded hover:bg-gray-600/30 transition-all duration-200 text-xs border border-gray-500/30';
        langEnButton.className = 'px-2 py-1 bg-blue-600/20 text-blue-300 rounded hover:bg-blue-600/30 transition-all duration-200 text-xs border border-blue-500/30';
    }
}

// UI metinlerini güncelle
function updateUIText() {
    // Tüm data-i18n elementlerini güncelle
    document.querySelectorAll('[data-i18n]').forEach(element => {
        const key = element.getAttribute('data-i18n');
        const translation = translations[key];
        if (translation) {
            element.textContent = translation;
        }
    });
    
    // Placeholder'ları güncelle
    document.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
        const key = element.getAttribute('data-i18n-placeholder');
        const translation = translations[key];
        if (translation) {
            element.placeholder = translation;
        }
    });
    
    // Status badge özel durumu
    const statusText = statusBadge.querySelector('span')?.textContent || '';
    if (statusText.includes('Bağlanıyor') || statusText.includes('Connecting')) {
        updateStatus(translations.status_connecting || 'Connecting...', 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30', 'bg-yellow-400');
    }
}

function initializeEventListeners() {
    // File selection
    selectFileButton.addEventListener('click', selectExcelFile);

    // Form submission
    messageForm.addEventListener('submit', handleSubmit);

    // Forget button
    forgetButton.addEventListener('click', handleForgetWhatsApp);

    // Language buttons
    langTrButton.addEventListener('click', () => changeLanguage('tr'));
    langEnButton.addEventListener('click', () => changeLanguage('en'));

    // WhatsApp events
    window.electronAPI.onQRCode((event, qrDataURL) => {
        showQRCode(qrDataURL);
    });

    window.electronAPI.onWhatsAppReady(() => {
        updateStatus('Bağlı', 'bg-green-500/20 text-green-300 border-green-500/30', 'bg-green-400');
        hideQRCode();
        showForgetButton();
    });

    window.electronAPI.onWhatsAppDisconnected(() => {
        updateStatus('Bağlantı Kesildi', 'bg-red-500/20 text-red-300 border-red-500/30', 'bg-yellow-400');
        showQRCode();
        hideForgetButton();
    });

    window.electronAPI.onWhatsAppAuthFailure((event, message) => {
        updateStatus('Kimlik doğrulama hatası', 'bg-red-500/20 text-red-300 border-red-500/30', 'bg-red-400');
        alert('WhatsApp kimlik doğrulama hatası: ' + message);
    });

    window.electronAPI.onWhatsAppError((event, error) => {
        updateStatus('Bağlantı hatası', 'bg-red-500/20 text-red-300 border-red-500/30', 'bg-red-400');
        console.error('WhatsApp hatası:', error);
    });
}

async function startWhatsApp() {
    try {
        console.log('Renderer: startWhatsApp called')
        console.log('Renderer: electronAPI available:', !!window.electronAPI)
        console.log('Renderer: startWhatsApp method available:', !!window.electronAPI.startWhatsApp)
        
        updateStatus('Bağlanıyor...', 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30', 'bg-yellow-400');
        const result = await window.electronAPI.startWhatsApp();
        console.log('Renderer: startWhatsApp result:', result)
    } catch (error) {
        console.error('Renderer: WhatsApp başlatma hatası:', error);
        console.error('Renderer: Error name:', error.name);
        console.error('Renderer: Error message:', error.message);
        console.error('Renderer: Error stack:', error.stack);
        updateStatus('Bağlantı hatası', 'bg-red-500/20 text-red-300 border-red-500/30', 'bg-red-400');
    }
}

async function selectExcelFile() {
    try {
        const filePath = await window.electronAPI.selectExcelFile();
        if (filePath) {
            selectedFilePath = filePath;
            const fileName = filePath.split('/').pop() || filePath.split('\\').pop();
            selectedFileSpan.textContent = fileName;

            // Excel dosyasını oku ve telefon numaralarını çıkar
            await readExcelFile(filePath);
        }
    } catch (error) {
        console.error('Dosya seçme hatası:', error);
        alert('Dosya seçilirken hata oluştu');
    }
}

async function readExcelFile(filePath) {
    try {
        const result = await window.electronAPI.readExcelFile(filePath);
        
        if (result.success) {
            phoneNumbersFromFile = result.phoneNumbers;
            console.log(`${phoneNumbersFromFile.length} telefon numarası okundu:`, phoneNumbersFromFile);
            
            // Kullanıcıya bilgi ver
            const fileName = filePath.split('/').pop() || filePath.split('\\').pop();
            alert(`✅ ${fileName} dosyasından ${phoneNumbersFromFile.length} telefon numarası okundu!`);
        } else {
            alert(`❌ Excel okuma hatası: ${result.error}`);
            phoneNumbersFromFile = [];
        }
    } catch (error) {
        console.error('Excel okuma hatası:', error);
        alert('Excel dosyası okunurken hata oluştu');
        phoneNumbersFromFile = [];
    }
}

async function handleSubmit(e) {
    e.preventDefault();

    const message = messageInput.value.trim();
    const manualNumbers = phoneNumbersInput.value.trim();

    if (!message) {
        alert('Lütfen bir mesaj girin');
        return;
    }

    if (!manualNumbers && phoneNumbersFromFile.length === 0) {
        alert('Lütfen telefon numaraları girin veya Excel dosyası seçin');
        return;
    }

    // Telefon numaralarını birleştir ve normalize et
    const allNumbers = [];

    if (manualNumbers) {
        const numbers = manualNumbers.split(',').map(n => n.trim()).filter(n => n);
        allNumbers.push(...numbers.map(normalizePhoneNumber));
    }

    if (phoneNumbersFromFile.length > 0) {
        allNumbers.push(...phoneNumbersFromFile.map(normalizePhoneNumber));
    }

    if (allNumbers.length === 0) {
        alert('Hiçbir geçerli telefon numarası bulunamadı');
        return;
    }

    // Mesaj gönderme
    await sendMessages(allNumbers, message);
}

async function sendMessages(phoneNumbers, message) {
    try {
        // Mesajları kuyruğa ekle
        sendingQueue = phoneNumbers.map(phoneNumber => ({
            phoneNumber,
            message
        }));
        
        // Gönderim başlat
        startSendingQueue();
        
        // Form'u temizle
        messageForm.reset();
        selectedFilePath = null;
        selectedFileSpan.textContent = translations.no_file_selected || 'Dosya seçilmedi';
        phoneNumbersFromFile = [];
        
    } catch (error) {
        console.error('Mesaj gönderme hatası:', error);
        alert(translations.message_send_error || 'Mesaj gönderilirken hata oluştu');
    }
}

async function startSendingQueue() {
    if (isSending || sendingQueue.length === 0) return;
    
    isSending = true;
    sendButton.disabled = true;
    
    const totalMessages = sendingQueue.length;
    let currentIndex = 0;
    
    // Progress bar ve sayaç ekle
    addProgressBar();
    
    for (let i = 0; i < sendingQueue.length; i++) {
        const item = sendingQueue[i];
        currentIndex = i + 1;
        
        // Progress güncelle
        updateProgress(currentIndex, totalMessages);
        
        try {
            // Mesajı gönder
            const result = await window.electronAPI.sendMessages({
                phoneNumbers: [item.phoneNumber],
                message: item.message
            });
            
            // Sonucu göster
            if (result.success) {
                showResults(result.results);
            }
            
            // Son mesaj değilse 1 dakika bekle
            if (i < sendingQueue.length - 1) {
                await waitWithCountdown(60); // 60 saniye
            }
            
        } catch (error) {
            console.error('Mesaj gönderme hatası:', error);
            // Hata durumunda da devam et
        }
    }
    
    // Gönderim tamamlandı
    isSending = false;
    sendButton.disabled = false;
    removeProgressBar();
    
    // Tamamlandı mesajı
    alert(translations.sending_complete || 'Tüm mesajlar gönderildi!');
}

function addProgressBar() {
    // Mevcut progress bar varsa kaldır
    removeProgressBar();
    
    const progressContainer = document.createElement('div');
    progressContainer.id = 'progress-container';
    progressContainer.className = 'fixed top-4 left-1/2 transform -translate-x-1/2 bg-black/80 backdrop-blur-sm rounded-lg p-4 z-50';
    progressContainer.innerHTML = `
        <div class="flex items-center space-x-3">
            <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-green-400"></div>
            <div class="text-white">
                <div id="progress-text" class="font-medium">Gönderiliyor...</div>
                <div id="countdown-text" class="text-sm text-gray-300">Sonraki mesaj 60 saniye sonra</div>
            </div>
        </div>
    `;
    
    document.body.appendChild(progressContainer);
}

function updateProgress(current, total) {
    const progressText = document.getElementById('progress-text');
    if (progressText) {
        const text = translations.sending_progress || 'Gönderiliyor... ({current}/{total})';
        progressText.textContent = text.replace('{current}', current).replace('{total}', total);
    }
}

function updateCountdown(seconds) {
    const countdownText = document.getElementById('countdown-text');
    if (countdownText) {
        const text = translations.next_message_in || 'Sonraki mesaj {seconds} saniye sonra';
        countdownText.textContent = text.replace('{seconds}', seconds);
    }
}

function removeProgressBar() {
    const progressContainer = document.getElementById('progress-container');
    if (progressContainer) {
        progressContainer.remove();
    }
}

function waitWithCountdown(seconds) {
    return new Promise((resolve) => {
        let remaining = seconds;
        
        const interval = setInterval(() => {
            updateCountdown(remaining);
            remaining--;
            
            if (remaining < 0) {
                clearInterval(interval);
                resolve();
            }
        }, 1000);
    });
}

function showQRCode(qrDataURL) {
    qrSection.classList.remove('hidden');
    if (qrDataURL) {
        qrContainer.innerHTML = `<img src="${qrDataURL}" alt="QR Code" class="w-64 h-64" />`;
    }
    updateStatus('QR kod bekleniyor', 'bg-blue-500/20 text-blue-300 border-blue-500/30', 'bg-yellow-400');
}

function hideQRCode() {
    qrSection.classList.add('hidden');
}

function updateStatus(text, colorClass, dotColor) {
    statusBadge.className = `inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${colorClass} no-drag`;
    statusBadge.innerHTML = `
        <div class="w-2 h-2 rounded-full mr-2 ${dotColor} ${text === 'Bağlı' || text === 'Connected' ? 'animate-pulse' : 'animate-pulse-slow'}"></div>
        <span data-i18n="status_text">${text}</span>
    `;
}

function showResults(results) {
    resultsSection.classList.remove('hidden');
    resultsContent.innerHTML = '';

    results.forEach(result => {
        const resultElement = document.createElement('div');
        resultElement.className = `p-4 rounded-lg border ${
            result.success
                ? 'bg-green-500/10 border-green-500/30'
                : 'bg-red-500/10 border-red-500/30'
        }`;

        resultElement.innerHTML = `
            <div class="flex items-center justify-between">
                <span class="font-medium text-white">${result.phoneNumber}</span>
                <div class="flex items-center">
                    ${result.success ? 
                        '<svg class="w-5 h-5 text-green-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>' :
                        '<svg class="w-5 h-5 text-red-400 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>'
                    }
                    <span class="text-sm ${result.success ? 'text-green-300' : 'text-red-300'}">
                        ${result.success ? 'Başarılı' : 'Hata'}
                    </span>
                </div>
            </div>
            ${result.error ? `<p class="text-sm text-red-300 mt-2">${result.error}</p>` : ''}
        `;

        resultsContent.appendChild(resultElement);
    });
}



// WhatsApp bağlantısını unut
async function handleForgetWhatsApp() {
    if (confirm('WhatsApp bağlantısını sıfırlamak istediğinizden emin misiniz? Bu işlem geri alınamaz.')) {
        try {
            updateStatus('Sıfırlanıyor...', 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30', 'bg-yellow-400');
            hideForgetButton();

            const result = await window.electronAPI.forgetWhatsApp();

            if (result.success) {
                alert('✅ WhatsApp bağlantısı sıfırlandı! Yeni QR kod bekleniyor...');
                updateStatus('QR kod bekleniyor', 'bg-blue-500/20 text-blue-300 border-blue-500/30', 'bg-yellow-400');
            } else {
                alert('❌ Sıfırlama hatası: ' + result.error);
                updateStatus('Bağlı', 'bg-green-500/20 text-green-300 border-green-500/30', 'bg-green-400');
                showForgetButton();
            }
        } catch (error) {
            alert('❌ Sıfırlama hatası: ' + error.message);
            updateStatus('Bağlı', 'bg-green-500/20 text-green-300 border-green-500/30', 'bg-green-400');
            showForgetButton();
        }
    }
}

// Forget butonunu göster/gizle
function showForgetButton() {
    forgetButton.classList.remove('hidden');
}

function hideForgetButton() {
    forgetButton.classList.add('hidden');
}

// Utility functions
function normalizePhoneNumber(phone) {
    phone = phone.replace(/\D/g, '');
    if (phone.startsWith('0')) {
        return '+9' + phone;
    } else if (!phone.startsWith('90')) {
        return '+90' + phone;
    } else {
        return '+' + phone;
    }
} 