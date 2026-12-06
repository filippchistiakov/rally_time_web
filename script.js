let currentLang = 'en';

const utcClockEl = document.getElementById('utcClock');
const strikeInput = document.getElementById('strikeTime');
const rallySelect = document.getElementById('rallySelect');
const rallyInput = document.getElementById('rallyTime');
const marchInput = document.getElementById('marchTime');
const startRallyOutput = document.getElementById('startRallyTime');
const schedule30Btn = document.getElementById('schedule30Btn');
const schedule60Btn = document.getElementById('schedule60Btn');
const countdownEl = document.getElementById('countdownText');
const soundToggleBtn = document.getElementById('soundToggle');
const langButtons = document.querySelectorAll('.lang-btn');

let targetLaunchSeconds = null;
let soundEnabled = false;
let audioCtx = null;
let lastBeepMark = null;

function setLanguage(lang) {
    if (!translations[lang]) return;
    currentLang = lang;
    const t = translations[lang];

    document.documentElement.lang = lang;
    document.body.dir = lang === 'ar' ? 'rtl' : 'ltr';

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (t[key]) {
            el.textContent = t[key];
        }
    });

    soundToggleBtn.textContent = soundEnabled ? t.soundOn : t.soundOff;

    langButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === lang);
    });

    calculate();
}

langButtons.forEach(btn => {
    btn.addEventListener('click', () => setLanguage(btn.dataset.lang));
});

function playC4Beep(duration = 0.08, frequency = 3150) {
    if (!soundEnabled) return;
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);

    gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

function playBeepBurst(count, windowDuration = 0.5) {
    const spacing = windowDuration / count;
    const beepDuration = Math.min(0.075, spacing * 0.55);

    for (let i = 0; i < count; i++) {
        setTimeout(() => {
            playC4Beep(beepDuration, 3150);
        }, i * spacing * 1000);
    }
}

soundToggleBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    const t = translations[currentLang];
    if (soundEnabled) {
        soundToggleBtn.textContent = t.soundOn;
        soundToggleBtn.classList.add('active');
        playC4Beep(0.08, 3150);
    } else {
        soundToggleBtn.textContent = t.soundOff;
        soundToggleBtn.classList.remove('active');
    }
});

function formatTimeMask(inputEl) {
    const digits = inputEl.value.replace(/\D/g, '').slice(0, 6);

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

function getRallySeconds() {
    if (rallySelect.value === 'custom') {
        return parseTimeToSeconds(rallyInput.value);
    }
    return parseTimeToSeconds(rallySelect.value);
}

rallySelect.addEventListener('change', () => {
    if (rallySelect.value === 'custom') {
        rallyInput.classList.remove('hidden');
        rallyInput.focus();
    } else {
        rallyInput.classList.add('hidden');
        rallyInput.value = rallySelect.value;
    }
    lastBeepMark = null;
    calculate();
});

function calculate() {
    const t = translations[currentLang];
    const strikeSec = parseTimeToSeconds(strikeInput.value);
    const rallySec = getRallySeconds();
    const marchRaw = marchInput.value.trim();

    if (!marchRaw) {
        startRallyOutput.value = t.enterMarch;
        startRallyOutput.classList.remove('error');
        startRallyOutput.classList.add('neutral');
        targetLaunchSeconds = null;
        countdownEl.textContent = '';
        return;
    }

    const marchSec = parseTimeToSeconds(marchRaw);

    if (strikeSec === null || rallySec === null || marchSec === null) {
        startRallyOutput.value = t.invalidFormat;
        startRallyOutput.classList.remove('neutral');
        startRallyOutput.classList.add('error');
        targetLaunchSeconds = null;
        countdownEl.textContent = '';
        return;
    }

    startRallyOutput.classList.remove('error', 'neutral');
    const launchSec = strikeSec - rallySec - marchSec;
    const daySeconds = 86400;
    targetLaunchSeconds = ((launchSec % daySeconds) + daySeconds) % daySeconds;

    startRallyOutput.value = formatSecondsToTime(targetLaunchSeconds);
    updateClockAndCountdown();
}

function handleC4Audio(exactRemaining) {
    if (!soundEnabled || exactRemaining > 5.0 || exactRemaining < -0.5) return;

    if (exactRemaining <= 0 && exactRemaining > -0.5) {
        if (lastBeepMark !== 'launch') {
            lastBeepMark = 'launch';
            playC4Beep(0.45, 3400);
        }
        return;
    }

    const halfSecIndex = Math.floor(exactRemaining / 0.5);

    if (lastBeepMark !== halfSecIndex) {
        lastBeepMark = halfSecIndex;

        if (exactRemaining > 3.0) {
            playBeepBurst(1, 0.5);
        } else if (exactRemaining > 1.0) {
            playBeepBurst(2, 0.5);
        } else {
            playBeepBurst(3, 0.5);
        }
    }
}

function updateClockAndCountdown() {
    const t = translations[currentLang];
    const now = new Date();
    const h = now.getUTCHours();
    const m = now.getUTCMinutes();
    const s = now.getUTCSeconds();
    const ms = now.getUTCMilliseconds();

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

        let exactRemaining = targetLaunchSeconds - (currentUtcSec + ms / 1000);
        if (exactRemaining < -1) exactRemaining += 86400;

        handleC4Audio(exactRemaining);

        if (diff === 0) {
            countdownEl.textContent = t.launchNow;
            countdownEl.style.color = '#3fb950';
        } else {
            countdownEl.textContent = `${t.startsIn}${formatSecondsToTime(diff)}`;
            countdownEl.style.color = '#8b949e';
        }
    }
}

function scheduleWithOffset(offsetSeconds) {
    const t = translations[currentLang];
    const rallySec = getRallySeconds();
    const marchSec = parseTimeToSeconds(marchInput.value);

    if (rallySec === null || marchSec === null) {
        startRallyOutput.value = t.checkInputs;
        startRallyOutput.classList.remove('neutral');
        startRallyOutput.classList.add('error');
        return;
    }

    const now = new Date();
    const currentUtcSec = now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
    const newStrikeSec = currentUtcSec + offsetSeconds + rallySec + marchSec;

    strikeInput.value = formatSecondsToTime(newStrikeSec);
    lastBeepMark = null;
    calculate();
}

schedule30Btn.addEventListener('click', () => scheduleWithOffset(30));
schedule60Btn.addEventListener('click', () => scheduleWithOffset(60));

[strikeInput, rallyInput, marchInput].forEach(input => {
    input.addEventListener('input', () => {
        formatTimeMask(input);
        lastBeepMark = null;
        calculate();
    });
});

function initDefaultStrikeTime() {
    const now = new Date();
    const currentUtcSec = now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
    strikeInput.value = formatSecondsToTime(currentUtcSec);
}

initDefaultStrikeTime();
calculate();
setInterval(updateClockAndCountdown, 50);
