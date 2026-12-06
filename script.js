const utcClockEl = document.getElementById('utcClock');
const strikeInput = document.getElementById('strikeTime');
const rallyInput = document.getElementById('rallyTime');
const marchInput = document.getElementById('marchTime');
const startRallyOutput = document.getElementById('startRallyTime');
const scheduleBtn = document.getElementById('scheduleBtn');
const copyBtn = document.getElementById('copyBtn');
const countdownEl = document.getElementById('countdownText');

let targetLaunchSeconds = null;

// Автоматическая расстановка двоеточий при вводе цифр
function formatTimeMask(inputEl) {
    const raw = inputEl.value;
    const digits = raw.replace(/\D/g, '').slice(0, 6);

    // Если пользователь вводит двоеточия сам, оставляем ручной ввод до 8 символов
    if (raw.includes(':') && digits.length <= 4) {
        return;
    }

    if (digits.length > 4) {
        inputEl.value = `${digits.slice(0, 2)}:${digits.slice(2, 4)}:${digits.slice(4, 6)}`;
    } else if (digits.length > 2) {
        inputEl.value = `${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
    } else {
        inputEl.value = digits;
    }
}

function parseTimeToSeconds(timeStr) {
    const cleanStr = timeStr.trim();
    if (!cleanStr) return null;

    const parts = cleanStr.split(':').map(Number);
    if (parts.some(isNaN)) return null;

    if (parts.length === 3) {
        const [h, m, s] = parts;
        if (m >= 60 || s >= 60 || h < 0 || m < 0 || s < 0) return null;
        return h * 3600 + m * 60 + s;
    } else if (parts.length === 2) {
        const [m, s] = parts;
        if (s >= 60 || m < 0 || s < 0) return null;
        return m * 60 + s;
    }
    return null;
}

function formatSecondsToTime(totalSeconds) {
    const daySeconds = 86400;
    let normalized = ((totalSeconds % daySeconds) + daySeconds) % daySeconds;

    const h = Math.floor(normalized / 3600);
    const m = Math.floor((normalized % 3600) / 60);
    const s = normalized % 60;

    return [
        String(h).padStart(2, '0'),
        String(m).padStart(2, '0'),
        String(s).padStart(2, '0')
    ].join(':');
}

function calculate() {
    const strikeSec = parseTimeToSeconds(strikeInput.value);
    const rallySec = parseTimeToSeconds(rallyInput.value);
    const marchSec = parseTimeToSeconds(marchInput.value);

    if (strikeSec === null || rallySec === null || marchSec === null) {
        startRallyOutput.value = 'Ошибка формата';
        startRallyOutput.classList.add('error');
        targetLaunchSeconds = null;
        countdownEl.textContent = '';
        return;
    }

    startRallyOutput.classList.remove('error');
    const launchSec = strikeSec - rallySec - marchSec;
    const daySeconds = 86400;
    targetLaunchSeconds = ((launchSec % daySeconds) + daySeconds) % daySeconds;

    startRallyOutput.value = formatSecondsToTime(targetLaunchSeconds);
    updateClockAndCountdown();
}

function updateClockAndCountdown() {
    const now = new Date();
    const h = now.getUTCHours();
    const m = now.getUTCMinutes();
    const s = now.getUTCSeconds();

    utcClockEl.textContent = [
        String(h).padStart(2, '0'),
        String(m).padStart(2, '0'),
        String(s).padStart(2, '0')
    ].join(':');

    if (targetLaunchSeconds !== null) {
        const currentUtcSec = h * 3600 + m * 60 + s;
        let diff = targetLaunchSeconds - currentUtcSec;

        if (diff < 0) {
            diff += 86400;
        }

        if (diff === 0) {
            countdownEl.textContent = 'ЗАПУСК СЕЙЧАС!';
            countdownEl.style.color = '#3fb950';
        } else {
            countdownEl.textContent = `До старта: ${formatSecondsToTime(diff)}`;
            countdownEl.style.color = '#8b949e';
        }
    }
}

scheduleBtn.addEventListener('click', () => {
    const rallySec = parseTimeToSeconds(rallyInput.value);
    const marchSec = parseTimeToSeconds(marchInput.value);

    if (rallySec === null || marchSec === null) {
        startRallyOutput.value = 'Проверьте Rally/March';
        startRallyOutput.classList.add('error');
        return;
    }

    const now = new Date();
    const currentUtcSec = now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
    const newStrikeSec = currentUtcSec + 60 + rallySec + marchSec;

    strikeInput.value = formatSecondsToTime(newStrikeSec);
    calculate();
});

copyBtn.addEventListener('click', () => {
    if (targetLaunchSeconds === null) return;
    navigator.clipboard.writeText(startRallyOutput.value).then(() => {
        const originalText = copyBtn.textContent;
        copyBtn.textContent = 'OK!';
        setTimeout(() => {
            copyBtn.textContent = originalText;
        }, 1200);
    });
});

[strikeInput, rallyInput, marchInput].forEach(input => {
    input.addEventListener('input', () => {
        formatTimeMask(input);
        calculate();
    });
});

calculate();
setInterval(updateClockAndCountdown, 200);
