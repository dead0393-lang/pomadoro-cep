(function () {
    "use strict";

    var SETTINGS_KEY = "pomadoroTimerSettings";
    var bridge = new CEPBridge();
    var intervalId = null;
    var currentMode = "idle";
    var totalSeconds = 25 * 60;
    var remainingSeconds = 25 * 60;
    var isPaused = false;
    var settings = loadSettings();

    var elements = {
        modeLabel: document.getElementById("mode-label"),
        timeDisplay: document.getElementById("time-display"),
        timerRing: document.getElementById("timer-ring"),
        timerCard: document.querySelector(".timer-card"),
        workVisual: document.getElementById("work-visual"),
        workButton: document.getElementById("work-btn"),
        restButton: document.getElementById("rest-btn"),
        pauseButton: document.getElementById("pause-btn"),
        stopButton: document.getElementById("stop-btn"),
        clickSound: document.getElementById("click-sound"),
        finishSound: document.getElementById("finish-sound"),
        settingsToggle: document.getElementById("settings-toggle"),
        settingsPanel: document.getElementById("settings-panel"),
        showImageToggle: document.getElementById("show-image-toggle"),
        accentColorInput: document.getElementById("accent-color-input"),
        workDurationInput: document.getElementById("work-duration-input"),
        restDurationInput: document.getElementById("rest-duration-input"),
        workDurationValue: document.getElementById("work-duration-value"),
        restDurationValue: document.getElementById("rest-duration-value")
    };

    function loadSettings() {
        var defaults = {
            showImage: true,
            accentColor: "#ff8d67",
            workMinutes: 25,
            restMinutes: 10
        };

        try {
            var raw = localStorage.getItem(SETTINGS_KEY);
            if (!raw) {
                return defaults;
            }

            var parsed = JSON.parse(raw);
            return {
                showImage: parsed.showImage !== false,
                accentColor: isHexColor(parsed.accentColor) ? parsed.accentColor : defaults.accentColor,
                workMinutes: normalizeMinutes(parsed.workMinutes, defaults.workMinutes),
                restMinutes: normalizeMinutes(parsed.restMinutes, defaults.restMinutes)
            };
        } catch (error) {
            return defaults;
        }
    }

    function saveSettings() {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }

    function normalizeMinutes(value, fallback) {
        var normalized = Number(value);
        if (isNaN(normalized)) {
            return fallback;
        }
        return Math.max(0, Math.min(60, Math.round(normalized)));
    }

    function isHexColor(value) {
        return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
    }

    function hexToRgb(hex) {
        return {
            r: parseInt(hex.slice(1, 3), 16),
            g: parseInt(hex.slice(3, 5), 16),
            b: parseInt(hex.slice(5, 7), 16)
        };
    }

    function rgbToHex(rgb) {
        function componentToHex(value) {
            return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, "0");
        }

        return "#" + componentToHex(rgb.r) + componentToHex(rgb.g) + componentToHex(rgb.b);
    }

    function mixWithWhite(hex, amount) {
        var rgb = hexToRgb(hex);
        return rgbToHex({
            r: rgb.r + (255 - rgb.r) * amount,
            g: rgb.g + (255 - rgb.g) * amount,
            b: rgb.b + (255 - rgb.b) * amount
        });
    }

    function applyAccentColor() {
        document.documentElement.style.setProperty("--accent", settings.accentColor);
        document.documentElement.style.setProperty("--accent-2", mixWithWhite(settings.accentColor, 0.28));
    }

    function syncSettingsUI() {
        elements.showImageToggle.checked = settings.showImage;
        elements.accentColorInput.value = settings.accentColor;
        elements.workDurationInput.value = String(settings.workMinutes);
        elements.restDurationInput.value = String(settings.restMinutes);
        elements.workDurationValue.textContent = String(settings.workMinutes);
        elements.restDurationValue.textContent = String(settings.restMinutes);
        elements.workButton.textContent = "Работа " + formatButtonTime(settings.workMinutes);
        elements.restButton.textContent = "Отдых " + formatButtonTime(settings.restMinutes);
    }

    function formatButtonTime(minutes) {
        return String(minutes).padStart(2, "0") + ":00";
    }

    function getModeSeconds(mode) {
        return (mode === "work" ? settings.workMinutes : settings.restMinutes) * 60;
    }

    function formatTime(seconds) {
        var minutes = Math.floor(seconds / 60);
        var secs = seconds % 60;
        return String(minutes).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
    }

    function setProgress() {
        var progress = totalSeconds === 0 ? 0 : remainingSeconds / totalSeconds;
        elements.timerRing.style.setProperty("--progress", String(Math.max(progress, 0)));
    }

    function updateButtons() {
        var active = currentMode !== "idle";
        elements.pauseButton.disabled = !active;
        elements.stopButton.disabled = !active;
        elements.pauseButton.textContent = isPaused ? "Продолжить" : "Пауза";
    }

    function setModeLabels() {
        var modeTitle = "Готов к старту";
        var showWorkImage = currentMode === "work" && settings.showImage;

        elements.timerRing.classList.remove("resting");
        elements.timerRing.classList.toggle("paused", isPaused);

        if (currentMode === "work") {
            modeTitle = isPaused ? "Фокус на паузе" : "Фокус";
        } else if (currentMode === "rest") {
            elements.timerRing.classList.add("resting");
            modeTitle = isPaused ? "Перерыв на паузе" : "Перерыв";
        }

        elements.modeLabel.textContent = modeTitle;
        elements.workVisual.classList.toggle("active", showWorkImage);
        elements.timerCard.classList.toggle("work-mode", showWorkImage);
    }

    function render() {
        elements.timeDisplay.textContent = formatTime(remainingSeconds);
        setProgress();
        setModeLabels();
        updateButtons();
        syncSettingsUI();
    }

    function stopTimerInterval() {
        if (intervalId) {
            clearInterval(intervalId);
            intervalId = null;
        }
    }

    function playAudio(audioElement) {
        if (!audioElement) {
            return;
        }

        try {
            audioElement.currentTime = 0;
            audioElement.play();
        } catch (error) {}
    }

    function finishSession() {
        stopTimerInterval();
        isPaused = false;
        playAudio(elements.finishSound);
        currentMode = "idle";
        totalSeconds = getModeSeconds("work");
        remainingSeconds = totalSeconds;
        render();
    }

    function tick() {
        if (isPaused) {
            return;
        }

        remainingSeconds -= 1;

        if (remainingSeconds <= 0) {
            remainingSeconds = 0;
            render();
            finishSession();
            return;
        }

        render();
    }

    function startMode(mode) {
        stopTimerInterval();
        currentMode = mode;
        isPaused = false;
        totalSeconds = getModeSeconds(mode);
        remainingSeconds = totalSeconds;
        playAudio(elements.clickSound);
        render();

        if (totalSeconds === 0) {
            finishSession();
            return;
        }

        intervalId = setInterval(tick, 1000);
    }

    function pauseOrResume() {
        if (currentMode === "idle") {
            return;
        }

        isPaused = !isPaused;
        playAudio(elements.clickSound);
        render();
    }

    function stopAndReset() {
        stopTimerInterval();
        currentMode = "idle";
        isPaused = false;
        totalSeconds = getModeSeconds("work");
        remainingSeconds = totalSeconds;
        playAudio(elements.clickSound);
        render();
    }

    function toggleSettings(forceOpen) {
        var shouldOpen = typeof forceOpen === "boolean" ? forceOpen : elements.settingsPanel.hidden;
        elements.settingsPanel.hidden = !shouldOpen;
        elements.settingsToggle.setAttribute("aria-expanded", shouldOpen ? "true" : "false");
    }

    function handleSettingsChange() {
        saveSettings();
        applyAccentColor();

        if (currentMode === "idle") {
            totalSeconds = getModeSeconds("work");
            remainingSeconds = totalSeconds;
        }

        render();
    }

    elements.workButton.addEventListener("click", function () {
        startMode("work");
    });

    elements.restButton.addEventListener("click", function () {
        startMode("rest");
    });

    elements.pauseButton.addEventListener("click", pauseOrResume);
    elements.stopButton.addEventListener("click", stopAndReset);

    elements.settingsToggle.addEventListener("click", function () {
        playAudio(elements.clickSound);
        toggleSettings();
    });

    elements.showImageToggle.addEventListener("change", function () {
        settings.showImage = elements.showImageToggle.checked;
        handleSettingsChange();
    });

    elements.accentColorInput.addEventListener("input", function () {
        settings.accentColor = elements.accentColorInput.value;
        handleSettingsChange();
    });

    elements.workDurationInput.addEventListener("input", function () {
        settings.workMinutes = normalizeMinutes(elements.workDurationInput.value, 25);
        handleSettingsChange();
    });

    elements.restDurationInput.addEventListener("input", function () {
        settings.restMinutes = normalizeMinutes(elements.restDurationInput.value, 10);
        handleSettingsChange();
    });

    document.addEventListener("click", function (event) {
        if (!elements.settingsPanel.hidden &&
            !elements.settingsPanel.contains(event.target) &&
            !elements.settingsToggle.contains(event.target)) {
            toggleSettings(false);
        }
    });

    applyAccentColor();
    totalSeconds = getModeSeconds("work");
    remainingSeconds = totalSeconds;
    render();

    try {
        bridge.evalScript("void(0)");
    } catch (error) {}
}());
