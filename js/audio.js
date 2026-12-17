/**
 * In-browser Web Audio API synthesizer for G1118: Filament Periscope.
 * Generates ambient drones, musical arpeggios, and gameplay sound effects
 * with zero external audio assets.
 */
(function initGameAudio(globalScope) {
  const storage = globalScope.GameStorage;
  const soundToggle = document.getElementById("sound-toggle");
  const volumeSetting = document.getElementById("volume-setting");
  const volumeValue = document.getElementById("volume-value");
  const audioStatus = document.getElementById("audio-status");

  let audioVolume = storage.getNumber("g1118.audio-volume", 35, 0, 100);
  let audioMuted = storage.getBoolean("g1118.audio-muted", false);
  let audioContext = null;
  let masterGain = null;
  let musicGain = null;
  let musicIntervalId = null;
  let resumePending = false;

  function refreshStatusText() {
    if (!audioStatus) {
      return;
    }
    if (!audioContext) {
      audioStatus.textContent = audioMuted
        ? "Audio is muted. Unmute and interact to enable music and effects."
        : "Audio starts after your first interaction.";
      return;
    }
    if (audioContext.state === "running") {
      if (audioMuted) {
        audioStatus.textContent = "Audio is muted. Unmute to enable music and effects.";
      } else if (audioVolume === 0) {
        audioStatus.textContent = "Audio volume is at 0%. Increase volume to hear sound.";
      } else {
        audioStatus.textContent = "Audio online. Music and effects are generated in your browser.";
      }
    }
  }

  function updateControls() {
    if (soundToggle) {
      soundToggle.textContent = audioMuted ? "Sound off" : "Sound on";
      soundToggle.setAttribute("aria-pressed", String(audioMuted));
    }
    if (volumeSetting) {
      volumeSetting.value = String(audioVolume);
    }
    if (volumeValue) {
      volumeValue.value = `${audioVolume}%`;
      volumeValue.textContent = `${audioVolume}%`;
    }
    if (masterGain && audioContext) {
      masterGain.gain.setTargetAtTime(
        audioMuted ? 0 : audioVolume / 100,
        audioContext.currentTime,
        0.04
      );
    }
    refreshStatusText();
  }

  function playTone(
    startFrequency,
    endFrequency,
    duration,
    waveform,
    peak,
    output = masterGain,
    delay = 0
  ) {
    if (
      !audioContext ||
      audioContext.state !== "running" ||
      audioMuted ||
      audioVolume <= 0 ||
      !output
    ) {
      return;
    }

    const startTime = audioContext.currentTime + delay;
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(startFrequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(peak, startTime + Math.min(0.025, duration / 3));
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(envelope);
    envelope.connect(output);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.02);
    oscillator.addEventListener("ended", () => {
      oscillator.disconnect();
      envelope.disconnect();
    }, { once: true });
  }

  function playSound(name) {
    switch (name) {
      case "footstep":
        playTone(105, 64, 0.09, "triangle", 0.035);
        break;
      case "rotation":
        playTone(560, 350, 0.075, "sine", 0.025);
        break;
      case "beam":
        playTone(180, 620, 0.28, "sawtooth", 0.045);
        playTone(880, 440, 0.22, "sine", 0.022, masterGain, 0.06);
        break;
      case "switch":
        playTone(240, 480, 0.18, "square", 0.035);
        playTone(480, 720, 0.14, "sine", 0.025, masterGain, 0.08);
        break;
      case "door":
        playTone(100, 55, 0.55, "sawtooth", 0.045);
        playTone(170, 90, 0.35, "triangle", 0.02, masterGain, 0.04);
        break;
      case "alert":
        playTone(420, 780, 0.25, "square", 0.04);
        playTone(300, 580, 0.3, "square", 0.03, masterGain, 0.17);
        break;
      case "complete":
        [440, 554.37, 659.25, 880].forEach((frequency, index) => {
          playTone(frequency, frequency * 1.01, 0.42, "sine", 0.045, masterGain, index * 0.13);
        });
        break;
      case "game-over":
        playTone(330, 180, 0.38, "triangle", 0.05);
        playTone(180, 68, 0.62, "sawtooth", 0.04, masterGain, 0.22);
        break;
      default:
        break;
    }
  }

  function startBackgroundMusic() {
    musicGain = audioContext.createGain();
    musicGain.gain.value = 0.8;
    musicGain.connect(masterGain);
    for (const frequency of [55, 82.41, 110]) {
      const oscillator = audioContext.createOscillator();
      const level = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      level.gain.value = 0.12;
      oscillator.connect(level);
      level.connect(musicGain);
      oscillator.start();
    }

    const notes = [220, 0, 277.18, 329.63, 0, 246.94, 196, 0, 164.81, 0, 220, 277.18];
    let noteIndex = 0;
    if (musicIntervalId !== null) {
      globalScope.clearInterval(musicIntervalId);
    }
    musicIntervalId = globalScope.setInterval(() => {
      if (document.hidden || audioMuted || audioVolume <= 0) {
        return;
      }
      const note = notes[noteIndex];
      if (note) {
        playTone(note, note * 1.005, 0.55, "triangle", 0.045, musicGain);
      }
      noteIndex = (noteIndex + 1) % notes.length;
    }, 620);
  }

  function startAudio() {
    if (!audioContext) {
      const AudioContextConstructor = globalScope.AudioContext || globalScope.webkitAudioContext;
      if (!AudioContextConstructor) {
        if (audioStatus) {
          audioStatus.textContent = "Web Audio is unavailable in this browser.";
        }
        return;
      }
      audioContext = new AudioContextConstructor();
      masterGain = audioContext.createGain();
      masterGain.connect(audioContext.destination);
      updateControls();
      startBackgroundMusic();
    }

    if (audioContext.state === "running") {
      refreshStatusText();
    } else if (audioContext.state !== "closed" && !resumePending) {
      resumePending = true;
      audioContext.resume().then(() => {
        resumePending = false;
        refreshStatusText();
      }).catch(() => {
        resumePending = false;
        if (audioStatus) {
          audioStatus.textContent = "Audio could not start. Interact with the page to try again.";
        }
      });
    }
  }

  function handleVisibilityChange() {
    if (!audioContext || audioContext.state === "closed") {
      return;
    }
    if (document.hidden && audioContext.state === "running") {
      audioContext.suspend().catch(() => {});
    } else if (!document.hidden && !audioMuted && audioContext.state === "suspended") {
      audioContext.resume().then(refreshStatusText).catch(() => {});
    }
  }

  if (soundToggle) {
    soundToggle.addEventListener("click", () => {
      audioMuted = !audioMuted;
      storage.setItem("g1118.audio-muted", audioMuted);
      updateControls();
      startAudio();
    });
  }

  if (volumeSetting) {
    volumeSetting.addEventListener("input", (event) => {
      audioVolume = Number(event.currentTarget.value);
      storage.setItem("g1118.audio-volume", audioVolume);
      updateControls();
      startAudio();
    });
  }

  updateControls();
  document.addEventListener("pointerdown", startAudio, { once: true });
  document.addEventListener("keydown", startAudio, { once: true });
  document.addEventListener("visibilitychange", handleVisibilityChange);

  globalScope.GameAudio = Object.freeze({
    playSound,
    startAudio,
    updateControls
  });
})(window);
