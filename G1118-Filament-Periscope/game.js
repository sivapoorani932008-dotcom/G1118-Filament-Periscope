// The game uses a fixed logical resolution; CSS scales the canvas to fit the display.
const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const loadingScreen = document.getElementById("loading-screen");
const applicationStartTime = performance.now();
const WIDTH = 1280;
const HEIGHT = 720;
const ROOM_WALL = 34;
const menuScreen = document.getElementById("menu-screen");
const instructionsScreen = document.getElementById("instructions-screen");
const settingsScreen = document.getElementById("settings-screen");
const levelSelectScreen = document.getElementById("level-select-screen");
const playScreen = document.getElementById("play-screen");
const pauseScreen = document.getElementById("pause-screen");
const gameOverScreen = document.getElementById("game-over-screen");
const levelCompleteScreen = document.getElementById("level-complete-screen");
const creditsScreen = document.getElementById("credits-screen");
const screens = {
  menu: menuScreen,
  instructions: instructionsScreen,
  credits: creditsScreen,
  settings: settingsScreen,
  levels: levelSelectScreen,
  play: playScreen,
  gameOver: gameOverScreen,
  completed: levelCompleteScreen
};

if (!context) {
  throw new Error("Unable to initialize the game canvas.");
}

const soundToggle = document.getElementById("sound-toggle");
const volumeSetting = document.getElementById("volume-setting");
const volumeValue = document.getElementById("volume-value");
const audioStatus = document.getElementById("audio-status");
const storedVolume = localStorage.getItem("g1118.audio-volume");
let audioVolume = storedVolume === null ? 35 : Number(storedVolume);
if (!Number.isFinite(audioVolume)) {
  audioVolume = 35;
}
audioVolume = Math.max(0, Math.min(100, audioVolume));
let audioMuted = localStorage.getItem("g1118.audio-muted") === "true";
let audioContext = null;
let masterGain = null;
let musicGain = null;
let resumePending = false;

function updateAudioControls() {
  soundToggle.textContent = audioMuted ? "Sound off" : "Sound on";
  soundToggle.setAttribute("aria-pressed", String(audioMuted));
  volumeSetting.value = String(audioVolume);
  volumeValue.value = `${audioVolume}%`;
  volumeValue.textContent = `${audioVolume}%`;
  if (masterGain && audioContext) {
    masterGain.gain.setTargetAtTime(
      audioMuted ? 0 : audioVolume / 100,
      audioContext.currentTime,
      0.04
    );
  }
}

function playTone(startFrequency, endFrequency, duration, waveform, peak, output = masterGain, delay = 0) {
  if (!audioContext || audioContext.state !== "running" || audioMuted || !output) {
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
  window.setInterval(() => {
    const note = notes[noteIndex];
    if (note) {
      playTone(note, note * 1.005, 0.55, "triangle", 0.045, musicGain);
    }
    noteIndex = (noteIndex + 1) % notes.length;
  }, 620);
}

function startAudio() {
  if (!audioContext) {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      audioStatus.textContent = "Web Audio is unavailable in this browser.";
      return;
    }
    audioContext = new AudioContextConstructor();
    masterGain = audioContext.createGain();
    masterGain.connect(audioContext.destination);
    updateAudioControls();
    startBackgroundMusic();
  }

  if (audioContext.state === "running") {
    audioStatus.textContent = audioMuted
      ? "Audio is muted. Unmute to enable music and effects."
      : "Audio online. Music and effects are generated in your browser.";
  } else if (audioContext.state !== "closed" && !resumePending) {
    resumePending = true;
    audioContext.resume().then(() => {
      resumePending = false;
      audioStatus.textContent = audioMuted
        ? "Audio is muted. Unmute to enable music and effects."
        : "Audio online. Music and effects are generated in your browser.";
    }).catch(() => {
      resumePending = false;
      audioStatus.textContent = "Audio could not start. Interact with the page to try again.";
    });
  }
}

updateAudioControls();
document.addEventListener("pointerdown", startAudio, { once: true });
document.addEventListener("keydown", startAudio, { once: true });

let activeScreen = "menu";
let paused = false;
let currentLevelId = 1;
let playerScore = 0;
let levelScoreBaseline = 0;
const puzzleBonusesEarned = new Set();
const levelProgress = {
  1: localStorage.getItem("g1118.level1-complete") === "true",
  2: localStorage.getItem("g1118.level2-complete") === "true",
  3: localStorage.getItem("g1118.level3-complete") === "true",
  4: localStorage.getItem("g1118.level4-complete") === "true",
  5: localStorage.getItem("g1118.level5-complete") === "true"
};
let reactorReceiverIndex = 0;
let reactorSwitchIndex = 0;
let reactorSequenceTimer = 0;
let reactorShutdown = false;
const REACTOR_SWITCH_WINDOW = 14;
let finalReceiverIndex = 0;
let finalSwitchIndex = 0;
let finalSequenceTimer = 0;
let finalReactorShutdown = false;
const FINAL_SWITCH_WINDOW = 14;
let particlesEnabled = true;
let reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let animationTime = 0;
let worldTime = 0;
let previousFrameTime = 0;
let previousRenderTime = 0;
const PLAYER_RADIUS = 22;
const PLAYER_SPEED = 230;
const MAX_PLAYER_HEALTH = 100;
const ENERGY_CELL_POINTS = 100;
const PUZZLE_BONUS_POINTS = 200;
const LEVEL_COMPLETION_BONUS = 500;
const player = {
  x: WIDTH / 2,
  y: 610,
  angle: 0,
  walkPhase: 0,
  idlePhase: 0,
  moving: false,
  health: MAX_PLAYER_HEALTH,
  invincibilityTimer: 0,
  damageAnimationTimer: 0,
  damageMessageTimer: 0,
  damageMessage: "",
  scoreMessageTimer: 0,
  scoreMessage: ""
};
const pressedKeys = new Set();
const obstacles = [
  { x: 244, y: 150, width: 156, height: 78, label: "CRYO STORAGE", kind: "cabinet" },
  { x: 880, y: 150, width: 156, height: 78, label: "SPECTRAL LAB", kind: "cabinet" },
  { x: 276, y: 445, width: 160, height: 64, label: "ANALYSIS", kind: "console" },
  { x: 844, y: 445, width: 160, height: 64, label: "CONTAINMENT", kind: "console" },
  { x: 542, y: 250, width: 196, height: 128, label: "FILAMENT CORE", kind: "core" },
  { x: 480, y: 525, width: 112, height: 48, label: "SPECIMEN PLATFORM", kind: "platform" },
  { x: 688, y: 525, width: 112, height: 48, label: "SPECIMEN PLATFORM", kind: "platform" },
  { x: 98, y: 342, width: 106, height: 78, label: "POWER CELL", kind: "tube" },
  { x: 1076, y: 342, width: 106, height: 78, label: "POWER CELL", kind: "tube" }
];
const doors = [
  {
    id: "west-bulkhead",
    label: "WEST BULKHEAD",
    linkId: "W-01",
    x: 410,
    y: 290,
    width: 22,
    height: 144,
    slideX: -72,
    slideY: 0,
    openAmount: 0,
    targetOpen: false
  },
  {
    id: "east-bulkhead",
    label: "EAST BULKHEAD",
    linkId: "E-02",
    x: 848,
    y: 290,
    width: 22,
    height: 144,
    slideX: 72,
    slideY: 0,
    openAmount: 0,
    targetOpen: false
  },
  {
    id: "training-exit",
    label: "TRAINING EXIT",
    linkId: "X-01",
    x: 1212,
    y: ROOM_WALL,
    width: 34,
    height: HEIGHT - ROOM_WALL * 2,
    slideX: 72,
    slideY: 0,
    openAmount: 0,
    targetOpen: false
  }
];
let trainingExitDoor = doors.find((door) => door.id === "training-exit");
const energySwitches = [
  {
    id: "west-switch",
    label: "WEST GATE",
    x: 145,
    y: 560,
    doorId: "west-bulkhead",
    range: 78,
    active: false,
    color: "#68e9ff"
  },
  {
    id: "east-switch",
    label: "EAST GATE",
    x: 1135,
    y: 560,
    doorId: "east-bulkhead",
    range: 78,
    active: false,
    color: "#b28aff"
  }
];
let trainingReceiver = {
  id: "receiver-r01",
  label: "RECEIVER // R-01",
  x: 796,
  y: 293,
  width: 24,
  height: 42,
  charge: 0,
  chargeTime: 1.1,
  illuminated: false,
  charged: false,
  enabled: true,
  kind: "receiver"
};
let activeReceivers = [trainingReceiver];
const trainingLevel = {
  spawnX: WIDTH / 2,
  spawnY: 610,
  exitX: 1190,
  exitY: 360,
  exitRange: 34,
  completed: false
};
let energyCells = [];
const collectionBursts = [];
const anodeHazards = [
  { id: "west-anode", x: 320, y: 344, width: 48, height: 64, damage: 24, label: "ANODE // OVERHEAT" },
  { id: "east-anode", x: 936, y: 344, width: 48, height: 64, damage: 24, label: "ANODE // OVERHEAT" }
];
const laserZones = [
  { id: "west-laser", x: 64, y: 302, width: 328, height: 8, period: 5.4, activeDuration: 3.2, phase: 0, damage: 20, label: "LASER LANE // W-03" },
  { id: "east-laser", x: 888, y: 302, width: 328, height: 8, period: 5.4, activeDuration: 3.2, phase: 2.7, damage: 20, label: "LASER LANE // E-04" }
];
const securitySentries = [
  {
    id: "west-sentry",
    x: 248,
    y: 262,
    patrolPoints: [{ x: 248, y: 262 }, { x: 366, y: 262 }],
    targetIndex: 1,
    speed: 48,
    radius: 14,
    detectionRange: 180,
    fieldOfView: Math.PI / 3,
    heading: 0,
    detecting: false
  },
  {
    id: "east-sentry",
    x: 1032,
    y: 262,
    patrolPoints: [{ x: 1032, y: 262 }, { x: 914, y: 262 }],
    targetIndex: 1,
    speed: 48,
    radius: 14,
    detectionRange: 180,
    fieldOfView: Math.PI / 3,
    heading: Math.PI,
    detecting: false
  }
];
const periscope = {
  x: 640,
  y: 314,
  mirrorAngle: Math.PI / 4,
  rotationVelocity: 0,
  interactionRange: 138,
  active: false,
  nearby: false,
  feedback: "",
  feedbackTimer: 0,
  lastHint: "",
  enabled: true
};
const rotationKeys = new Set();
let movementSoundTimer = 0;
let rotationSoundTimer = 0;
const periscopeHint = document.getElementById("periscope-hint");
const playerHealthLabel = document.getElementById("player-health");
const healthMeter = document.getElementById("health-meter");
const healthFill = document.getElementById("health-fill");
const scoreLabel = document.getElementById("player-score");
const currentLevelLabel = document.getElementById("hud-current-level");
const hazardAlert = document.getElementById("hazard-alert");
const levelObjective = document.getElementById("level-objective");
const playTitle = document.getElementById("play-title");
const playControls = document.getElementById("play-controls");
const playSectorLabel = document.getElementById("play-sector-label");
const completionSectorLabel = document.getElementById("completion-sector-label");
const completionTitle = document.getElementById("level-complete-title");
const completionDescription = document.getElementById("completion-description");
const completionStamp = document.getElementById("completion-stamp");
const continueLevelButton = document.getElementById("continue-level-button");
const continueLevelLabel = document.getElementById("continue-level-label");
const retryLevelButton = document.getElementById("retry-level-button");
const restartLevelButton = document.getElementById("restart-level-button");
const gameOverDescription = document.getElementById("game-over-description");
const gameOverScore = document.getElementById("game-over-score");
const completionScore = document.getElementById("completion-score");
const receiverSequenceStatus = document.getElementById("receiver-sequence-status");

document.body.classList.toggle("reduce-motion", reduceMotion);

// Keep particle positions deterministic so the lab ambience feels calm and consistent.
const particles = Array.from({ length: 64 }, (_, index) => ({
  x: (index * 197 + 43) % WIDTH,
  y: (index * 131 + 87) % HEIGHT,
  radius: 1 + (index % 3) * 0.55,
  speed: 0.012 + (index % 5) * 0.004,
  phase: index * 1.71,
  purple: index % 4 === 0
}));

function copyEntities(entities) {
  return entities.map((entity) => ({
    ...entity,
    ...(entity.patrolPoints
      ? { patrolPoints: entity.patrolPoints.map((point) => ({ ...point })) }
      : {})
  }));
}

const levelOneLayout = {
  obstacles: copyEntities(obstacles),
  doors: copyEntities(doors),
  switches: copyEntities(energySwitches),
  receiver: { ...trainingReceiver },
  training: { ...trainingLevel },
  anodes: copyEntities(anodeHazards),
  lasers: copyEntities(laserZones),
  sentries: copyEntities(securitySentries),
  energyCells: [
    { id: "training-cell-a", x: 350, y: 610, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "training-cell-b", x: 640, y: 430, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "training-cell-c", x: 1010, y: 610, radius: 13, points: ENERGY_CELL_POINTS }
  ],
  periscope: { x: periscope.x, y: periscope.y, enabled: true }
};

const levelDefinitions = {
  1: {
    title: "Level 1 // Training Lab",
    sector: "TRAINING SECTOR // 01",
    completion: "Receiver R-01 is aligned. The exit is secure and the training sequence is complete.",
    stamp: "FILAMENT ARRAY // ONLINE"
  },
  2: {
    title: "Level 2 // Prism Transit",
    sector: "TRANSIT SECTOR // 02",
    completion: "The transit relay is aligned and the security bulkhead is open.",
    stamp: "TRANSIT RELAY // ONLINE"
  },
  3: {
    title: "Level 3 // Security Zone",
    sector: "SECURITY SECTOR // 03",
    completion: "Both security gates are bypassed. The observation zone is secure.",
    stamp: "SECURITY GRID // BYPASSED"
  },
  4: {
    title: "Level 4 // Reactor Core",
    sector: "REACTOR SECTOR // 04",
    completion: "All receiver arrays are aligned. The reactor is shut down and the core is stable.",
    stamp: "REACTOR CORE // SAFE"
  },
  5: {
    title: "Level 5 // Final Escape",
    sector: "FINAL ESCAPE // 05",
    completion: "The relay grid is aligned, the reactor is silent, and the facility has been evacuated.",
    stamp: "MISSION COMPLETED"
  }
};

const levelTwoLayout = {
  obstacles: [
    { x: 242, y: 150, width: 156, height: 78, label: "TRANSIT CONTROL", kind: "cabinet" },
    { x: 882, y: 150, width: 156, height: 78, label: "PRISM STORAGE", kind: "cabinet" },
    { x: 542, y: 250, width: 196, height: 128, label: "RELAY CORE", kind: "core" },
    { x: 480, y: 525, width: 112, height: 48, label: "CARGO POD", kind: "platform" },
    { x: 688, y: 525, width: 112, height: 48, label: "CARGO POD", kind: "platform" },
    { x: 98, y: 342, width: 106, height: 78, label: "POWER CELL", kind: "tube" },
    { x: 1076, y: 342, width: 106, height: 78, label: "POWER CELL", kind: "tube" }
  ],
  doors: [{
    id: "training-exit",
    label: "TRANSIT EXIT",
    linkId: "T-02",
    x: 1212,
    y: ROOM_WALL,
    width: 34,
    height: HEIGHT - ROOM_WALL * 2,
    slideX: 72,
    slideY: 0,
    openAmount: 0,
    targetOpen: false
  }],
  switches: [{
    id: "relay-switch",
    label: "TRANSIT RELAY",
    x: 1135,
    y: 560,
    doorId: "training-exit",
    range: 78,
    active: false,
    color: "#77eaff"
  }],
  receiver: {
    id: "receiver-r02",
    label: "RECEIVER // R-02",
    x: 850,
    y: 293,
    width: 24,
    height: 42,
    charge: 0,
    chargeTime: 0.9,
    illuminated: false,
    charged: false,
    enabled: true,
    kind: "receiver"
  },
  training: {
    spawnX: WIDTH / 2,
    spawnY: 610,
    exitX: 1190,
    exitY: 360,
    exitRange: 34,
    completed: false
  },
  anodes: [],
  lasers: [{
    id: "transit-laser",
    x: 888,
    y: 302,
    width: 328,
    height: 8,
    period: 5.2,
    activeDuration: 2.4,
    phase: 1.4,
    damage: 18,
    label: "TRANSIT LASER // T-02"
  }],
  sentries: [{
    id: "transit-sentry",
    x: 250,
    y: 262,
    patrolPoints: [{ x: 250, y: 262 }, { x: 370, y: 262 }],
    targetIndex: 1,
    speed: 58,
    radius: 14,
    detectionRange: 175,
    fieldOfView: Math.PI / 3,
    heading: 0,
    detecting: false
  }],
  energyCells: [
    { id: "transit-cell-a", x: 350, y: 610, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "transit-cell-b", x: 640, y: 450, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "transit-cell-c", x: 1010, y: 610, radius: 13, points: ENERGY_CELL_POINTS }
  ],
  periscope: { x: 640, y: 314, enabled: true }
};

const levelThreeLayout = {
  obstacles: [
    { x: 192, y: 145, width: 132, height: 72, label: "SENTRY CONTROL", kind: "cabinet" },
    { x: 520, y: 150, width: 120, height: 68, label: "CAMERA BANK", kind: "cabinet" },
    { x: 942, y: 150, width: 138, height: 72, label: "SECURE STORAGE", kind: "cabinet" },
    { x: 278, y: 365, width: 104, height: 58, label: "HIDE // COVER", kind: "cover" },
    { x: 555, y: 438, width: 112, height: 58, label: "HIDE // COVER", kind: "cover" },
    { x: 748, y: 355, width: 112, height: 64, label: "HIDE // COVER", kind: "cover" },
    { x: 888, y: 438, width: 92, height: 68, label: "HIDE // COVER", kind: "cover" },
    { x: 490, y: 272, width: 92, height: 54, label: "RELAY CONSOLE", kind: "console" },
    { x: 690, y: 258, width: 92, height: 54, label: "RELAY CONSOLE", kind: "console" }
  ],
  doors: [
    {
      id: "security-bulkhead-1",
      label: "SECURITY BULKHEAD A",
      linkId: "S-01",
      x: 850,
      y: ROOM_WALL,
      width: 22,
      height: HEIGHT - ROOM_WALL * 2,
      slideX: 72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    },
    {
      id: "security-bulkhead-2",
      label: "SECURITY BULKHEAD B",
      linkId: "S-02",
      x: 1080,
      y: ROOM_WALL,
      width: 22,
      height: HEIGHT - ROOM_WALL * 2,
      slideX: 72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    },
    {
      id: "training-exit",
      label: "SECURITY EXIT",
      linkId: "X-03",
      x: 1212,
      y: ROOM_WALL,
      width: 34,
      height: HEIGHT - ROOM_WALL * 2,
      slideX: 72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    }
  ],
  switches: [
    {
      id: "security-switch-a",
      label: "SECURITY A",
      x: 640,
      y: 560,
      doorId: "security-bulkhead-1",
      range: 82,
      active: false,
      color: "#66e9d1"
    },
    {
      id: "security-switch-b",
      label: "SECURITY B",
      x: 970,
      y: 560,
      doorId: "security-bulkhead-2",
      range: 82,
      active: false,
      color: "#e89dff"
    }
  ],
  receiver: {
    id: "receiver-disabled",
    label: "",
    x: -100,
    y: -100,
    width: 0,
    height: 0,
    charge: 0,
    chargeTime: 1,
    illuminated: false,
    charged: false,
    enabled: false,
    kind: "receiver"
  },
  training: {
    spawnX: 640,
    spawnY: 620,
    exitX: 1190,
    exitY: 360,
    exitRange: 36,
    completed: false
  },
  anodes: [],
  lasers: [
    {
      id: "security-laser-a",
      x: 170,
      y: 265,
      width: 300,
      height: 8,
      period: 5.2,
      activeDuration: 3.0,
      phase: 0,
      motionAxis: "y",
      motionRange: 34,
      motionPeriod: 3.8,
      damage: 24,
      label: "MOVING LASER // A-01"
    },
    {
      id: "security-laser-b",
      x: 480,
      y: 390,
      width: 350,
      height: 8,
      period: 4.8,
      activeDuration: 2.8,
      phase: 1.6,
      motionAxis: "y",
      motionRange: 30,
      motionPeriod: 3.2,
      damage: 24,
      label: "MOVING LASER // B-02"
    },
    {
      id: "security-laser-c",
      x: 875,
      y: 420,
      width: 250,
      height: 8,
      period: 5.4,
      activeDuration: 3.1,
      phase: 2.2,
      motionAxis: "y",
      motionRange: 26,
      motionPeriod: 4.1,
      damage: 24,
      label: "MOVING LASER // C-03"
    }
  ],
  sentries: [
    {
      id: "security-sentry-a",
      x: 160,
      y: 240,
      patrolPoints: [{ x: 160, y: 240 }, { x: 370, y: 240 }],
      targetIndex: 1,
      speed: 72,
      radius: 14,
      detectionRange: 205,
      fieldOfView: Math.PI / 2.4,
      heading: 0,
      detecting: false
    },
    {
      id: "security-sentry-b",
      x: 500,
      y: 335,
      patrolPoints: [{ x: 500, y: 335 }, { x: 740, y: 335 }],
      targetIndex: 1,
      speed: 78,
      radius: 15,
      detectionRange: 225,
      fieldOfView: Math.PI / 2.2,
      heading: 0,
      detecting: false
    },
    {
      id: "security-sentry-c",
      x: 920,
      y: 370,
      patrolPoints: [{ x: 920, y: 370 }, { x: 1030, y: 370 }],
      targetIndex: 1,
      speed: 70,
      radius: 15,
      detectionRange: 220,
      fieldOfView: Math.PI / 2.3,
      heading: 0,
      detecting: false
    },
    {
      id: "security-sentry-d",
      x: 660,
      y: 205,
      patrolPoints: [{ x: 660, y: 205 }, { x: 660, y: 365 }],
      targetIndex: 1,
      speed: 64,
      radius: 14,
      detectionRange: 190,
      fieldOfView: Math.PI / 2.5,
      heading: Math.PI / 2,
      detecting: false
    }
  ],
  energyCells: [
    { id: "security-cell-a", x: 340, y: 610, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "security-cell-b", x: 710, y: 610, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "security-cell-c", x: 1140, y: 610, radius: 13, points: ENERGY_CELL_POINTS }
  ],
  periscope: { x: -100, y: -100, enabled: false }
};

const levelFourLayout = {
  obstacles: [
    { x: 155, y: 145, width: 140, height: 74, label: "COOLANT CONTROL", kind: "cabinet" },
    { x: 990, y: 145, width: 142, height: 74, label: "CONTAINMENT ARRAY", kind: "cabinet" },
    { x: 555, y: 225, width: 170, height: 178, label: "FISSION CORE // HOT", kind: "reactor-core" },
    { x: 240, y: 450, width: 108, height: 58, label: "SERVICE CONSOLE", kind: "console" },
    { x: 930, y: 450, width: 108, height: 58, label: "SERVICE CONSOLE", kind: "console" },
    { x: 875, y: 185, width: 84, height: 58, label: "GLASS ARRAY", kind: "tube" }
  ],
  doors: [
    {
      id: "reactor-coolant-gate",
      label: "COOLANT GATE",
      linkId: "R-01",
      x: 420,
      y: 410,
      width: 22,
      height: 170,
      slideX: -72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    },
    {
      id: "reactor-containment-gate",
      label: "CONTAINMENT GATE",
      linkId: "R-02",
      x: 860,
      y: 410,
      width: 22,
      height: 170,
      slideX: 72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    },
    {
      id: "training-exit",
      label: "REACTOR AIRLOCK",
      linkId: "X-04",
      x: 1212,
      y: ROOM_WALL,
      width: 34,
      height: HEIGHT - ROOM_WALL * 2,
      slideX: 72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    }
  ],
  switches: [
    {
      id: "coolant-purge",
      label: "COOLANT PURGE",
      x: 220,
      y: 560,
      doorId: "reactor-coolant-gate",
      range: 82,
      active: false,
      color: "#7ce9ff",
      order: 1
    },
    {
      id: "containment-lock",
      label: "CONTAINMENT",
      x: 640,
      y: 560,
      doorId: "reactor-containment-gate",
      range: 82,
      active: false,
      color: "#ffc276",
      order: 2
    },
    {
      id: "reactor-shutdown",
      label: "REACTOR SHUTDOWN",
      x: 1060,
      y: 560,
      doorId: "training-exit",
      range: 88,
      active: false,
      color: "#ff8b72",
      order: 3
    }
  ],
  receivers: [
    {
      id: "receiver-r04-a",
      label: "RECEIVER // R-04A",
      x: 830,
      y: 293,
      width: 24,
      height: 42,
      charge: 0,
      chargeTime: 0.85,
      illuminated: false,
      charged: false,
      enabled: true,
      kind: "receiver"
    },
    {
      id: "receiver-r04-b",
      label: "RECEIVER // R-04B",
      x: 690,
      y: 500,
      width: 24,
      height: 42,
      charge: 0,
      chargeTime: 0.85,
      illuminated: false,
      charged: false,
      enabled: true,
      kind: "receiver"
    },
    {
      id: "receiver-r04-c",
      label: "RECEIVER // R-04C",
      x: 420,
      y: 200,
      width: 24,
      height: 42,
      charge: 0,
      chargeTime: 0.85,
      illuminated: false,
      charged: false,
      enabled: true,
      kind: "receiver"
    }
  ],
  training: {
    spawnX: 640,
    spawnY: 610,
    exitX: 1190,
    exitY: 360,
    exitRange: 36,
    completed: false
  },
  anodes: [
    { id: "glass-anode-a", x: 278, y: 324, width: 50, height: 68, damage: 28, label: "GLASS ANODE // OVERHEAT" },
    { id: "glass-anode-b", x: 968, y: 324, width: 50, height: 68, damage: 28, label: "GLASS ANODE // OVERHEAT" },
    { id: "glass-anode-c", x: 476, y: 438, width: 50, height: 68, damage: 28, label: "GLASS ANODE // OVERHEAT" },
    { id: "glass-anode-d", x: 754, y: 438, width: 50, height: 68, damage: 28, label: "GLASS ANODE // OVERHEAT" }
  ],
  lasers: [
    {
      id: "reactor-flux-a",
      x: 72,
      y: 252,
      width: 420,
      height: 10,
      period: 5.2,
      activeDuration: 3.2,
      phase: 0.4,
      motionAxis: "y",
      motionRange: 26,
      motionPeriod: 3.4,
      damage: 30,
      label: "REACTOR FLUX // NORTH LANE"
    },
    {
      id: "reactor-flux-b",
      x: 788,
      y: 252,
      width: 420,
      height: 10,
      period: 4.7,
      activeDuration: 2.8,
      phase: 1.8,
      motionAxis: "y",
      motionRange: 24,
      motionPeriod: 3.8,
      damage: 30,
      label: "REACTOR FLUX // EAST LANE"
    },
    {
      id: "reactor-flux-c",
      x: 360,
      y: 408,
      width: 560,
      height: 10,
      period: 5.5,
      activeDuration: 3.1,
      phase: 2.6,
      motionAxis: "y",
      motionRange: 22,
      motionPeriod: 4.2,
      damage: 30,
      label: "REACTOR FLUX // CORE LANE"
    }
  ],
  sentries: [],
  energyCells: [
    { id: "reactor-cell-a", x: 350, y: 620, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "reactor-cell-b", x: 800, y: 620, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "reactor-cell-c", x: 1160, y: 620, radius: 13, points: ENERGY_CELL_POINTS }
  ],
  periscope: { x: 640, y: 314, enabled: true }
};

const levelFiveLayout = {
  obstacles: [
    { x: 102, y: 142, width: 126, height: 70, label: "SECURITY HUB // S-05", kind: "cabinet" },
    { x: 1048, y: 142, width: 138, height: 70, label: "ESCAPE CONTROL", kind: "cabinet" },
    { x: 555, y: 238, width: 170, height: 164, label: "FINAL REACTOR // CRITICAL", kind: "reactor-core" },
    { x: 270, y: 352, width: 92, height: 62, label: "HIDE // COVER", kind: "cover" },
    { x: 468, y: 442, width: 94, height: 58, label: "HIDE // COVER", kind: "cover" },
    { x: 754, y: 434, width: 94, height: 62, label: "HIDE // COVER", kind: "cover" },
    { x: 916, y: 298, width: 96, height: 60, label: "HIDE // COVER", kind: "cover" },
    { x: 1090, y: 426, width: 72, height: 58, label: "HIDE // COVER", kind: "cover" },
    { x: 486, y: 155, width: 74, height: 48, label: "RELAY CONSOLE", kind: "console" },
    { x: 804, y: 495, width: 82, height: 48, label: "COOLANT CONSOLE", kind: "console" }
  ],
  doors: [
    {
      id: "escape-security-gate",
      label: "SECURITY BULKHEAD",
      linkId: "F-01",
      x: 400,
      y: ROOM_WALL,
      width: 22,
      height: HEIGHT - ROOM_WALL * 2,
      slideX: -72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    },
    {
      id: "escape-array-gate",
      label: "ARRAY BULKHEAD",
      linkId: "F-02",
      x: 850,
      y: ROOM_WALL,
      width: 22,
      height: HEIGHT - ROOM_WALL * 2,
      slideX: 72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    },
    {
      id: "escape-coolant-gate",
      label: "COOLANT BULKHEAD",
      linkId: "F-03",
      x: 1060,
      y: ROOM_WALL,
      width: 22,
      height: HEIGHT - ROOM_WALL * 2,
      slideX: 72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    },
    {
      id: "training-exit",
      label: "FINAL ESCAPE AIRLOCK",
      linkId: "X-05",
      x: 1212,
      y: ROOM_WALL,
      width: 34,
      height: HEIGHT - ROOM_WALL * 2,
      slideX: 72,
      slideY: 0,
      openAmount: 0,
      targetOpen: false
    }
  ],
  switches: [
    {
      id: "security-override",
      label: "SECURITY OVERRIDE",
      x: 246,
      y: 630,
      doorId: "escape-security-gate",
      range: 88,
      active: false,
      color: "#7ce9ff",
      order: 1
    },
    {
      id: "array-bridge",
      label: "ARRAY BRIDGE",
      x: 640,
      y: 590,
      doorId: "escape-array-gate",
      range: 88,
      active: false,
      color: "#9bafff",
      order: 2
    },
    {
      id: "coolant-transfer",
      label: "COOLANT TRANSFER",
      x: 944,
      y: 570,
      doorId: "escape-coolant-gate",
      range: 88,
      active: false,
      color: "#ffc276",
      order: 3
    },
    {
      id: "final-reactor-shutdown",
      label: "FINAL REACTOR SHUTDOWN",
      x: 1140,
      y: 570,
      doorId: "training-exit",
      range: 88,
      active: false,
      color: "#ff8b72",
      order: 4
    }
  ],
  receivers: [
    {
      id: "receiver-r05-a",
      label: "RECEIVER // R-05A",
      x: 790,
      y: 294,
      width: 24,
      height: 42,
      charge: 0,
      chargeTime: 0.9,
      illuminated: false,
      charged: false,
      enabled: true,
      kind: "receiver"
    },
    {
      id: "receiver-r05-b",
      label: "RECEIVER // R-05B",
      x: 628,
      y: 510,
      width: 24,
      height: 42,
      charge: 0,
      chargeTime: 0.9,
      illuminated: false,
      charged: false,
      enabled: true,
      kind: "receiver"
    },
    {
      id: "receiver-r05-c",
      label: "RECEIVER // R-05C",
      x: 470,
      y: 190,
      width: 24,
      height: 42,
      charge: 0,
      chargeTime: 0.9,
      illuminated: false,
      charged: false,
      enabled: true,
      kind: "receiver"
    }
  ],
  training: {
    spawnX: 166,
    spawnY: 620,
    exitX: 1190,
    exitY: 360,
    exitRange: 38,
    completed: false
  },
  anodes: [
    { id: "escape-anode-a", x: 474, y: 316, width: 48, height: 66, damage: 26, label: "GLASS ANODE // OVERHEAT" },
    { id: "escape-anode-b", x: 778, y: 316, width: 48, height: 66, damage: 26, label: "GLASS ANODE // OVERHEAT" },
    { id: "escape-anode-c", x: 900, y: 440, width: 48, height: 66, damage: 26, label: "GLASS ANODE // OVERHEAT" }
  ],
  lasers: [
    {
      id: "escape-security-laser",
      x: 64,
      y: 276,
      width: 316,
      height: 9,
      period: 5.2,
      activeDuration: 3.1,
      phase: 0.3,
      motionAxis: "y",
      motionRange: 22,
      motionPeriod: 3.7,
      damage: 22,
      label: "SECURITY LASER // WEST"
    },
    {
      id: "escape-array-laser",
      x: 430,
      y: 248,
      width: 390,
      height: 9,
      period: 4.8,
      activeDuration: 2.9,
      phase: 1.1,
      motionAxis: "y",
      motionRange: 28,
      motionPeriod: 3.4,
      damage: 28,
      reactorLinked: true,
      label: "REACTOR FLUX // ARRAY LANE"
    },
    {
      id: "escape-coolant-laser",
      x: 882,
      y: 360,
      width: 164,
      height: 9,
      period: 4.6,
      activeDuration: 2.7,
      phase: 2.4,
      motionAxis: "y",
      motionRange: 32,
      motionPeriod: 3.8,
      damage: 26,
      reactorLinked: true,
      label: "COOLANT LASER // EAST"
    },
    {
      id: "escape-airlock-laser",
      x: 1092,
      y: 314,
      width: 108,
      height: 9,
      period: 5.5,
      activeDuration: 2.8,
      phase: 1.8,
      motionAxis: "y",
      motionRange: 24,
      motionPeriod: 4.1,
      damage: 30,
      label: "AIRLOCK LASER // FINAL"
    }
  ],
  sentries: [
    {
      id: "escape-sentry-west",
      x: 242,
      y: 226,
      patrolPoints: [{ x: 150, y: 226 }, { x: 342, y: 226 }],
      targetIndex: 1,
      speed: 70,
      radius: 15,
      detectionRange: 192,
      fieldOfView: Math.PI / 2.3,
      heading: 0,
      detecting: false
    },
    {
      id: "escape-sentry-array",
      x: 640,
      y: 185,
      patrolPoints: [{ x: 492, y: 185 }, { x: 788, y: 185 }],
      targetIndex: 1,
      speed: 76,
      radius: 15,
      detectionRange: 205,
      fieldOfView: Math.PI / 2.25,
      heading: 0,
      detecting: false
    },
    {
      id: "escape-sentry-coolant",
      x: 948,
      y: 244,
      patrolPoints: [{ x: 890, y: 244 }, { x: 1024, y: 244 }],
      targetIndex: 1,
      speed: 78,
      radius: 15,
      detectionRange: 188,
      fieldOfView: Math.PI / 2.2,
      heading: 0,
      detecting: false
    },
    {
      id: "escape-sentry-airlock",
      x: 1130,
      y: 444,
      patrolPoints: [{ x: 1096, y: 444 }, { x: 1170, y: 444 }],
      targetIndex: 1,
      speed: 72,
      radius: 14,
      detectionRange: 168,
      fieldOfView: Math.PI / 2.4,
      heading: 0,
      detecting: false
    }
  ],
  energyCells: [
    { id: "escape-cell-a", x: 330, y: 610, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "escape-cell-b", x: 700, y: 620, radius: 13, points: ENERGY_CELL_POINTS },
    { id: "escape-cell-c", x: 1000, y: 620, radius: 13, points: ENERGY_CELL_POINTS }
  ],
  periscope: { x: 640, y: 314, enabled: true }
};

const levelLayouts = {
  1: levelOneLayout,
  2: levelTwoLayout,
  3: levelThreeLayout,
  4: levelFourLayout,
  5: levelFiveLayout
};

function replaceEntities(target, replacements) {
  target.splice(0, target.length, ...copyEntities(replacements));
}

function loadLevelLayout(levelId) {
  const layout = levelLayouts[levelId];
  if (!layout) {
    throw new Error(`Unknown level: ${levelId}`);
  }

  replaceEntities(obstacles, layout.obstacles);
  replaceEntities(doors, layout.doors);
  replaceEntities(energySwitches, layout.switches);
  replaceEntities(anodeHazards, layout.anodes);
  replaceEntities(laserZones, layout.lasers);
  replaceEntities(securitySentries, layout.sentries);
  energyCells = copyEntities(layout.energyCells || []);
  activeReceivers = copyEntities(layout.receivers || [layout.receiver]);
  if (activeReceivers.length === 0) {
    throw new Error(`Level ${levelId} must define at least one receiver.`);
  }
  trainingReceiver = activeReceivers[0];
  Object.assign(trainingLevel, layout.training);
  periscope.x = layout.periscope.x;
  periscope.y = layout.periscope.y;
  periscope.enabled = layout.periscope.enabled;
  trainingExitDoor = doors.find((door) => door.id === "training-exit");
  if (!trainingExitDoor) {
    throw new Error(`Level ${levelId} must define a training exit door.`);
  }
}

function updateLevelSelectAvailability() {
  let completedCount = 0;
  for (let levelId = 1; levelId <= 5; levelId += 1) {
    const button = document.getElementById(`level-${levelId}-button`);
    const status = document.getElementById(`level-${levelId}-status`);
    const completed = Boolean(levelProgress[levelId]);
    const unlocked = levelId === 1 || Boolean(levelProgress[levelId - 1]);
    let statusText = "LOCKED";
    if (completed) {
      statusText = "✓ COMPLETED";
    } else if (unlocked) {
      statusText = levelId === 1 ? "READY" : "UNLOCKED";
    }

    button.disabled = !unlocked;
    button.classList.toggle("is-locked", !unlocked);
    button.classList.toggle("is-unlocked", unlocked && !completed);
    button.classList.toggle("is-completed", completed);
    button.setAttribute(
      "aria-label",
      `${levelDefinitions[levelId].title.replace(" // ", " - ")} - ${statusText.toLowerCase()}`
    );
    status.textContent = statusText;
    if (completed) {
      completedCount += 1;
    }
  }

  document.getElementById("level-progress-count").textContent =
    `${String(completedCount).padStart(2, "0")} / 05 COMPLETE`;
  const progressMeter = document.getElementById("level-progress-meter");
  progressMeter.setAttribute("aria-valuenow", String(completedCount));
  document.getElementById("level-progress-fill").style.width = `${completedCount / 5 * 100}%`;
}

function updateScoreDisplay() {
  const formattedScore = playerScore.toLocaleString("en-US");
  scoreLabel.textContent = formattedScore;
  completionScore.textContent = formattedScore;
  gameOverScore.textContent = formattedScore;
}

function addScore(points) {
  playerScore += points;
  updateScoreDisplay();
}

function awardPuzzleBonus(puzzleId) {
  if (puzzleBonusesEarned.has(puzzleId)) {
    return;
  }
  puzzleBonusesEarned.add(puzzleId);
  addScore(PUZZLE_BONUS_POINTS);
}

function completeCurrentLevel() {
  if (trainingLevel.completed) {
    return;
  }
  trainingLevel.completed = true;
  playSound("complete");
  addScore(LEVEL_COMPLETION_BONUS);
  levelProgress[currentLevelId] = true;
  localStorage.setItem(`g1118.level${currentLevelId}-complete`, "true");
  updateLevelSelectAvailability();

  const definition = levelDefinitions[currentLevelId];
  completionSectorLabel.textContent = definition.sector;
  completionTitle.textContent = currentLevelId === 5 ? "MISSION COMPLETED" : `Level ${currentLevelId} Complete`;
  completionDescription.textContent = definition.completion;
  completionStamp.textContent = definition.stamp;
  retryLevelButton.querySelector("span:nth-child(2)").textContent = `Replay Level ${currentLevelId}`;
  const nextLevel = currentLevelId + 1;
  continueLevelButton.hidden = nextLevel > 5;
  if (nextLevel <= 5) {
    continueLevelLabel.textContent = `Continue to Level ${nextLevel}`;
  }
  document.body.classList.toggle("mission-victory", currentLevelId === 5);
  showScreen("completed");
}

function showScreen(name) {
  paused = false;
  pauseScreen.hidden = true;
  if (activeScreen === "play" && name !== "play") {
    periscope.active = false;
    periscope.feedbackTimer = 0;
  }
  activeScreen = name;
  pressedKeys.clear();
  rotationKeys.clear();
  for (const [screenName, element] of Object.entries(screens)) {
    element.hidden = screenName !== name;
  }
}

function pauseGame() {
  if (activeScreen !== "play" || paused) {
    return;
  }
  paused = true;
  pressedKeys.clear();
  rotationKeys.clear();
  document.getElementById("pause-level-label").textContent = playTitle.textContent.toUpperCase();
  pauseScreen.hidden = false;
  document.getElementById("resume-game-button").focus();
}

function resumeGame() {
  if (!paused) {
    return;
  }
  paused = false;
  pauseScreen.hidden = true;
  document.getElementById("pause-button").focus();
}

// Draw a top-down chamber, using a clear cross-corridor to guide exploration.
function drawLaboratory(time) {
  const securityZone = currentLevelId === 3;
  const reactorZone = currentLevelId === 4;
  const finalEscapeZone = currentLevelId === 5;
  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(
    0,
    finalEscapeZone ? "#161625" : reactorZone ? "#211516" : securityZone ? "#09151d" : "#101d32"
  );
  background.addColorStop(
    0.5,
    finalEscapeZone ? "#090d18" : reactorZone ? "#0e0b0d" : securityZone ? "#050b13" : "#080f20"
  );
  background.addColorStop(
    1,
    finalEscapeZone ? "#21121f" : reactorZone ? "#1c1112" : securityZone ? "#10111c" : "#17112c"
  );
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const roomGlow = context.createRadialGradient(640, 360, 40, 640, 360, 720);
  roomGlow.addColorStop(
    0,
    finalEscapeZone
      ? "rgba(129, 59, 121, 0.19)"
      : reactorZone ? "rgba(202, 91, 42, 0.18)" : securityZone ? "rgba(37, 112, 91, 0.13)" : "rgba(56, 108, 158, 0.17)"
  );
  roomGlow.addColorStop(
    0.7,
    finalEscapeZone
      ? "rgba(72, 35, 91, 0.1)"
      : reactorZone ? "rgba(115, 44, 30, 0.08)" : securityZone ? "rgba(25, 71, 66, 0.06)" : "rgba(32, 54, 104, 0.08)"
  );
  roomGlow.addColorStop(1, "rgba(8, 13, 30, 0)");
  context.fillStyle = roomGlow;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  drawFloorAndCorridors();
  if (securityZone) {
    drawSecurityFloorGuides();
  } else if (reactorZone) {
    drawReactorFloorGuides();
  } else if (finalEscapeZone) {
    drawFinalEscapeFloorGuides();
  }
  drawRoomWalls();
  drawEnergyConduits(time);
  drawAmbientEffects(time);
  drawEquipment(time);
  drawDoors(time);
  drawEnergySwitches(time);
  drawTrainingExitMarker(time);
}

function getDoorPanelRect(door, openAmount = door.openAmount) {
  return {
    x: door.x + door.slideX * openAmount,
    y: door.y + door.slideY * openAmount,
    width: door.width,
    height: door.height,
    label: door.label,
    kind: "door"
  };
}

function getDoorCollisionRects() {
  return doors
    .filter((door) => door.openAmount < 0.97)
    .map((door) => getDoorPanelRect(door));
}

function getCollisionObjects(includeRetractedDoors = false) {
  const doorPanels = includeRetractedDoors
    ? doors.map((door) => getDoorPanelRect(door))
    : getDoorCollisionRects();
  return obstacles.concat(doorPanels);
}

function circleIntersectsRect(x, y, radius, rectangle) {
  const nearestX = Math.max(rectangle.x, Math.min(x, rectangle.x + rectangle.width));
  const nearestY = Math.max(rectangle.y, Math.min(y, rectangle.y + rectangle.height));
  const distanceX = x - nearestX;
  const distanceY = y - nearestY;
  return distanceX * distanceX + distanceY * distanceY < radius * radius;
}

function drawDoors(time) {
  for (const door of doors) {
    const panel = getDoorPanelRect(door);
    const accent = door.targetOpen ? "#6df3e8" : "#b18cff";
    const pulse = reduceMotion ? 0.65 : 0.4 + (Math.sin(time * 0.004) + 1) * 0.18;

    context.fillStyle = "rgba(4, 10, 21, 0.96)";
    context.strokeStyle = "rgba(103, 163, 193, 0.65)";
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(door.x - 8, door.y - 8, door.width + 16, door.height + 16, 5);
    context.fill();
    context.stroke();

    context.fillStyle = "rgba(74, 108, 139, 0.45)";
    context.fillRect(door.x - 4, door.y - 4, door.width + 8, door.height + 8);

    const panelGradient = context.createLinearGradient(panel.x, panel.y, panel.x + panel.width, panel.y + panel.height);
    panelGradient.addColorStop(0, "#19283e");
    panelGradient.addColorStop(0.5, "#35465d");
    panelGradient.addColorStop(1, "#172338");
    context.fillStyle = panelGradient;
    context.strokeStyle = accent;
    context.lineWidth = 1.5;
    context.shadowColor = accent;
    context.shadowBlur = door.targetOpen
      ? 8 + pulse * 5
      : door.openAmount > 0.01 ? 8 : 4;
    context.beginPath();
    context.roundRect(panel.x, panel.y, panel.width, panel.height, 3);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;

    context.strokeStyle = "rgba(174, 218, 234, 0.3)";
    context.lineWidth = 1;
    for (let offset = panel.y + 12; offset < panel.y + panel.height; offset += 14) {
      context.beginPath();
      context.moveTo(panel.x + 3, offset);
      context.lineTo(panel.x + panel.width - 3, offset);
      context.stroke();
    }

    if (door.targetOpen && door.openAmount < 0.97) {
      const sweep = reduceMotion ? 0.5 : (time * 0.00022) % 1;
      context.fillStyle = accent;
      context.globalAlpha = 0.55;
      context.shadowColor = accent;
      context.shadowBlur = 7;
      context.fillRect(
        panel.x + panel.width / 2 - 1,
        panel.y + sweep * Math.max(0, panel.height - 8),
        2,
        8
      );
      context.globalAlpha = 1;
      context.shadowBlur = 0;
    }

    context.fillStyle = accent;
    context.globalAlpha = pulse;
    context.shadowColor = accent;
    context.shadowBlur = 9;
    context.fillRect(door.x + door.width / 2 - 2, door.y - 5, 4, 4);
    context.fillRect(door.x + door.width / 2 - 2, door.y + door.height + 1, 4, 4);
    context.globalAlpha = 1;
    context.shadowBlur = 0;

    context.fillStyle = "#b5d3e2";
    context.font = "8px Consolas, monospace";
    context.textAlign = "center";
    const doorStatus = door.targetOpen
      ? door.openAmount >= 0.97 ? "OPEN" : "OPENING"
      : door.openAmount <= 0.03 ? "SEALED" : "CLOSING";
    if (door.id === "training-exit") {
      context.save();
      context.translate(panel.x + panel.width / 2, panel.y + panel.height / 2);
      context.rotate(-Math.PI / 2);
      context.fillText(`${door.label} // ${door.linkId} // ${doorStatus}`, 0, 0);
      context.restore();
    } else {
      context.fillText(
        `${door.label} // ${door.linkId} // ${doorStatus}`,
        door.x + door.width / 2,
        door.y - 13
      );
    }
  }
}

function getDoorForSwitch(energySwitch) {
  return doors.find((door) => door.id === energySwitch.doorId);
}

function getNearbySwitch() {
  let nearby = null;
  let nearestDistance = Infinity;
  for (const energySwitch of energySwitches) {
    const distance = Math.hypot(player.x - energySwitch.x, player.y - energySwitch.y);
    if (distance <= energySwitch.range && distance < nearestDistance) {
      nearby = energySwitch;
      nearestDistance = distance;
    }
  }
  return nearby;
}

function isReceiverGateLocked(energySwitch) {
  const receiverGateId = currentLevelId === 1 ? "east-switch" : "relay-switch";
  return currentLevelId < 3 &&
    energySwitch.id === receiverGateId &&
    !trainingReceiver.charged;
}

function drawEnergySwitches(time) {
  for (const energySwitch of energySwitches) {
    const { x, y, color, active, label } = energySwitch;
    const door = getDoorForSwitch(energySwitch);
    const isNearby = activeScreen === "play" &&
      Math.hypot(player.x - x, player.y - y) <= energySwitch.range;
    const pulse = reduceMotion ? 0.7 : 0.48 + (Math.sin(time * 0.005 + x) + 1) * 0.24;

    context.fillStyle = "rgba(4, 12, 24, 0.94)";
    context.strokeStyle = active ? color : "rgba(109, 162, 191, 0.56)";
    context.lineWidth = 1.5;
    context.shadowColor = color;
    context.shadowBlur = active ? 16 : 4;
    context.beginPath();
    context.roundRect(x - 42, y - 28, 84, 56, 6);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;

    context.fillStyle = "rgba(26, 48, 69, 0.9)";
    context.beginPath();
    context.roundRect(x - 12, y - 19, 24, 27, 8);
    context.fill();
    context.fillStyle = active ? color : "#536d84";
    context.shadowColor = color;
    context.shadowBlur = active ? 10 + pulse * 5 : 3;
    context.beginPath();
    context.arc(x, active ? y - 10 : y - 1, 7, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;

    if (active) {
      context.strokeStyle = color;
      context.globalAlpha = 0.4 + pulse * 0.45;
      context.lineWidth = 1;
      context.beginPath();
      context.arc(x, y - 10, 12 + pulse * 2, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
    }

    context.fillStyle = color;
    context.globalAlpha = active ? pulse : 0.45;
    context.beginPath();
    context.arc(x + 25, y - 17, 3, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = 1;

    context.fillStyle = "#c5dbe7";
    context.font = "8px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(label, x, y + 18);
    context.fillStyle = active ? color : "rgba(139, 164, 184, 0.8)";
    context.font = "7px Consolas, monospace";
    context.fillText(`LINK ${door.linkId}`, x, y + 26);

    if (isNearby) {
      const isLockedEastGate = isReceiverGateLocked(energySwitch);
      const isUnderSecurityScan = (currentLevelId === 3 || currentLevelId === 5) &&
        securitySentries.some((sentry) => sentry.detecting);
      const nextReactorSwitch = energySwitches[reactorSwitchIndex];
      const reactorAction = reactorReceiverIndex < activeReceivers.length
        ? `LOCKED // CHARGE ${activeReceivers[reactorReceiverIndex].label.replace("RECEIVER // ", "")}`
        : reactorShutdown
          ? "REACTOR // SHUT DOWN"
          : energySwitch === nextReactorSwitch
            ? `E // ACTIVATE${reactorSwitchIndex > 0 ? ` // ${Math.ceil(reactorSequenceTimer)}S` : ""}`
            : `ORDER // ${nextReactorSwitch ? nextReactorSwitch.label : "COMPLETE"}`;
      const nextFinalSwitch = energySwitches[finalSwitchIndex];
      const finalAction = finalReactorShutdown
        ? "REACTOR // SHUT DOWN"
        : finalSwitchIndex === 1 && finalReceiverIndex < activeReceivers.length
          ? `LOCKED // SYNC ${activeReceivers[finalReceiverIndex].label.replace("RECEIVER // ", "")}`
          : energySwitch === nextFinalSwitch
            ? `E // ACTIVATE${finalSwitchIndex > 1 ? ` // ${Math.ceil(finalSequenceTimer)}S` : ""}`
            : `ORDER // ${nextFinalSwitch ? nextFinalSwitch.label : "COMPLETE"}`;
      const action = isUnderSecurityScan
        ? "SCAN // HIDE IN COVER"
        : currentLevelId === 5
          ? finalAction
          : currentLevelId === 4
            ? reactorAction
            : isLockedEastGate
              ? `LOCKED // CHARGE R-0${currentLevelId}`
              : active ? "E // CLOSE" : "E // ACTIVATE";
      const prompt = `${action} ${label}`;
      context.font = "9px Consolas, monospace";
      const promptWidth = context.measureText(prompt).width + 18;
      const promptY = currentLevelId === 5 && energySwitch.id === "security-override"
        ? y + 34
        : y - 57;
      context.fillStyle = "rgba(5, 14, 27, 0.95)";
      context.strokeStyle = color;
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(x - promptWidth / 2, promptY, promptWidth, 21, 4);
      context.fill();
      context.stroke();
      context.fillStyle = "#e4faff";
      context.font = "9px Consolas, monospace";
      context.fillText(prompt, x, promptY + 14);
    }
  }
}

function drawTrainingExitMarker(time) {
  const isOpen = trainingExitDoor.openAmount >= 0.97;
  const color = isOpen ? "#7df6e4" : "#ffad78";
  const pulse = reduceMotion ? 0.65 : 0.48 + (Math.sin(time * 0.006) + 1) * 0.2;

  context.save();
  context.strokeStyle = color;
  context.fillStyle = isOpen ? "rgba(70, 235, 206, 0.12)" : "rgba(255, 142, 93, 0.1)";
  context.shadowColor = color;
  context.shadowBlur = 12;
  context.lineWidth = 2;
  context.beginPath();
  context.arc(trainingLevel.exitX, trainingLevel.exitY, 17, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.globalAlpha = pulse;
  context.beginPath();
  context.arc(trainingLevel.exitX, trainingLevel.exitY, 24, 0, Math.PI * 2);
  context.stroke();
  context.globalAlpha = 1;
  context.shadowBlur = 0;
  context.fillStyle = color;
  context.font = "8px Consolas, monospace";
  context.textAlign = "center";
  context.fillText(`EXIT // ${isOpen ? "OPEN" : "SEALED"}`, trainingLevel.exitX, trainingLevel.exitY + 36);
  context.restore();
}

function drawTrainingReceiver(receiver, time) {
  if (!receiver.enabled) {
    return;
  }
  const centerX = receiver.x + receiver.width / 2;
  const centerY = receiver.y + receiver.height / 2;
  const lit = receiver.illuminated || receiver.charged;
  const isNextReactorReceiver = (currentLevelId === 4 &&
    activeReceivers[reactorReceiverIndex] === receiver) ||
    (currentLevelId === 5 && finalSwitchIndex === 1 &&
      activeReceivers[finalReceiverIndex] === receiver);
  const color = receiver.charged
    ? "#83ffe4"
    : lit ? "#e5ffff" : isNextReactorReceiver ? "#ffc276" : "#65d9ee";
  const charge = Math.min(1, receiver.charge / receiver.chargeTime);

  context.save();
  context.fillStyle = "rgba(5, 14, 28, 0.96)";
  context.strokeStyle = color;
  context.lineWidth = 1.5;
  context.shadowColor = color;
  context.shadowBlur = lit ? 16 : 6;
  context.beginPath();
  context.roundRect(receiver.x, receiver.y, receiver.width, receiver.height, 5);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;

  context.fillStyle = lit ? "rgba(134, 255, 231, 0.9)" : "rgba(62, 115, 145, 0.9)";
  context.beginPath();
  context.arc(centerX, centerY, 5 + (lit && !reduceMotion ? Math.sin(time * 0.01) * 1.5 : 0), 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(180, 236, 247, 0.75)";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(centerX, centerY, 9, 0, Math.PI * 2);
  context.stroke();

  context.fillStyle = "rgba(4, 10, 20, 0.96)";
  context.fillRect(receiver.x - 3, receiver.y + receiver.height + 4, receiver.width + 6, 4);
  context.fillStyle = receiver.charged ? "#83ffe4" : color;
  context.fillRect(receiver.x - 3, receiver.y + receiver.height + 4, (receiver.width + 6) * charge, 4);
  context.fillStyle = color;
  context.font = "8px Consolas, monospace";
  context.textAlign = "center";
  context.fillText(receiver.label, centerX, receiver.y - 9);
  context.fillStyle = "#b9dbe8";
  context.font = "7px Consolas, monospace";
  context.fillText(
    receiver.charged ? "CHARGED" : lit ? "CHARGING" : isNextReactorReceiver ? "NEXT IN SEQUENCE" : "STANDBY",
    centerX,
    receiver.y + receiver.height + 18
  );
  context.restore();
}

function updateDoors(deltaSeconds) {
  for (const door of doors) {
    const wasOpen = door.openAmount > 0.02;
    const target = door.targetOpen ? 1 : 0;
    const amount = door.openAmount + (target - door.openAmount) * Math.min(1, deltaSeconds * 3);
    const nextAmount = Math.abs(target - amount) < 0.003 ? target : amount;

    if (nextAmount < door.openAmount) {
      const closingPanel = getDoorPanelRect(door, nextAmount);
      if (circleIntersectsRect(player.x, player.y, PLAYER_RADIUS, closingPanel)) {
        continue;
      }
    }
    door.openAmount = nextAmount;
    if (!wasOpen && door.openAmount > 0.02) {
      playSound("door");
    }
  }
}

function isReactorShutdown() {
  return (currentLevelId === 4 && reactorShutdown) ||
    (currentLevelId === 5 && finalReactorShutdown);
}

function isLaserActive(zone, time) {
  if (
    (currentLevelId === 4 && reactorShutdown) ||
    (currentLevelId === 5 && finalReactorShutdown && zone.reactorLinked)
  ) {
    return false;
  }
  return ((time / 1000 + zone.phase) % zone.period) < zone.activeDuration;
}

function getLaserRectangle(zone, time) {
  const rectangle = { x: zone.x, y: zone.y, width: zone.width, height: zone.height };
  if (zone.motionAxis && zone.motionRange && zone.motionPeriod) {
    const offset = Math.sin(time / 1000 * (Math.PI * 2 / zone.motionPeriod) + zone.phase) *
      zone.motionRange;
    rectangle[zone.motionAxis] += offset;
  }
  return rectangle;
}

function drawHazards(time) {
  const reactorStable = isReactorShutdown();
  for (const zone of laserZones) {
    const zoneStable = reactorStable && (currentLevelId === 4 || zone.reactorLinked);
    const active = isLaserActive(zone, time);
    const { x, y, width, height } = getLaserRectangle(zone, time);
    const { label } = zone;
    const color = zoneStable ? "#73e9c2" : active ? "#ff5975" : "#f2b85c";
    const pulse = reduceMotion ? 0.65 : 0.42 + (Math.sin(time * 0.008) + 1) * 0.18;

    context.save();
    context.fillStyle = zoneStable
      ? "rgba(80, 219, 174, 0.035)"
      : active ? "rgba(255, 54, 91, 0.10)" : "rgba(231, 160, 76, 0.055)";
    context.fillRect(x, y - 10, width, height + 20);
    context.strokeStyle = active ? "rgba(255, 94, 120, 0.55)" : "rgba(231, 177, 91, 0.34)";
    context.setLineDash([6, 8]);
    context.strokeRect(x, y - 8, width, height + 16);
    context.setLineDash([]);

    for (let stripeX = x + 8; stripeX < x + width - 8; stripeX += 22) {
      context.strokeStyle = active ? "rgba(255, 99, 120, 0.30)" : "rgba(236, 190, 108, 0.18)";
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(stripeX, y + height + 5);
      context.lineTo(stripeX + 8, y + height + 13);
      context.stroke();
    }

    context.fillStyle = "#141b2a";
    context.strokeStyle = color;
    context.shadowColor = color;
    context.shadowBlur = active ? 12 : 4;
    for (const emitterX of [x, x + width - 12]) {
      context.beginPath();
      context.roundRect(emitterX, y - 7, 12, height + 14, 3);
      context.fill();
      context.stroke();
      context.fillStyle = color;
      context.globalAlpha = pulse;
      context.fillRect(emitterX + 4, y - 3, 4, height + 6);
      context.globalAlpha = 1;
    }
    context.shadowBlur = 0;

    context.strokeStyle = color;
    context.shadowColor = color;
    context.shadowBlur = active ? 18 : 3;
    context.lineWidth = active ? 5 : 2;
    context.globalAlpha = active ? 0.86 : 0.38;
    context.beginPath();
    context.moveTo(x + 12, y + height / 2);
    context.lineTo(x + width - 12, y + height / 2);
    context.stroke();
    if (active) {
      context.strokeStyle = "#ffe4ea";
      context.shadowBlur = 9;
      context.lineWidth = 1.5;
      context.globalAlpha = 0.95;
      context.beginPath();
      context.moveTo(x + 12, y + height / 2);
      context.lineTo(x + width - 12, y + height / 2);
      context.stroke();
    }
    context.globalAlpha = 1;
    context.shadowBlur = 0;
    context.fillStyle = color;
    context.font = "8px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(
      `${label} // ${zoneStable ? "STABLE" : active ? "ACTIVE" : "DORMANT"}`,
      x + width / 2,
      y - 13
    );
    context.restore();
  }

  for (const anode of anodeHazards) {
    const { x, y, width, height, label } = anode;
    const pulse = reduceMotion ? 0.65 : 0.42 + (Math.sin(time * 0.006 + x) + 1) * 0.2;
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    context.save();

    context.fillStyle = reactorStable ? "rgba(80, 219, 174, 0.035)" : "rgba(255, 104, 76, 0.055)";
    context.fillRect(x - 9, y - 9, width + 18, height + 18);
    context.strokeStyle = reactorStable ? "rgba(115, 233, 194, 0.42)" : "rgba(255, 144, 96, 0.48)";
    context.setLineDash([4, 5]);
    context.strokeRect(x - 7, y - 7, width + 14, height + 14);
    context.setLineDash([]);

    context.fillStyle = "rgba(13, 20, 34, 0.96)";
    context.strokeStyle = reactorStable ? "#73e9c2" : "#ffab77";
    context.lineWidth = 1.5;
    context.shadowColor = reactorStable ? "#73e9c2" : "#ff795f";
    context.shadowBlur = 10;
    context.beginPath();
    context.roundRect(x + 11, y + 4, width - 22, height - 8, 9);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;

    const glass = context.createLinearGradient(x + 12, y, x + width - 12, y);
    glass.addColorStop(0, reactorStable ? "rgba(115, 233, 194, 0.12)" : "rgba(255, 117, 91, 0.18)");
    glass.addColorStop(0.5, reactorStable ? `rgba(115, 233, 194, ${pulse * 0.48})` : `rgba(255, 196, 132, ${pulse})`);
    glass.addColorStop(1, reactorStable ? "rgba(115, 233, 194, 0.12)" : "rgba(255, 117, 91, 0.18)");
    context.fillStyle = glass;
    context.fillRect(x + 15, y + 10, width - 30, height - 20);
    context.strokeStyle = "#ffd7a0";
    context.globalAlpha = pulse;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(centerX, y + 12);
    context.lineTo(centerX, y + height - 12);
    context.stroke();
    context.globalAlpha = 1;

    context.fillStyle = reactorStable ? "#a5ffe2" : "#ffcc8e";
    context.font = "8px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(`${label} // ${reactorStable ? "STABLE" : "OVERHEAT"}`, centerX, y - 13);
    context.fillStyle = reactorStable ? "#73e9c2" : "#ff775f";
    context.font = "bold 9px Consolas, monospace";
    context.fillText("!", centerX, centerY + 3);
    context.restore();
  }
}

function drawSecuritySentries(time) {
  for (const sentry of securitySentries) {
    const { x, y, heading, detectionRange, fieldOfView, detecting, radius } = sentry;
    const coneColor = detecting ? "rgba(255, 66, 94, 0.19)" : "rgba(180, 119, 255, 0.085)";
    const coneStroke = detecting ? "rgba(255, 91, 116, 0.62)" : "rgba(176, 132, 255, 0.25)";
    const hover = reduceMotion ? 0 : Math.sin(time * 0.006 + x) * 1.2;
    const pulse = reduceMotion ? 0.7 : 0.55 + (Math.sin(time * 0.009 + x) + 1) * 0.18;

    context.save();
    context.fillStyle = coneColor;
    context.strokeStyle = coneStroke;
    context.beginPath();
    context.moveTo(x, y);
    context.arc(x, y, detectionRange, heading - fieldOfView / 2, heading + fieldOfView / 2);
    context.closePath();
    context.fill();
    context.stroke();

    context.translate(x, y + hover);
    context.rotate(heading);
    context.fillStyle = "#111b2d";
    context.strokeStyle = detecting ? "#ff647d" : "#aa8aff";
    context.lineWidth = 1.5;
    context.shadowColor = detecting ? "#ff526f" : "#9c77ff";
    context.shadowBlur = (detecting ? 14 : 7) + pulse * 6;
    context.beginPath();
    context.roundRect(-18, -12, 36, 24, 7);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;

    context.fillStyle = "#293b52";
    context.fillRect(-15, -16, 8, 4);
    context.fillRect(7, -16, 8, 4);
    context.fillRect(-15, 12, 8, 4);
    context.fillRect(7, 12, 8, 4);
    context.strokeStyle = detecting ? "rgba(255, 100, 125, 0.72)" : "rgba(124, 233, 238, 0.58)";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(6, 0, 10 + pulse, -0.75, 0.75);
    context.stroke();
    context.fillStyle = detecting ? "#ff526f" : "#7ce9ee";
    context.shadowColor = context.fillStyle;
    context.shadowBlur = 9;
    context.save();
    context.rotate(reduceMotion ? 0 : Math.sin(time * 0.003 + x) * 0.45);
    context.beginPath();
    context.ellipse(6, 0, 5, 7, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
    context.shadowBlur = 0;
    context.fillStyle = "#c2d7e5";
    context.font = "7px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(detecting ? "ALERT" : "SENTRY", 0, -20);
    context.restore();
  }
}

function updateSecuritySentries(deltaSeconds) {
  for (const sentry of securitySentries) {
    const wasDetecting = sentry.detecting;
    const target = sentry.patrolPoints[sentry.targetIndex];
    const deltaX = target.x - sentry.x;
    const deltaY = target.y - sentry.y;
    const distance = Math.hypot(deltaX, deltaY);
    const travel = sentry.speed * deltaSeconds;

    if (distance <= travel || distance < 0.5) {
      sentry.x = target.x;
      sentry.y = target.y;
      sentry.targetIndex = (sentry.targetIndex + 1) % sentry.patrolPoints.length;
    } else {
      sentry.x += deltaX / distance * travel;
      sentry.y += deltaY / distance * travel;
    }

    const nextPoint = sentry.patrolPoints[sentry.targetIndex];
    sentry.heading = Math.atan2(nextPoint.y - sentry.y, nextPoint.x - sentry.x);
    sentry.detecting = false;
    if (activeScreen !== "play") {
      continue;
    }

    const playerX = player.x - sentry.x;
    const playerY = player.y - sentry.y;
    const playerDistance = Math.hypot(playerX, playerY);
    if (playerDistance > sentry.detectionRange || playerDistance === 0) {
      continue;
    }

    const playerAngle = Math.atan2(playerY, playerX);
    const angleDifference = Math.atan2(
      Math.sin(playerAngle - sentry.heading),
      Math.cos(playerAngle - sentry.heading)
    );
    if (Math.abs(angleDifference) > sentry.fieldOfView / 2) {
      continue;
    }

    const directionX = playerX / playerDistance;
    const directionY = playerY / playerDistance;
    const blocked = getCollisionObjects().some((obstacle) => {
      const obstructionDistance = getRayRectangleDistance(sentry.x, sentry.y, directionX, directionY, obstacle);
      return obstructionDistance < playerDistance - PLAYER_RADIUS;
    });
    sentry.detecting = !blocked;
    if (sentry.detecting && !wasDetecting) {
      playSound("alert");
    }
  }
}

function updateHealthDisplay() {
  const health = Math.max(0, Math.round(player.health));
  playerHealthLabel.textContent = `${health} HP`;
  healthMeter.setAttribute("aria-valuenow", String(health));
  healthFill.style.width = `${health}%`;
  const state = health <= 35 ? "critical" : health <= 65 ? "warning" : "stable";
  healthMeter.dataset.state = state;
  playerHealthLabel.dataset.state = state;
}

function damagePlayer(amount, source) {
  if (player.invincibilityTimer > 0) {
    return;
  }

  player.health = Math.max(0, player.health - amount);
  player.invincibilityTimer = 1.2;
  player.damageAnimationTimer = 0.48;
  player.damageMessageTimer = 1.7;
  player.damageMessage = `SUIT HIT // ${source} // ${Math.round(player.health)} HP REMAINING`;

  if (player.health === 0) {
    playSound("game-over");
    gameOverDescription.textContent =
      `${levelDefinitions[currentLevelId].title} // Suit integrity depleted. Restart this level to try again.`;
    showScreen("gameOver");
  }

  updateHealthDisplay();
}

function collectEnergyCells() {
  if (activeScreen !== "play") {
    return;
  }

  for (const cell of energyCells) {
    if (
      !cell.collected &&
      Math.hypot(player.x - cell.x, player.y - cell.y) <= PLAYER_RADIUS + cell.radius
    ) {
      cell.collected = true;
      collectionBursts.push({ x: cell.x, y: cell.y, age: 0 });
      addScore(cell.points);
      player.scoreMessageTimer = 1.5;
      player.scoreMessage = `ENERGY CELL // +${cell.points} POINTS`;
    }
  }
}

function updateCollectionBursts(deltaSeconds) {
  for (let index = collectionBursts.length - 1; index >= 0; index -= 1) {
    collectionBursts[index].age += deltaSeconds;
    if (collectionBursts[index].age >= 0.55) {
      collectionBursts.splice(index, 1);
    }
  }
}

function drawCollectionBursts() {
  if (collectionBursts.length === 0) {
    return;
  }

  context.save();
  context.globalCompositeOperation = "lighter";
  context.lineWidth = 1.5;
  for (const burst of collectionBursts) {
    const progress = reduceMotion ? 0.3 : burst.age / 0.55;
    const alpha = reduceMotion ? 0.55 : 1 - progress;
    const ringRadius = 7 + progress * 31;
    context.globalAlpha = alpha;
    context.strokeStyle = "#9cfff0";
    context.shadowColor = "#62f2dc";
    context.shadowBlur = 10 * alpha;
    context.beginPath();
    context.arc(burst.x, burst.y, ringRadius, 0, Math.PI * 2);
    context.stroke();
    context.shadowBlur = 0;

    for (let particle = 0; particle < 8; particle += 1) {
      const angle = particle * Math.PI / 4 + (reduceMotion ? 0 : progress * 1.4);
      const distance = 6 + progress * 30 + (particle % 2) * 3;
      const x = burst.x + Math.cos(angle) * distance;
      const y = burst.y + Math.sin(angle) * distance;
      context.fillStyle = particle % 2 === 0 ? "#eaffff" : "#7cf5df";
      context.beginPath();
      context.arc(x, y, (1.8 - progress) * (particle % 2 === 0 ? 1 : 0.8), 0, Math.PI * 2);
      context.fill();
    }
  }
  context.restore();
}

function drawEnergyCells(time) {
  for (const cell of energyCells) {
    if (cell.collected) {
      continue;
    }

    const pulse = reduceMotion ? 1 : 0.82 + Math.sin(time * 0.006 + cell.x) * 0.12;
    context.save();
    context.translate(cell.x, cell.y);
    context.rotate(reduceMotion ? Math.PI / 4 : time * 0.0012 + Math.PI / 4);
    context.globalAlpha = pulse;
    context.shadowColor = "#75f6e2";
    context.shadowBlur = 16;
    context.fillStyle = "rgba(54, 222, 201, 0.26)";
    context.strokeStyle = "#83ffe8";
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(-9, -9, 18, 18, 3);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;
    context.fillStyle = "#d9fff3";
    context.fillRect(-2, -2, 4, 4);
    context.restore();

    context.fillStyle = "#9ef6e6";
    context.font = "7px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(`ENERGY CELL // +${cell.points}`, cell.x, cell.y + 25);
  }
}

function updateThreats(deltaSeconds) {
  const reactorStable = isReactorShutdown();
  player.invincibilityTimer = Math.max(0, player.invincibilityTimer - deltaSeconds);
  player.damageAnimationTimer = Math.max(0, player.damageAnimationTimer - deltaSeconds);
  player.damageMessageTimer = Math.max(0, player.damageMessageTimer - deltaSeconds);
  player.scoreMessageTimer = Math.max(0, player.scoreMessageTimer - deltaSeconds);
  updateSecuritySentries(deltaSeconds);

  if (activeScreen === "play" && player.invincibilityTimer <= 0) {
    const touchingSentry = securitySentries.find((sentry) =>
      Math.hypot(player.x - sentry.x, player.y - sentry.y) < PLAYER_RADIUS + sentry.radius
    );
    const touchingAnode = reactorStable ? null : anodeHazards.find((anode) =>
      circleIntersectsRect(player.x, player.y, PLAYER_RADIUS, anode)
    );
    const touchingLaser = laserZones.find((zone) =>
      isLaserActive(zone, worldTime) &&
      circleIntersectsRect(player.x, player.y, PLAYER_RADIUS, getLaserRectangle(zone, worldTime))
    );

    if (touchingSentry) {
      damagePlayer(30, "SECURITY SENTRY");
    } else if (touchingAnode) {
      damagePlayer(touchingAnode.damage, "ANODE OVERHEAT");
    } else if (touchingLaser) {
      damagePlayer(touchingLaser.damage, "LASER DISCHARGE");
    }
  }

  let alert = "";
  if (player.damageMessageTimer > 0) {
    alert = player.damageMessage;
  } else if (player.scoreMessageTimer > 0) {
    alert = player.scoreMessage;
  } else if (securitySentries.some((sentry) => sentry.detecting)) {
    alert = "SECURITY SCAN // BREAK LINE OF SIGHT";
  } else if (!reactorStable && anodeHazards.some((anode) =>
    Math.hypot(player.x - (anode.x + anode.width / 2), player.y - (anode.y + anode.height / 2)) < 100
  )) {
    alert = "THERMAL WARNING // OVERHEATING ANODE";
  } else if (laserZones.some((zone) =>
    isLaserActive(zone, worldTime) &&
    circleIntersectsRect(
      player.x,
      player.y,
      PLAYER_RADIUS + 42,
      getLaserRectangle(zone, worldTime)
    )
  )) {
    alert = "LASER WARNING // ACTIVE LANE";
  }
  if (hazardAlert.textContent !== alert) {
    hazardAlert.textContent = alert;
  }
}

function drawFloorAndCorridors() {
  const securityZone = currentLevelId === 3;
  const reactorZone = currentLevelId === 4;
  const finalEscapeZone = currentLevelId === 5;
  const floor = context.createLinearGradient(0, ROOM_WALL, 0, HEIGHT - ROOM_WALL);
  floor.addColorStop(
    0,
    finalEscapeZone ? "#171629" : reactorZone ? "#1a1212" : securityZone ? "#0a171c" : "#101d30"
  );
  floor.addColorStop(
    0.52,
    finalEscapeZone ? "#0b101e" : reactorZone ? "#110d0e" : securityZone ? "#081117" : "#0b1728"
  );
  floor.addColorStop(
    1,
    finalEscapeZone ? "#1b1322" : reactorZone ? "#1b1110" : securityZone ? "#0d151b" : "#11162a"
  );
  context.fillStyle = floor;
  context.fillRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);

  context.save();
  context.beginPath();
  context.rect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);
  context.clip();

  const verticalCorridor = context.createLinearGradient(384, 0, 896, 0);
  verticalCorridor.addColorStop(0, "rgba(38, 101, 135, 0.015)");
  verticalCorridor.addColorStop(0.18, "rgba(48, 132, 164, 0.08)");
  verticalCorridor.addColorStop(0.5, "rgba(40, 102, 143, 0.11)");
  verticalCorridor.addColorStop(0.82, "rgba(48, 132, 164, 0.08)");
  verticalCorridor.addColorStop(1, "rgba(38, 101, 135, 0.015)");
  context.fillStyle = verticalCorridor;
  context.fillRect(384, ROOM_WALL, 512, HEIGHT - ROOM_WALL * 2);
  context.fillStyle = finalEscapeZone
    ? "rgba(135, 80, 155, 0.065)"
    : reactorZone
      ? "rgba(194, 87, 47, 0.055)"
    : securityZone
      ? "rgba(58, 119, 90, 0.045)"
      : "rgba(74, 124, 166, 0.055)";
  context.fillRect(ROOM_WALL, 290, WIDTH - ROOM_WALL * 2, 150);

  // Floor tiles and lane markings give the player clear spatial reference.
  context.strokeStyle = finalEscapeZone
    ? "rgba(158, 133, 209, 0.065)"
    : reactorZone
      ? "rgba(219, 133, 84, 0.055)"
    : securityZone
      ? "rgba(97, 158, 133, 0.055)"
      : "rgba(115, 163, 193, 0.075)";
  context.lineWidth = 1;
  for (let x = 80; x < WIDTH; x += 80) {
    context.beginPath();
    context.moveTo(x, ROOM_WALL);
    context.lineTo(x, HEIGHT - ROOM_WALL);
    context.stroke();
  }
  for (let y = 80; y < HEIGHT; y += 64) {
    context.beginPath();
    context.moveTo(ROOM_WALL, y);
    context.lineTo(WIDTH - ROOM_WALL, y);
    context.stroke();
  }

  context.setLineDash([9, 12]);
  context.strokeStyle = finalEscapeZone
    ? "rgba(212, 128, 232, 0.15)"
    : reactorZone
      ? "rgba(255, 171, 105, 0.13)"
    : securityZone
      ? "rgba(109, 217, 171, 0.11)"
      : "rgba(107, 195, 217, 0.16)";
  context.beginPath();
  context.moveTo(414, ROOM_WALL + 8);
  context.lineTo(414, HEIGHT - ROOM_WALL - 8);
  context.moveTo(866, ROOM_WALL + 8);
  context.lineTo(866, HEIGHT - ROOM_WALL - 8);
  context.moveTo(ROOM_WALL + 8, 282);
  context.lineTo(WIDTH - ROOM_WALL - 8, 282);
  context.moveTo(ROOM_WALL + 8, 438);
  context.lineTo(WIDTH - ROOM_WALL - 8, 438);
  context.stroke();
  context.setLineDash([]);

  context.fillStyle = finalEscapeZone
    ? "rgba(202, 174, 241, 0.55)"
    : reactorZone
      ? "rgba(255, 177, 115, 0.4)"
    : securityZone
      ? "rgba(111, 190, 151, 0.36)"
      : "rgba(150, 203, 222, 0.3)";
  context.font = "9px Consolas, monospace";
  context.textAlign = "left";
  context.fillText(
    finalEscapeZone
      ? "FINAL ESCAPE ROUTE // F-05"
      : reactorZone
        ? "REACTOR SERVICE DECK // R-04"
      : securityZone
        ? "SECURITY TRANSIT // S-03"
        : "MAIN ACCESS CORRIDOR // A-01",
    432,
    64
  );
  context.fillText(
    finalEscapeZone ? "SECURITY HUB" : reactorZone ? "COOLANT WING" : securityZone ? "PATROL WING" : "WEST LAB",
    72,
    320
  );
  context.fillText(
    finalEscapeZone ? "AIRLOCK WING" : reactorZone ? "CONTAINMENT WING" : securityZone ? "SENTRY WING" : "EAST LAB",
    1090,
    320
  );
  context.restore();
}

function drawSecurityFloorGuides() {
  context.save();
  context.fillStyle = "rgba(2, 8, 11, 0.24)";
  context.fillRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);

  for (const [y, height] of [[82, 58], [580, 76]]) {
    const corridor = context.createLinearGradient(0, y, 0, y + height);
    corridor.addColorStop(0, "rgba(73, 230, 163, 0.015)");
    corridor.addColorStop(0.5, "rgba(73, 230, 163, 0.095)");
    corridor.addColorStop(1, "rgba(73, 230, 163, 0.015)");
    context.fillStyle = corridor;
    context.fillRect(ROOM_WALL, y, WIDTH - ROOM_WALL * 2, height);
    context.strokeStyle = "rgba(94, 243, 174, 0.22)";
    context.setLineDash([12, 14]);
    context.strokeRect(ROOM_WALL + 12, y + 8, WIDTH - ROOM_WALL * 2 - 24, height - 16);
  }
  context.setLineDash([]);
  context.fillStyle = "rgba(112, 244, 179, 0.58)";
  context.font = "9px Consolas, monospace";
  context.textAlign = "left";
  context.fillText("SAFE ROUTE // SHADOW CORRIDOR", 62, 626);
  context.textAlign = "right";
  context.fillText("SAFE ROUTE // SERVICE WALK", WIDTH - 62, 116);
  context.restore();
}

function drawReactorFloorGuides() {
  context.save();
  context.fillStyle = "rgba(6, 6, 8, 0.18)";
  context.fillRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);
  context.strokeStyle = "rgba(255, 133, 73, 0.18)";
  context.lineWidth = 2;
  for (const radius of [108, 146, 190]) {
    context.beginPath();
    context.arc(640, 314, radius, 0, Math.PI * 2);
    context.stroke();
  }
  context.strokeStyle = "rgba(255, 189, 121, 0.24)";
  context.setLineDash([14, 12]);
  context.strokeRect(54, 574, WIDTH - 108, 78);
  context.setLineDash([]);
  context.fillStyle = "rgba(255, 188, 130, 0.62)";
  context.font = "9px Consolas, monospace";
  context.textAlign = "left";
  context.fillText("HOT ZONE // KEEP CLEAR OF GLASS ANODES", 66, 600);
  context.fillStyle = "rgba(173, 220, 226, 0.46)";
  context.textAlign = "right";
  context.fillText("SERVICE CATWALK // SWITCH ROUTE", WIDTH - 66, 638);
  context.restore();
}

function drawFinalEscapeFloorGuides() {
  context.save();
  context.fillStyle = "rgba(5, 6, 15, 0.22)";
  context.fillRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);
  context.strokeStyle = "rgba(197, 126, 238, 0.14)";
  context.lineWidth = 2;
  for (const radius of [92, 130, 174]) {
    context.beginPath();
    context.arc(640, 314, radius, 0, Math.PI * 2);
    context.stroke();
  }
  context.setLineDash([12, 12]);
  context.strokeStyle = "rgba(111, 226, 238, 0.24)";
  for (const x of [400, 850, 1060]) {
    context.beginPath();
    context.moveTo(x, ROOM_WALL + 12);
    context.lineTo(x, HEIGHT - ROOM_WALL - 12);
    context.stroke();
  }
  context.setLineDash([]);
  context.fillStyle = "rgba(163, 222, 239, 0.62)";
  context.font = "9px Consolas, monospace";
  context.textAlign = "left";
  context.fillText("FINAL RELAY ARRAY // F-05", 438, 64);
  context.fillStyle = "rgba(255, 178, 127, 0.62)";
  context.fillText("SECURITY HUB", 66, 320);
  context.textAlign = "right";
  context.fillText("ESCAPE AIRLOCK", WIDTH - 66, 320);
  context.restore();
}

function drawRoomWalls() {
  const reactorZone = currentLevelId === 4;
  const finalEscapeZone = currentLevelId === 5;
  const wall = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  wall.addColorStop(0, finalEscapeZone ? "#302840" : reactorZone ? "#3d2c2b" : "#26394e");
  wall.addColorStop(0.5, finalEscapeZone ? "#151c30" : reactorZone ? "#211a20" : "#15243a");
  wall.addColorStop(1, finalEscapeZone ? "#3a253c" : reactorZone ? "#493027" : "#302747");
  context.fillStyle = wall;
  context.fillRect(0, 0, WIDTH, ROOM_WALL);
  context.fillRect(0, HEIGHT - ROOM_WALL, WIDTH, ROOM_WALL);
  context.fillRect(0, 0, ROOM_WALL, HEIGHT);
  context.fillRect(WIDTH - ROOM_WALL, 0, ROOM_WALL, HEIGHT);

  context.strokeStyle = "rgba(128, 218, 232, 0.45)";
  context.lineWidth = 2;
  context.strokeRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);
  context.strokeStyle = "rgba(133, 152, 200, 0.24)";
  context.lineWidth = 1;
  context.strokeRect(8, 8, WIDTH - 16, HEIGHT - 16);

  // Reinforced wall panels and observation windows.
  for (let index = 0; index < 6; index += 1) {
    const panelX = 90 + index * 220;
    context.fillStyle = index % 2 === 0 ? "rgba(68, 153, 185, 0.17)" : "rgba(140, 103, 207, 0.17)";
    context.fillRect(panelX, 5, 144, 24);
    context.fillStyle = "rgba(7, 15, 28, 0.74)";
    context.fillRect(panelX + 4, 8, 136, 18);
    context.fillStyle = index % 2 === 0 ? "rgba(94, 226, 238, 0.7)" : "rgba(185, 140, 255, 0.7)";
    context.fillRect(panelX + 8, 12, 3, 10);
    context.fillStyle = "rgba(150, 191, 212, 0.14)";
    context.fillRect(panelX + 18, 12, 82, 2);
  }

  for (let y = 92; y < HEIGHT - 92; y += 112) {
    context.fillStyle = "rgba(6, 14, 27, 0.62)";
    context.fillRect(5, y, 23, 64);
    context.fillRect(WIDTH - 28, y, 23, 64);
    context.fillStyle = "rgba(98, 212, 229, 0.18)";
    context.fillRect(10, y + 8, 3, 48);
    context.fillStyle = "rgba(177, 130, 255, 0.18)";
    context.fillRect(WIDTH - 13, y + 8, 3, 48);
  }

  // Top access hatch with segmented warning lights.
  context.fillStyle = "#0a1424";
  context.fillRect(548, 3, 184, 29);
  context.strokeStyle = "rgba(108, 216, 229, 0.52)";
  context.strokeRect(552, 6, 176, 23);
  for (let index = 0; index < 8; index += 1) {
    context.fillStyle = index % 2 === 0 ? "rgba(108, 226, 228, 0.7)" : "rgba(174, 122, 255, 0.7)";
    context.fillRect(568 + index * 20, 11, 8, 3);
  }
}

function drawEnergyConduits(time) {
  const reactorZone = currentLevelId === 4;
  const finalEscapeZone = currentLevelId === 5;
  const conduits = [
    {
      x: 21,
      start: 72,
      end: HEIGHT - 72,
      color: finalEscapeZone ? "#ff6d8d" : reactorZone ? "#ff9b61" : "#5fe5ee"
    },
    {
      x: WIDTH - 21,
      start: 72,
      end: HEIGHT - 72,
      color: finalEscapeZone ? "#b493ff" : reactorZone ? "#ffc16b" : "#b28aff"
    }
  ];

  for (const conduit of conduits) {
    const { x, start, end, color } = conduit;
    context.lineCap = "round";
    context.strokeStyle = "rgba(5, 12, 23, 0.9)";
    context.lineWidth = 12;
    context.beginPath();
    context.moveTo(x, start);
    context.lineTo(x, end);
    context.stroke();

    context.strokeStyle = color;
    context.globalAlpha = 0.38;
    context.lineWidth = 3;
    context.shadowColor = color;
    context.shadowBlur = 10;
    context.beginPath();
    context.moveTo(x, start);
    context.lineTo(x, end);
    context.stroke();
    context.shadowBlur = 0;
    context.globalAlpha = 1;

    for (let y = start + 24; y < end; y += 88) {
      context.fillStyle = "rgba(4, 11, 22, 0.9)";
      context.fillRect(x - 9, y - 5, 18, 10);
      context.fillStyle = color;
      context.globalAlpha = 0.7;
      context.fillRect(x - 2, y - 2, 4, 4);
      context.globalAlpha = 1;
    }

    const pulse = reduceMotion ? 0.5 : (time * 0.00015) % 1;
    const pulseY = start + pulse * (end - start);
    context.fillStyle = "#ddffff";
    context.shadowColor = color;
    context.shadowBlur = 16;
    context.beginPath();
    context.arc(x, pulseY, 4, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
  }
}

function drawAmbientEffects(time) {
  if (!reduceMotion) {
    const scanY = ROOM_WALL + ((time * 0.026) % (HEIGHT - ROOM_WALL * 2));
    const scan = context.createLinearGradient(0, scanY - 14, 0, scanY + 14);
    scan.addColorStop(0, "rgba(84, 196, 226, 0)");
    scan.addColorStop(0.5, "rgba(84, 196, 226, 0.045)");
    scan.addColorStop(1, "rgba(84, 196, 226, 0)");
    context.fillStyle = scan;
    context.fillRect(ROOM_WALL, scanY - 14, WIDTH - ROOM_WALL * 2, 28);

    const scanX = ROOM_WALL + ((time * 0.012) % (WIDTH - ROOM_WALL * 2));
    const crossScan = context.createLinearGradient(scanX - 18, 0, scanX + 18, 0);
    crossScan.addColorStop(0, "rgba(111, 226, 238, 0)");
    crossScan.addColorStop(0.5, "rgba(111, 226, 238, 0.025)");
    crossScan.addColorStop(1, "rgba(111, 226, 238, 0)");
    context.fillStyle = crossScan;
    context.fillRect(scanX - 18, ROOM_WALL, 36, HEIGHT - ROOM_WALL * 2);
  }

  if (!particlesEnabled) {
    return;
  }

  for (const particle of particles) {
    const drift = reduceMotion ? 0 : time * particle.speed;
    const y = ROOM_WALL + ((particle.y + drift) % (HEIGHT - ROOM_WALL * 2));
    const shimmer = reduceMotion ? 0.65 : 0.4 + (Math.sin(time * 0.002 + particle.phase) + 1) * 0.2;
    context.fillStyle = particle.purple
      ? `rgba(183, 142, 255, ${shimmer})`
      : `rgba(119, 229, 239, ${shimmer})`;
    context.beginPath();
    context.arc(particle.x, y, particle.radius, 0, Math.PI * 2);
    context.fill();
  }
}

function drawEquipment(time) {
  for (const obstacle of obstacles) {
    const { x, y, width, height } = obstacle;
    const accent = obstacle.kind === "reactor-core"
      ? "#ffb36b"
      : obstacle.kind === "core"
        ? "#8af7ed"
        : obstacle.kind === "tube"
          ? "#ae89ff"
          : obstacle.kind === "cover"
            ? "#70edb0"
            : "#71cbe9";

    context.fillStyle = "rgba(0, 0, 0, 0.34)";
    context.beginPath();
    context.roundRect(x - 6, y + 7, width + 12, height + 8, 8);
    context.fill();

    context.fillStyle = "rgba(8, 18, 33, 0.98)";
    context.strokeStyle = "rgba(100, 197, 218, 0.54)";
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, width, height, 7);
    context.fill();
    context.stroke();

    context.fillStyle = "rgba(58, 103, 132, 0.24)";
    context.fillRect(x + 8, y + 8, width - 16, 4);
    context.fillStyle = accent;
    context.shadowColor = accent;
    context.shadowBlur = 9;
    context.fillRect(x + 10, y + 8, Math.min(42, width - 20), 2);
    context.shadowBlur = 0;

    if (obstacle.kind === "reactor-core") {
      const centerX = x + width / 2;
      const centerY = y + height / 2;
      const glow = context.createRadialGradient(centerX, centerY, 8, centerX, centerY, 94);
      glow.addColorStop(0, "rgba(255, 227, 151, 0.88)");
      glow.addColorStop(0.28, "rgba(255, 125, 62, 0.5)");
      glow.addColorStop(1, "rgba(181, 54, 35, 0)");
      context.fillStyle = glow;
      context.beginPath();
      context.arc(centerX, centerY, 94, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = "rgba(255, 181, 103, 0.88)";
      context.lineWidth = 3;
      context.beginPath();
      context.arc(centerX, centerY, 56, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "rgba(255, 218, 147, 0.72)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(centerX, centerY, 72, time * 0.00028, time * 0.00028 + Math.PI * 1.55);
      context.stroke();
      context.fillStyle = "#fff0c1";
      context.shadowColor = "#ff7a47";
      context.shadowBlur = reduceMotion ? 4 : 15;
      context.beginPath();
      context.arc(centerX, centerY, 23 + (reduceMotion ? 0 : Math.sin(time * 0.006) * 2), 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = "#ffe4bb";
      context.font = "8px Consolas, monospace";
      context.textAlign = "center";
      context.fillText(isReactorShutdown() ? "CORE // STABLE" : "CORE // CRITICAL", centerX, y + height - 14);
    } else if (obstacle.kind === "core") {
      const centerX = x + width / 2;
      const centerY = y + height / 2 - 2;
      const filamentPulse = reduceMotion ? 0.5 : 0.5 + Math.sin(time * 0.006) * 0.5;
      const glow = context.createRadialGradient(centerX, centerY, 2, centerX, centerY, 43);
      glow.addColorStop(0, `rgba(180, 255, 244, ${0.72 + filamentPulse * 0.22})`);
      glow.addColorStop(0.25, `rgba(66, 194, 220, ${0.35 + filamentPulse * 0.2})`);
      glow.addColorStop(1, "rgba(83, 99, 187, 0)");
      context.fillStyle = glow;
      context.beginPath();
      context.arc(centerX, centerY, 43, 0, Math.PI * 2);
      context.fill();
      context.save();
      context.globalCompositeOperation = "lighter";
      context.strokeStyle = `rgba(198, 255, 248, ${0.55 + filamentPulse * 0.35})`;
      context.lineWidth = 2;
      context.shadowColor = "#8cfff3";
      context.shadowBlur = reduceMotion ? 5 : 10 + filamentPulse * 8;
      context.beginPath();
      context.ellipse(
        centerX,
        centerY,
        7 + filamentPulse * 2,
        22,
        reduceMotion ? 0 : time * 0.00055,
        0,
        Math.PI * 2
      );
      context.stroke();
      context.beginPath();
      context.ellipse(
        centerX,
        centerY,
        7 + filamentPulse * 2,
        22,
        reduceMotion ? Math.PI / 2 : -time * 0.00055,
        0,
        Math.PI * 2
      );
      context.stroke();
      context.fillStyle = "#edfffa";
      context.beginPath();
      context.arc(centerX, centerY, 3 + filamentPulse * 2, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.strokeStyle = "rgba(119, 231, 234, 0.8)";
      context.lineWidth = 2;
      context.beginPath();
      context.arc(centerX, centerY, 29, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = "rgba(188, 144, 255, 0.72)";
      context.beginPath();
      context.arc(centerX, centerY, 36, time * 0.0003, time * 0.0003 + Math.PI * 1.5);
      context.stroke();
    } else if (obstacle.kind === "tube") {
      for (let index = 0; index < 3; index += 1) {
        const tubeY = y + 20 + index * 15;
        context.fillStyle = "rgba(3, 10, 20, 0.9)";
        context.fillRect(x + 12, tubeY - 4, width - 24, 8);
        context.strokeStyle = index === 1 ? "#91f5ec" : "#a684f5";
        context.lineWidth = 2;
        context.shadowColor = context.strokeStyle;
        context.shadowBlur = reduceMotion ? 4 : 9;
        context.beginPath();
        context.moveTo(x + 18, tubeY);
        context.lineTo(x + width - 18, tubeY);
        context.stroke();
        context.shadowBlur = 0;
      }
    } else if (obstacle.kind === "cover") {
      context.fillStyle = "rgba(16, 43, 40, 0.96)";
      context.fillRect(x + 8, y + 13, width - 16, height - 19);
      context.strokeStyle = "rgba(105, 242, 174, 0.72)";
      context.lineWidth = 1.5;
      context.strokeRect(x + 8, y + 13, width - 16, height - 19);
      context.fillStyle = "rgba(112, 237, 176, 0.62)";
      context.fillRect(x + 13, y + 19, width - 26, 3);
      context.fillStyle = "rgba(13, 31, 32, 0.9)";
      for (let stripe = x + 17; stripe < x + width - 14; stripe += 17) {
        context.fillRect(stripe, y + 27, 5, height - 39);
      }
    } else if (obstacle.kind === "platform") {
      context.fillStyle = "rgba(17, 37, 57, 0.96)";
      context.fillRect(x + 10, y + 17, width - 20, height - 27);
      context.strokeStyle = "rgba(120, 236, 232, 0.75)";
      context.shadowColor = accent;
      context.shadowBlur = reduceMotion ? 3 : 8;
      context.lineWidth = 1;
      context.strokeRect(x + 13, y + 19, width - 26, height - 31);
      context.shadowBlur = 0;
      context.fillStyle = "rgba(174, 133, 255, 0.58)";
      context.beginPath();
      context.arc(x + width / 2, y + 28, 5, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = "rgba(7, 14, 27, 0.84)";
      context.fillRect(x + 12, y + 19, width - 24, height - 34);
      context.fillStyle = "rgba(80, 196, 220, 0.46)";
      context.fillRect(x + 18, y + 24, width * 0.34, 3);
      context.fillStyle = "rgba(156, 118, 236, 0.55)";
      context.fillRect(x + width * 0.62, y + 23, 4, Math.max(12, height - 44));
    }

    context.fillStyle = "rgba(139, 173, 194, 0.78)";
    context.font = "8px Consolas, monospace";
    context.textAlign = "left";
    context.fillText(obstacle.label, x + 10, y + height - 8);
    context.fillStyle = accent;
    context.beginPath();
    context.arc(x + width - 12, y + height - 12, 2, 0, Math.PI * 2);
    context.fill();
  }
}

function normalizeAngle(angle) {
  const fullTurn = Math.PI * 2;
  return ((angle % fullTurn) + fullTurn) % fullTurn;
}

function getRayRectangleDistance(originX, originY, directionX, directionY, rectangle) {
  let near = -Infinity;
  let far = Infinity;

  for (const [origin, direction, minimum, maximum] of [
    [originX, directionX, rectangle.x, rectangle.x + rectangle.width],
    [originY, directionY, rectangle.y, rectangle.y + rectangle.height]
  ]) {
    if (Math.abs(direction) < 0.000001) {
      if (origin < minimum || origin > maximum) {
        return Infinity;
      }
      continue;
    }

    const first = (minimum - origin) / direction;
    const second = (maximum - origin) / direction;
    near = Math.max(near, Math.min(first, second));
    far = Math.min(far, Math.max(first, second));
  }

  if (far < Math.max(near, 0)) {
    return Infinity;
  }
  const distance = near >= 0 ? near : far;
  return distance > 0 ? distance : Infinity;
}

function getBeamEndpoint(angle) {
  const directionX = Math.cos(angle);
  const directionY = Math.sin(angle);
  let distance = 900;
  let hitType = "range";
  let hitObject = null;
  const wallInset = ROOM_WALL + 2;

  const recordHit = (hitDistance, type, object = null) => {
    if (hitDistance >= 0 && hitDistance < distance) {
      distance = hitDistance;
      hitType = type;
      hitObject = object;
    }
  };

  if (directionX > 0) {
    recordHit((WIDTH - wallInset - periscope.x) / directionX, "wall");
  } else if (directionX < 0) {
    recordHit((wallInset - periscope.x) / directionX, "wall");
  }
  if (directionY > 0) {
    recordHit((HEIGHT - wallInset - periscope.y) / directionY, "wall");
  } else if (directionY < 0) {
    recordHit((wallInset - periscope.y) / directionY, "wall");
  }

  for (const obstacle of getCollisionObjects(true)) {
    if (obstacle.kind === "core" || obstacle.kind === "reactor-core") {
      continue;
    }
    recordHit(
      getRayRectangleDistance(periscope.x, periscope.y, directionX, directionY, obstacle),
      obstacle.kind === "door" ? "door" : "equipment",
      obstacle
    );
  }
  for (const receiver of activeReceivers) {
    if (!receiver.enabled) {
      continue;
    }
    recordHit(
      getRayRectangleDistance(periscope.x, periscope.y, directionX, directionY, receiver),
      "receiver",
      receiver
    );
  }

  return {
    x: periscope.x + directionX * distance,
    y: periscope.y + directionY * distance,
    hitType,
    hitObject
  };
}

function drawBeamParticles(startX, startY, endX, endY, time) {
  const distanceX = endX - startX;
  const distanceY = endY - startY;
  const length = Math.hypot(distanceX, distanceY);
  if (length < 1) {
    return;
  }
  const directionX = distanceX / length;
  const directionY = distanceY / length;
  const perpendicularX = -directionY;
  const perpendicularY = directionX;

  context.save();
  for (let index = 0; index < 6; index += 1) {
    const progress = reduceMotion
      ? (index + 0.5) / 6
      : (time * (0.00018 + index * 0.000012) + index * 0.173) % 1;
    const flutter = reduceMotion ? 0 : Math.sin(time * 0.008 + index * 2.7) * 2.5;
    const x = startX + distanceX * progress + perpendicularX * flutter;
    const y = startY + distanceY * progress + perpendicularY * flutter;
    const radius = (index % 2 === 0 ? 2 : 1.2) *
      (reduceMotion ? 0.9 : 0.8 + (Math.sin(time * 0.01 + index) + 1) * 0.15);

    context.globalAlpha = reduceMotion ? 0.9 : 0.72 + (Math.sin(time * 0.009 + index) + 1) * 0.14;
    context.fillStyle = index % 3 === 0 ? "#f5ffff" : "rgba(134, 241, 255, 0.9)";
    context.shadowColor = "#6ae9ff";
    context.shadowBlur = 5;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();

    if (index % 2 === 0) {
      const sparkLength = 4 + (index % 3) * 2;
      const drift = reduceMotion ? 0 : Math.sin(time * 0.006 + index * 2.4) * 2.5;
      context.strokeStyle = "rgba(211, 253, 255, 0.85)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(
        x - directionX * sparkLength - perpendicularX * drift,
        y - directionY * sparkLength - perpendicularY * drift
      );
      context.lineTo(
        x + directionX * 2 + perpendicularX * drift,
        y + directionY * 2 + perpendicularY * drift
      );
      context.stroke();
    }
    context.globalAlpha = 1;
  }
  context.restore();
}

function drawEnergyBeam(startX, startY, endX, endY, time) {
  const gradient = context.createLinearGradient(startX, startY, endX, endY);
  gradient.addColorStop(0, "#f5ffff");
  gradient.addColorStop(0.18, "#c8fbff");
  gradient.addColorStop(0.62, "#71e8ff");
  gradient.addColorStop(1, "rgba(88, 160, 255, 0.72)");

  context.save();
  context.globalCompositeOperation = "lighter";
  context.lineCap = "round";
  context.strokeStyle = "rgba(43, 178, 255, 0.13)";
  context.lineWidth = 20;
  context.shadowColor = "#38cfff";
  context.shadowBlur = 30;
  context.beginPath();
  context.moveTo(startX, startY);
  context.lineTo(endX, endY);
  context.stroke();

  context.strokeStyle = "rgba(69, 220, 255, 0.34)";
  context.lineWidth = 8;
  context.shadowBlur = 17;
  context.beginPath();
  context.moveTo(startX, startY);
  context.lineTo(endX, endY);
  context.stroke();

  context.strokeStyle = gradient;
  context.lineWidth = 3;
  context.shadowColor = "#e8ffff";
  context.shadowBlur = 6;
  context.beginPath();
  context.moveTo(startX, startY);
  context.lineTo(endX, endY);
  context.stroke();
  context.restore();

  drawBeamParticles(startX, startY, endX, endY, time);
}

function drawBeamImpact(x, y, time, hitType) {
  const pulse = reduceMotion ? 0.5 : (time * 0.004) % 1;
  const radius = 4 + pulse * 8;
  const color = hitType === "wall" ? "#a4efff" : "#c3ffff";

  context.save();
  context.globalCompositeOperation = "lighter";
  const impactGlow = context.createRadialGradient(x, y, 1, x, y, 18);
  impactGlow.addColorStop(0, "rgba(242, 255, 255, 0.92)");
  impactGlow.addColorStop(0.24, "rgba(96, 226, 255, 0.65)");
  impactGlow.addColorStop(1, "rgba(45, 154, 255, 0)");
  context.fillStyle = impactGlow;
  context.beginPath();
  context.arc(x, y, 18, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = color;
  context.globalAlpha = 0.72 * (1 - pulse * 0.25);
  context.lineWidth = 1.4;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.stroke();

  for (let index = 0; index < 8; index += 1) {
    const angle = index * Math.PI / 4 + (reduceMotion ? 0 : time * 0.0015);
    const innerRadius = 5 + pulse * 3;
    const outerRadius = innerRadius + 4 + (index % 3);
    context.strokeStyle = index % 2 === 0 ? "#efffff" : "#72e6ff";
    context.lineWidth = 1.3;
    context.beginPath();
    context.moveTo(x + Math.cos(angle) * innerRadius, y + Math.sin(angle) * innerRadius);
    context.lineTo(x + Math.cos(angle) * outerRadius, y + Math.sin(angle) * outerRadius);
    context.stroke();
  }
  context.restore();
}

function drawMirrorImpact(time) {
  const pulse = reduceMotion ? 0.5 : (time * 0.006) % 1;
  context.save();
  context.globalCompositeOperation = "lighter";
  context.fillStyle = "#f4ffff";
  context.shadowColor = "#83f3ff";
  context.shadowBlur = 18;
  context.beginPath();
  context.arc(periscope.x, periscope.y, 3 + pulse * 2, 0, Math.PI * 2);
  context.fill();
  for (let index = 0; index < 4; index += 1) {
    const angle = index * Math.PI / 2 + (reduceMotion ? 0 : time * 0.003);
    context.strokeStyle = "rgba(199, 255, 255, 0.9)";
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(periscope.x + Math.cos(angle) * 8, periscope.y + Math.sin(angle) * 8);
    context.lineTo(periscope.x + Math.cos(angle) * (12 + pulse * 3), periscope.y + Math.sin(angle) * (12 + pulse * 3));
    context.stroke();
  }
  context.restore();
}

function drawPeriscope(time) {
  if (!periscope.enabled) {
    return;
  }
  const outputAngle = normalizeAngle(periscope.mirrorAngle * 2);
  let beamEnd = null;

  if (periscope.active) {
    beamEnd = getBeamEndpoint(outputAngle);
    drawEnergyBeam(periscope.x - 76, periscope.y, periscope.x, periscope.y, time);
    drawEnergyBeam(periscope.x, periscope.y, beamEnd.x, beamEnd.y, time);
  }

  context.save();
  context.translate(periscope.x, periscope.y);
  context.fillStyle = "rgba(5, 13, 26, 0.94)";
  context.strokeStyle = periscope.active ? "#77f4ed" : "rgba(100, 177, 205, 0.78)";
  context.lineWidth = 2;
  context.shadowColor = periscope.active ? "#56e9ff" : "#4e9dc7";
  context.shadowBlur = periscope.active ? 18 : 8;
  context.beginPath();
  context.arc(0, 0, 35, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;

  context.strokeStyle = "rgba(119, 205, 225, 0.64)";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(0, 0, 28, 0, Math.PI * 2);
  context.stroke();

  // The prism's mirrored face follows the input angle; the beam reflects by twice that angle.
  context.rotate(periscope.mirrorAngle);
  const prism = context.createLinearGradient(-18, -8, 18, 8);
  prism.addColorStop(0, "#4286b7");
  prism.addColorStop(0.5, "#b8ffff");
  prism.addColorStop(1, "#8f72db");
  context.fillStyle = prism;
  context.strokeStyle = "#d5ffff";
  context.lineWidth = 1.5;
  context.shadowColor = "#6feaff";
  context.shadowBlur = periscope.active ? 16 : 8;
  context.beginPath();
  context.moveTo(-19, 0);
  context.lineTo(-7, -8);
  context.lineTo(19, 0);
  context.lineTo(7, 8);
  context.closePath();
  context.fill();
  context.stroke();
  context.restore();

  // Fixed emitter housing feeds the rotating prism from the west conduit.
  context.fillStyle = "#0a192b";
  context.strokeStyle = "rgba(102, 213, 237, 0.8)";
  context.lineWidth = 1.5;
  context.beginPath();
  context.roundRect(periscope.x - 88, periscope.y - 13, 22, 26, 4);
  context.fill();
  context.stroke();
  context.fillStyle = periscope.active ? "#c8ffff" : "#4e9bb7";
  context.shadowColor = "#55dfff";
  context.shadowBlur = periscope.active ? 14 : 5;
  context.fillRect(periscope.x - 70, periscope.y - 4, 7, 8);
  context.shadowBlur = 0;

  if (periscope.active) {
    drawMirrorImpact(time);
    if (beamEnd.hitType !== "range") {
      drawBeamImpact(beamEnd.x, beamEnd.y, time, beamEnd.hitType);
    }
  }

  if (activeScreen === "play" && (periscope.nearby || periscope.active)) {
    const label = periscope.active ? "LINK ACTIVE // ARROWS ROTATE" : "E // ENGAGE PERISCOPE";
    context.font = "10px Consolas, monospace";
    const labelWidth = context.measureText(label).width + 22;
    const labelX = periscope.x - labelWidth / 2;
    const labelY = periscope.y - 57;
    context.fillStyle = "rgba(5, 14, 27, 0.94)";
    context.strokeStyle = periscope.active ? "rgba(109, 245, 236, 0.85)" : "rgba(100, 196, 224, 0.58)";
    context.beginPath();
    context.roundRect(labelX, labelY, labelWidth, 24, 5);
    context.fill();
    context.stroke();
    context.fillStyle = periscope.active ? "#91fff3" : "#c2e9f4";
    context.textAlign = "center";
    context.fillText(label, periscope.x, labelY + 16);
  }

  if (periscope.active && activeScreen === "play") {
    const mirrorDegrees = Math.round(normalizeAngle(periscope.mirrorAngle) * 180 / Math.PI);
    const beamDegrees = Math.round(outputAngle * 180 / Math.PI);
    const contact = beamEnd.hitObject ? beamEnd.hitObject.label : beamEnd.hitType.toUpperCase();
    const panelX = currentLevelId === 4 || currentLevelId === 5 ? WIDTH - 308 : 28;
    context.fillStyle = "rgba(5, 13, 28, 0.9)";
    context.strokeStyle = "rgba(111, 226, 238, 0.42)";
    context.beginPath();
    context.roundRect(panelX, 52, 280, 78, 6);
    context.fill();
    context.stroke();
    context.fillStyle = "#85f2ed";
    context.font = "10px Consolas, monospace";
    context.textAlign = "left";
    context.fillText("PERISCOPE // ACTIVE", panelX + 14, 74);
    context.fillStyle = "#d3eaf4";
    context.fillText(`MIRROR ${mirrorDegrees}°   BEAM ${beamDegrees}°`, panelX + 14, 96);
    context.fillStyle = "#a9eaff";
    context.fillText(`CONTACT // ${contact}`, panelX + 14, 116);
  }

  if (periscope.feedbackTimer > 0 && activeScreen === "play") {
    context.fillStyle = "rgba(205, 231, 242, 0.92)";
    context.font = "11px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(periscope.feedback, WIDTH / 2, HEIGHT - 44);
  }
}

function setPeriscopeHint(message) {
  if (periscopeHint && message !== periscope.lastHint) {
    periscopeHint.textContent = message;
    periscope.lastHint = message;
  }
}

function updatePeriscope(deltaSeconds) {
  if (!periscope.enabled) {
    periscope.nearby = false;
    periscope.active = false;
    return;
  }
  periscope.nearby = Math.hypot(player.x - periscope.x, player.y - periscope.y) <= periscope.interactionRange;
  const nearbySwitch = getNearbySwitch();
  if ((periscope.nearby || nearbySwitch) && periscope.feedback.startsWith("OUT OF RANGE")) {
    periscope.feedbackTimer = 0;
  }
  if (periscope.active) {
    const rotationDirection =
      Number(rotationKeys.has("ArrowRight")) - Number(rotationKeys.has("ArrowLeft"));
    const targetVelocity = rotationDirection * 1.8;
    const easing = 1 - Math.exp(-deltaSeconds * 12);
    periscope.rotationVelocity += (targetVelocity - periscope.rotationVelocity) * easing;
    if (rotationDirection === 0 && Math.abs(periscope.rotationVelocity) < 0.002) {
      periscope.rotationVelocity = 0;
    }
    periscope.mirrorAngle = normalizeAngle(
      periscope.mirrorAngle + periscope.rotationVelocity * deltaSeconds
    );
    if (rotationDirection !== 0) {
      rotationSoundTimer -= deltaSeconds;
      if (rotationSoundTimer <= 0) {
        playSound("rotation");
        rotationSoundTimer = 0.22;
      }
    } else {
      rotationSoundTimer = 0;
    }
  } else {
    rotationSoundTimer = 0;
  }

  if (periscope.feedbackTimer > 0) {
    periscope.feedbackTimer = Math.max(0, periscope.feedbackTimer - deltaSeconds);
  }

  if (periscope.feedbackTimer > 0) {
    setPeriscopeHint(periscope.feedback);
  } else if (periscope.active) {
    setPeriscopeHint("PERISCOPE ACTIVE — hold left/right arrows to rotate; press E to disengage.");
  } else if (nearbySwitch) {
    const door = getDoorForSwitch(nearbySwitch);
    if (isReceiverGateLocked(nearbySwitch)) {
      const receiverLabel = currentLevelId === 1 ? "R-01" : "R-02";
      setPeriscopeHint(`${nearbySwitch.label} locked — align the beam to Receiver ${receiverLabel} first.`);
    } else {
      setPeriscopeHint(
        door.targetOpen
          ? `In range — press E to close the ${nearbySwitch.label} bulkhead.`
          : `In range — press E to activate the ${nearbySwitch.label} switch.`
      );
    }
  } else if (periscope.nearby) {
    setPeriscopeHint("In range — press E to engage the periscope. Press E again to disengage.");
  } else {
    setPeriscopeHint("Approach an energy switch or the Filament Core and press E.");
  }
}

function resetReactorSwitchSequence() {
  const completedSwitches = reactorSwitchIndex;
  reactorSwitchIndex = 0;
  reactorSequenceTimer = 0;
  reactorShutdown = false;
  for (let index = 0; index < energySwitches.length; index += 1) {
    const energySwitch = energySwitches[index];
    energySwitch.active = index < completedSwitches;
    const door = getDoorForSwitch(energySwitch);
    if (door) {
      door.targetOpen = energySwitch.active;
    }
  }
}

function updateReactorReceivers(deltaSeconds) {
  const beamEnd = periscope.active
    ? getBeamEndpoint(normalizeAngle(periscope.mirrorAngle * 2))
    : null;
  const targetReceiver = activeReceivers[reactorReceiverIndex];
  for (const receiver of activeReceivers) {
    receiver.illuminated = Boolean(
      targetReceiver && beamEnd && beamEnd.hitObject === receiver && receiver === targetReceiver
    );
  }

  if (targetReceiver) {
    targetReceiver.charge = targetReceiver.illuminated
      ? Math.min(targetReceiver.chargeTime, targetReceiver.charge + deltaSeconds)
      : Math.max(0, targetReceiver.charge - deltaSeconds * 0.8);
    if (targetReceiver.charge >= targetReceiver.chargeTime) {
      targetReceiver.charged = true;
      awardPuzzleBonus(targetReceiver.id);
      reactorReceiverIndex += 1;
      const nextReceiver = activeReceivers[reactorReceiverIndex];
      periscope.feedback = nextReceiver
        ? `${targetReceiver.label} CHARGED // NEXT ${nextReceiver.label}`
        : "ALL RECEIVERS CHARGED // TIMED SWITCH SEQUENCE READY";
      periscope.feedbackTimer = 2.5;
      setPeriscopeHint(periscope.feedback);
    }
  }

  const chargedCount = activeReceivers.filter((receiver) => receiver.charged).length;
  receiverSequenceStatus.textContent = `RECEIVERS // ${chargedCount}/${activeReceivers.length} CHARGED`;
}

function updateFinalReceivers(deltaSeconds) {
  const beamEnd = periscope.active
    ? getBeamEndpoint(normalizeAngle(periscope.mirrorAngle * 2))
    : null;
  const targetReceiver = activeReceivers[finalReceiverIndex];
  for (const receiver of activeReceivers) {
    receiver.illuminated = Boolean(
      targetReceiver && beamEnd && beamEnd.hitObject === receiver && receiver === targetReceiver
    );
  }

  if (targetReceiver) {
    targetReceiver.charge = targetReceiver.illuminated
      ? Math.min(targetReceiver.chargeTime, targetReceiver.charge + deltaSeconds)
      : Math.max(0, targetReceiver.charge - deltaSeconds * 0.8);
    if (targetReceiver.charge >= targetReceiver.chargeTime) {
      targetReceiver.charged = true;
      awardPuzzleBonus(targetReceiver.id);
      finalReceiverIndex += 1;
      const nextReceiver = activeReceivers[finalReceiverIndex];
      periscope.feedback = nextReceiver
        ? `${targetReceiver.label} LOCKED // NEXT ${nextReceiver.label}`
        : "ALL THREE RELAYS SYNCHRONIZED // ESCAPE ROUTE READY";
      periscope.feedbackTimer = 2.5;
      setPeriscopeHint(periscope.feedback);
    }
  }

  const chargedCount = activeReceivers.filter((receiver) => receiver.charged).length;
  receiverSequenceStatus.textContent = `RELAY ARRAY // ${chargedCount}/${activeReceivers.length} SYNCHRONIZED`;
}

function resetFinalSwitchSequence() {
  const previouslyActivated = finalSwitchIndex;
  finalSwitchIndex = 1;
  finalSequenceTimer = 0;
  finalReactorShutdown = false;
  for (let index = 0; index < energySwitches.length; index += 1) {
    const energySwitch = energySwitches[index];
    energySwitch.active = index < previouslyActivated;
    const door = getDoorForSwitch(energySwitch);
    if (door) {
      door.targetOpen = energySwitch.active;
    }
  }
}

function updateTrainingLevel(deltaSeconds) {
  if (activeScreen !== "play" || trainingLevel.completed) {
    return;
  }

  let objective;
  if (currentLevelId === 5) {
    if (finalSwitchIndex === 0) {
      receiverSequenceStatus.textContent = "ARRAY LOCKED // SECURITY OVERRIDE";
      objective = "1/8 // SECURITY OVERRIDE.";
      const nearbySwitch = getNearbySwitch();
      setPeriscopeHint(
        nearbySwitch && nearbySwitch.id === "security-override"
          ? "In range — press E to release the security bulkhead."
          : "Reach SECURITY OVERRIDE. Stay behind marked cover when sentries scan."
      );
    } else {
      if (finalReceiverIndex < activeReceivers.length) {
        updateFinalReceivers(deltaSeconds);
      }

      if (
        finalReceiverIndex === activeReceivers.length &&
        finalSwitchIndex > 1 &&
        finalSwitchIndex < energySwitches.length
      ) {
        finalSequenceTimer = Math.max(0, finalSequenceTimer - deltaSeconds);
        if (finalSequenceTimer === 0) {
          resetFinalSwitchSequence();
          periscope.feedback = "SWITCH WINDOW EXPIRED // ROUTES HELD // RESTART AT ARRAY BRIDGE";
          periscope.feedbackTimer = 2.5;
        }
      }

      trainingExitDoor.targetOpen = finalReactorShutdown;
      if (finalReceiverIndex < activeReceivers.length) {
        const targetReceiver = activeReceivers[finalReceiverIndex];
        objective = `${finalReceiverIndex + 2}/8 // ALIGN THE BEAM TO ${targetReceiver.label}.`;
        setPeriscopeHint(
          periscope.active
            ? `Relay sequence — aim at ${targetReceiver.label} and hold until synchronized.`
            : "Security override accepted — reach the central relay and engage the periscope."
        );
      } else if (finalSwitchIndex < energySwitches.length) {
        const nextSwitch = energySwitches[finalSwitchIndex];
        const timerText = finalSwitchIndex > 1
          ? ` // ${Math.ceil(finalSequenceTimer)}S WINDOW`
          : "";
        objective = `${4 + finalSwitchIndex}/8 // ACTIVATE ${nextSwitch.label} IN ORDER${timerText}.`;
        const nearbySwitch = getNearbySwitch();
        if (nearbySwitch === nextSwitch) {
          setPeriscopeHint(`In range — press E to activate ${nextSwitch.label}.`);
        } else if (nearbySwitch) {
          setPeriscopeHint(`Sequence active — proceed to ${nextSwitch.label}.`);
        } else {
          setPeriscopeHint(
            finalSwitchIndex > 1
              ? `Reach ${nextSwitch.label} before the ${Math.ceil(finalSequenceTimer)} second window closes.`
              : `Relay grid synchronized — continue to ${nextSwitch.label}.`
          );
        }
      } else {
        objective = "8/8 // FINAL REACTOR SHUT DOWN. REACH THE ESCAPE AIRLOCK.";
        setPeriscopeHint("Reactor flux is stable — evade the remaining sentries and reach the final airlock.");
      }
    }
  } else if (currentLevelId === 4) {
    updateReactorReceivers(deltaSeconds);
    if (reactorReceiverIndex === activeReceivers.length) {
      if (reactorSwitchIndex > 0 && reactorSwitchIndex < energySwitches.length) {
        reactorSequenceTimer = Math.max(0, reactorSequenceTimer - deltaSeconds);
        if (reactorSequenceTimer === 0) {
          resetReactorSwitchSequence();
          periscope.feedback = "SWITCH WINDOW EXPIRED // SEQUENCE RESET TO COOLANT PURGE";
          periscope.feedbackTimer = 2.5;
        }
      }

      const nextSwitch = energySwitches[reactorSwitchIndex];
      trainingExitDoor.targetOpen = reactorShutdown;
      if (nextSwitch) {
        const step = activeReceivers.length + reactorSwitchIndex + 1;
        const timerText = reactorSwitchIndex > 0
          ? ` // ${Math.ceil(reactorSequenceTimer)}S WINDOW`
          : "";
        objective = `${step}/7 // ACTIVATE ${nextSwitch.label} IN ORDER${timerText}.`;
      } else {
        objective = "7/7 // REACTOR SHUT DOWN. REACH THE REACTOR AIRLOCK.";
      }

      const nearbySwitch = getNearbySwitch();
      const expectedSwitch = energySwitches[reactorSwitchIndex];
      if (nearbySwitch && nearbySwitch === expectedSwitch) {
        setPeriscopeHint(
          `In range — press E to activate ${expectedSwitch.label}.`
        );
      } else if (nearbySwitch && expectedSwitch) {
        setPeriscopeHint(`Sequence active — proceed to ${expectedSwitch.label}.`);
      } else if (reactorSwitchIndex < energySwitches.length) {
        setPeriscopeHint(
          reactorSwitchIndex > 0
            ? `Reach ${energySwitches[reactorSwitchIndex].label} before the ${Math.ceil(reactorSequenceTimer)} second window closes.`
            : `Switch sequence: ${energySwitches.map((item) => item.label).join(" → ")}.`
        );
      } else {
        setPeriscopeHint("Reactor shutdown confirmed — reach the exit at the east wall.");
      }
    } else {
      const targetReceiver = activeReceivers[reactorReceiverIndex];
      objective = `${reactorReceiverIndex + 1}/7 // ALIGN THE BEAM TO ${targetReceiver.label}.`;
      setPeriscopeHint(
        periscope.active
          ? `Rotate the linked mirror to receiver ${targetReceiver.label}. Hold the beam until charged.`
          : "Approach the reactor core and press E to link the rotating periscope."
      );
    }
  } else if (currentLevelId === 3) {
    const activeSwitchCount = energySwitches.filter((energySwitch) => energySwitch.active).length;
    trainingExitDoor.targetOpen = activeSwitchCount === energySwitches.length;
    if (activeSwitchCount === 0) {
      objective = "1/3 // Reach SECURITY A along the safe corridor.";
    } else if (activeSwitchCount < energySwitches.length) {
      objective = "2/3 // Cross the open bulkhead; activate SECURITY B.";
    } else {
      objective = "3/3 // Both gates are open. Reach the SECURITY EXIT.";
    }
  } else {
    const beamEnd = periscope.active
      ? getBeamEndpoint(normalizeAngle(periscope.mirrorAngle * 2))
      : null;
    trainingReceiver.illuminated = Boolean(beamEnd && beamEnd.hitObject === trainingReceiver);

    if (!trainingReceiver.charged) {
      trainingReceiver.charge = trainingReceiver.illuminated
        ? Math.min(trainingReceiver.chargeTime, trainingReceiver.charge + deltaSeconds)
        : Math.max(0, trainingReceiver.charge - deltaSeconds * 0.8);

      if (trainingReceiver.charge >= trainingReceiver.chargeTime) {
        trainingReceiver.charged = true;
        awardPuzzleBonus(trainingReceiver.id);
        periscope.feedback = currentLevelId === 1
          ? "RECEIVER R-01 CHARGED // EAST GATE READY"
          : "RECEIVER R-02 CHARGED // TRANSIT RELAY READY";
        periscope.feedbackTimer = 2;
        setPeriscopeHint(periscope.feedback);
      }
    }

    const requiredSwitchId = currentLevelId === 1 ? "east-switch" : "relay-switch";
    const requiredSwitch = energySwitches.find((energySwitch) => energySwitch.id === requiredSwitchId);
    if (!requiredSwitch) {
      throw new Error(`Level ${currentLevelId} is missing its required progression switch.`);
    }
    trainingExitDoor.targetOpen = trainingReceiver.charged && requiredSwitch.active;
    if (!trainingReceiver.charged) {
      objective = currentLevelId === 1
        ? "1/3 // Align the periscope beam to Receiver R-01."
        : "1/3 // Align the periscope beam to Receiver R-02.";
    } else if (!requiredSwitch.active) {
      objective = currentLevelId === 1
        ? "2/3 // Reach the EAST GATE switch and press E."
        : "2/3 // Activate the TRANSIT RELAY switch.";
    } else {
      objective = "3/3 // Reach the glowing EXIT marker at the east wall.";
    }
  }
  if (levelObjective.textContent !== objective) {
    levelObjective.textContent = objective;
  }

  if (currentLevelId === 3) {
    const nearbySwitch = getNearbySwitch();
    const scanned = securitySentries.some((sentry) => sentry.detecting);
    if (nearbySwitch) {
      setPeriscopeHint(
        scanned
          ? "SCANNED — break line of sight behind marked cover."
          : `In range — press E to activate ${nearbySwitch.label}.`
      );
    } else if (scanned) {
      setPeriscopeHint("SECURITY SCAN — use marked cover or the safe corridors.");
    } else if (trainingExitDoor.targetOpen) {
      setPeriscopeHint("Both security gates are open — reach the exit at the east wall.");
    } else {
      setPeriscopeHint("Stay out of the scan cones; marked cover blocks sentry sight.");
    }
  }

  const atExit = Math.hypot(player.x - trainingLevel.exitX, player.y - trainingLevel.exitY) <=
    trainingLevel.exitRange;
  if (trainingExitDoor.openAmount >= 0.97 && atExit) {
    completeCurrentLevel();
  }
}

function interactWithPeriscope() {
  if (periscope.active) {
    periscope.active = false;
    periscope.rotationVelocity = 0;
    rotationSoundTimer = 0;
    rotationKeys.clear();
    periscope.feedback = "PERISCOPE DISENGAGED";
  } else if (periscope.nearby) {
    periscope.active = true;
    playSound("beam");
    periscope.feedback = "PERISCOPE LINK ESTABLISHED";
  } else {
    periscope.feedback = "OUT OF RANGE // APPROACH A SWITCH OR THE CORE";
  }
  periscope.feedbackTimer = 2;
  setPeriscopeHint(periscope.feedback);
}

function interactWithSwitch(energySwitch) {
  if (currentLevelId === 5) {
    if (securitySentries.some((sentry) => sentry.detecting)) {
      periscope.feedback = "SECURITY SCAN // BREAK LINE OF SIGHT BEFORE USING A SWITCH";
      periscope.feedbackTimer = 2;
      setPeriscopeHint(periscope.feedback);
      return;
    }

    if (finalSwitchIndex === 1 && finalReceiverIndex < activeReceivers.length) {
      const requiredReceiver = activeReceivers[finalReceiverIndex];
      periscope.feedback = `ARRAY BRIDGE LOCKED // SYNCHRONIZE ${requiredReceiver.label} FIRST`;
      periscope.feedbackTimer = 2;
      setPeriscopeHint(periscope.feedback);
      return;
    }

    const requiredSwitch = energySwitches[finalSwitchIndex];
    if (energySwitch !== requiredSwitch) {
      periscope.feedback = requiredSwitch
        ? `ORDER ERROR // ACTIVATE ${requiredSwitch.label} NEXT`
        : "REACTOR SILENT // ESCAPE THROUGH THE FINAL AIRLOCK";
      periscope.feedbackTimer = 2.5;
      setPeriscopeHint(periscope.feedback);
      return;
    }

    energySwitch.active = true;
    playSound("switch");
    awardPuzzleBonus(energySwitch.id);
    const door = getDoorForSwitch(energySwitch);
    if (!door) {
      throw new Error(`Final escape switch ${energySwitch.id} is missing its linked door.`);
    }
    door.targetOpen = true;
    finalSwitchIndex += 1;
    if (finalSwitchIndex === 1) {
      periscope.feedback = "SECURITY OVERRIDE // CENTRAL RELAY ARRAY UNLOCKED";
    } else if (finalSwitchIndex === energySwitches.length) {
      finalReactorShutdown = true;
      finalSequenceTimer = 0;
      periscope.feedback = "FINAL REACTOR SHUTDOWN // FLUX STABLE // AIRLOCK OPENING";
    } else {
      finalSequenceTimer = FINAL_SWITCH_WINDOW;
      periscope.feedback = `${energySwitch.label} CONFIRMED // ${energySwitches[finalSwitchIndex].label} // ${FINAL_SWITCH_WINDOW}S WINDOW`;
    }
    periscope.feedbackTimer = 2.5;
    setPeriscopeHint(periscope.feedback);
    return;
  }

  if (currentLevelId === 4) {
    if (reactorReceiverIndex < activeReceivers.length) {
      const requiredReceiver = activeReceivers[reactorReceiverIndex];
      periscope.feedback = `SWITCHES LOCKED // CHARGE ${requiredReceiver.label} FIRST`;
    } else {
      const requiredSwitch = energySwitches[reactorSwitchIndex];
      if (energySwitch !== requiredSwitch) {
        periscope.feedback = requiredSwitch
          ? `ORDER ERROR // ACTIVATE ${requiredSwitch.label} NEXT`
          : "REACTOR SHUTDOWN COMPLETE // REACH THE AIRLOCK";
        periscope.feedbackTimer = 2.5;
        setPeriscopeHint(periscope.feedback);
        return;
      }

      energySwitch.active = true;
      playSound("switch");
      awardPuzzleBonus(energySwitch.id);
      const door = getDoorForSwitch(energySwitch);
      if (!door) {
        throw new Error(`Reactor switch ${energySwitch.id} is missing its linked door.`);
      }
      door.targetOpen = true;
      reactorSwitchIndex += 1;
      if (reactorSwitchIndex === energySwitches.length) {
        reactorShutdown = true;
        reactorSequenceTimer = 0;
        periscope.feedback = "REACTOR SHUTDOWN // FLUX LANES STABLE // AIRLOCK OPENING";
      } else {
        reactorSequenceTimer = REACTOR_SWITCH_WINDOW;
        periscope.feedback = `${energySwitch.label} CONFIRMED // ${energySwitches[reactorSwitchIndex].label} // ${REACTOR_SWITCH_WINDOW}S WINDOW`;
      }
      periscope.feedbackTimer = 2.5;
      setPeriscopeHint(periscope.feedback);
      return;
    }
    periscope.feedbackTimer = 2.5;
    setPeriscopeHint(periscope.feedback);
    return;
  }

  if (isReceiverGateLocked(energySwitch)) {
    const receiverLabel = currentLevelId === 1 ? "R-01" : "R-02";
    periscope.feedback = `${energySwitch.label} LOCKED // CHARGE RECEIVER ${receiverLabel} FIRST`;
    periscope.feedbackTimer = 2;
    setPeriscopeHint(periscope.feedback);
    return;
  }

  if (currentLevelId === 3 && securitySentries.some((sentry) => sentry.detecting)) {
    periscope.feedback = "SECURITY SCAN // HIDE IN COVER BEFORE USING THE SWITCH";
    periscope.feedbackTimer = 2;
    setPeriscopeHint(periscope.feedback);
    return;
  }

  const door = getDoorForSwitch(energySwitch);
  energySwitch.active = !energySwitch.active;
  playSound("switch");
  if (energySwitch.active) {
    awardPuzzleBonus(energySwitch.id);
  }
  door.targetOpen = energySwitch.active;
  if (energySwitch.id === "east-switch" && energySwitch.active) {
    periscope.feedback = "EAST GATE ONLINE // TRAINING EXIT OPENING";
  } else {
    periscope.feedback = `${energySwitch.label} ${energySwitch.active ? "ONLINE // DOOR OPENING" : "OFFLINE // DOOR CLOSING"}`;
  }
  periscope.feedbackTimer = 2;
  setPeriscopeHint(periscope.feedback);
}

function interactWithNearbyTarget() {
  if (periscope.active) {
    interactWithPeriscope();
    return;
  }

  const nearbySwitch = getNearbySwitch();
  if (nearbySwitch) {
    interactWithSwitch(nearbySwitch);
    return;
  }

  interactWithPeriscope();
}

function isPositionAvailable(x, y) {
  const insideRoom =
    x >= ROOM_WALL + PLAYER_RADIUS &&
    x <= WIDTH - ROOM_WALL - PLAYER_RADIUS &&
    y >= ROOM_WALL + PLAYER_RADIUS &&
    y <= HEIGHT - ROOM_WALL - PLAYER_RADIUS;

  if (!insideRoom) {
    return false;
  }

  return !getCollisionObjects().some((obstacle) =>
    circleIntersectsRect(x, y, PLAYER_RADIUS, obstacle)
  );
}

function updatePlayer(deltaSeconds) {
  if (activeScreen !== "play") {
    player.moving = false;
    movementSoundTimer = 0;
    return;
  }

  const keyDown = (...keys) => keys.some((key) => pressedKeys.has(key));
  const left = keyDown("a") || (!periscope.active && keyDown("ArrowLeft"));
  const right = keyDown("d") || (!periscope.active && keyDown("ArrowRight"));
  let directionX = Number(right) - Number(left);
  let directionY = Number(keyDown("ArrowDown", "s")) - Number(keyDown("ArrowUp", "w"));
  const magnitude = Math.hypot(directionX, directionY);

  if (magnitude === 0) {
    player.moving = false;
    movementSoundTimer = 0;
    if (!reduceMotion) {
      player.idlePhase += deltaSeconds;
    }
    return;
  }

  directionX /= magnitude;
  directionY /= magnitude;
  const targetAngle = Math.atan2(directionX, -directionY);
  const angleDifference = ((targetAngle - player.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  player.angle += angleDifference * Math.min(1, deltaSeconds * 14);

  const startX = player.x;
  const startY = player.y;
  const stepX = directionX * PLAYER_SPEED * deltaSeconds;
  const stepY = directionY * PLAYER_SPEED * deltaSeconds;

  // Resolve each axis separately so the explorer can slide along equipment edges.
  if (isPositionAvailable(player.x + stepX, player.y)) {
    player.x += stepX;
  }
  if (isPositionAvailable(player.x, player.y + stepY)) {
    player.y += stepY;
  }

  player.moving = player.x !== startX || player.y !== startY;
  if (player.moving) {
    movementSoundTimer -= deltaSeconds;
    if (movementSoundTimer <= 0) {
      playSound("footstep");
      movementSoundTimer = 0.34;
    }
  } else {
    movementSoundTimer = 0;
  }
  if (!reduceMotion) {
    if (player.moving) {
      player.walkPhase += deltaSeconds * 11;
    } else {
      player.idlePhase += deltaSeconds;
    }
  }
}

function drawLimb(startX, startY, endX, endY, width, color) {
  context.beginPath();
  context.moveTo(startX, startY);
  context.lineTo(endX, endY);
  context.lineWidth = width;
  context.lineCap = "round";
  context.strokeStyle = color;
  context.stroke();
}

function drawPlayer() {
  const bob = reduceMotion
    ? 0
    : player.moving
      ? Math.abs(Math.sin(player.walkPhase * 2)) * 1.8
      : Math.sin(player.idlePhase * 2.4) * 0.8;
  const stride = player.moving && !reduceMotion ? Math.sin(player.walkPhase) * 5 : 0;
  const armSwing = player.moving && !reduceMotion ? Math.sin(player.walkPhase) * 4.5 : 0;
  const leftFootLift = player.moving && !reduceMotion
    ? Math.max(0, Math.cos(player.walkPhase)) * 2.5
    : 0;
  const rightFootLift = player.moving && !reduceMotion
    ? Math.max(0, -Math.cos(player.walkPhase)) * 2.5
    : 0;

  context.save();
  context.translate(player.x, player.y - bob);
  context.rotate(player.angle + (player.moving && !reduceMotion ? Math.sin(player.walkPhase) * 0.025 : 0));
  const blinkAlpha = player.invincibilityTimer > 0
    ? reduceMotion
      ? 0.68
      : Math.floor(worldTime / 100) % 2 === 0 ? 0.28 : 1
    : 1;
  context.globalAlpha = blinkAlpha;

  if (player.damageAnimationTimer > 0) {
    const pulse = player.damageAnimationTimer / 0.48;
    context.strokeStyle = `rgba(255, 87, 108, ${pulse * 0.85})`;
    context.lineWidth = 2;
    context.shadowColor = "#ff526f";
    context.shadowBlur = 14;
    context.beginPath();
    context.ellipse(0, 0, 25 + (1 - pulse) * 9, 31 + (1 - pulse) * 9, 0, 0, Math.PI * 2);
    context.stroke();
    context.shadowBlur = 0;
  }

  // Ground shadow and halo anchor the explorer to the laboratory floor.
  context.fillStyle = "rgba(0, 0, 0, 0.48)";
  context.beginPath();
  context.ellipse(0, 20 + bob, 17, 7, 0, 0, Math.PI * 2);
  context.fill();

  context.shadowColor = "#6bf4ef";
  context.shadowBlur = 18;
  context.strokeStyle = "rgba(94, 237, 232, 0.82)";
  context.lineWidth = 1.4;
  context.beginPath();
  context.ellipse(0, 0, 19, 25, 0, 0, Math.PI * 2);
  context.stroke();
  context.shadowBlur = 0;

  // Back-mounted survey pack.
  context.fillStyle = "#25394e";
  context.strokeStyle = "#83c9df";
  context.lineWidth = 1.2;
  context.beginPath();
  context.roundRect(-8, -1, 16, 21, 5);
  context.fill();
  context.stroke();
  context.fillStyle = "#79e9e4";
  context.fillRect(-2, 3, 4, 8);

  // Swinging arms and legs communicate movement while preserving a readable silhouette.
  drawLimb(-8, 1, -11 + armSwing * 0.55, 11, 5, "#a9c5d6");
  drawLimb(8, 1, 11 - armSwing * 0.55, 11, 5, "#a9c5d6");
  drawLimb(-5, 12, -6 - stride * 0.8, 22 - leftFootLift, 6, "#819bb2");
  drawLimb(5, 12, 6 + stride * 0.8, 22 - rightFootLift, 6, "#819bb2");
  drawLimb(-6 - stride * 0.8, 22 - leftFootLift, -9 - stride, 23 - leftFootLift, 5, "#d4e4eb");
  drawLimb(6 + stride * 0.8, 22 - rightFootLift, 9 + stride, 23 - rightFootLift, 5, "#d4e4eb");

  // Suit torso and its luminous outline.
  context.fillStyle = "#344c64";
  context.strokeStyle = "rgba(151, 221, 236, 0.95)";
  context.lineWidth = 1.5;
  context.shadowColor = "#69e9ef";
  context.shadowBlur = 12;
  context.beginPath();
  context.roundRect(-8, -8, 16, 23, 6);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;
  context.fillStyle = "#70e8e2";
  context.fillRect(-2, -3, 4, 8);
  context.fillStyle = "#a784ff";
  context.fillRect(-5, 8, 3, 3);

  // Helmet visor faces the explorer's current heading.
  context.fillStyle = "#172b40";
  context.strokeStyle = "#b3f6f1";
  context.lineWidth = 1.5;
  context.shadowColor = "#72f2e5";
  context.shadowBlur = 13;
  context.beginPath();
  context.arc(0, -13, 10, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.shadowBlur = 0;
  context.fillStyle = "rgba(103, 226, 238, 0.78)";
  context.beginPath();
  context.ellipse(0, -15, 6.5, 3.2, 0, 0, Math.PI * 2);
  context.fill();

  context.restore();

  context.fillStyle = "rgba(175, 219, 230, 0.78)";
  context.font = "10px Consolas, monospace";
  context.textAlign = "left";
  context.fillText("EXPLORER // FIELD UNIT 01", 24, HEIGHT - 24);
}

function render(time) {
  context.clearRect(0, 0, WIDTH, HEIGHT);
  drawLaboratory(time);
  if (activeScreen === "play") {
    drawHazards(worldTime);
    drawSecuritySentries(time);
    for (const receiver of activeReceivers) {
      drawTrainingReceiver(receiver, time);
    }
    drawEnergyCells(worldTime);
    drawCollectionBursts();
  }
  drawPeriscope(time);

  if (activeScreen === "play") {
    drawPlayer();
  }
}

// requestAnimationFrame drives both the ambient scene and time-based player motion.
function gameLoop(timestamp) {
  const elapsed = previousFrameTime ? Math.min(timestamp - previousFrameTime, 50) : 0;
  previousFrameTime = timestamp;
  if (paused) {
    window.requestAnimationFrame(gameLoop);
    return;
  }
  const deltaSeconds = elapsed / 1000;
  if (activeScreen === "play") {
    worldTime += elapsed;
    if (!reduceMotion) {
      animationTime += elapsed;
    }
    updatePlayer(deltaSeconds);
    collectEnergyCells();
    updateCollectionBursts(deltaSeconds);
    updateDoors(deltaSeconds);
    updateThreats(deltaSeconds);
    updatePeriscope(deltaSeconds);
    updateTrainingLevel(deltaSeconds);
    render(animationTime);
    previousRenderTime = timestamp;
  } else {
    if (!reduceMotion) {
      animationTime += elapsed;
    }
    if (timestamp - previousRenderTime >= 1000 / 30) {
      render(animationTime);
      previousRenderTime = timestamp;
    }
  }
  window.requestAnimationFrame(gameLoop);
}

function startLevel(levelId, preserveScore = false) {
  if (
    (levelId === 2 && !levelProgress[1]) ||
    (levelId === 3 && !levelProgress[2]) ||
    (levelId === 4 && !levelProgress[3]) ||
    (levelId === 5 && !levelProgress[4])
  ) {
    updateLevelSelectAvailability();
    showScreen("levels");
    return;
  }

  currentLevelId = levelId;
  loadLevelLayout(levelId);
  if (!preserveScore) {
    playerScore = 0;
  }
  levelScoreBaseline = playerScore;
  puzzleBonusesEarned.clear();
  updateScoreDisplay();
  const definition = levelDefinitions[levelId];
  document.body.classList.toggle("security-level", levelId === 3);
  document.body.classList.toggle("reactor-level", levelId === 4);
  document.body.classList.toggle("final-escape-level", levelId === 5);
  document.body.classList.remove("mission-victory");
  playTitle.textContent = definition.title;
  currentLevelLabel.textContent = `LEVEL ${String(levelId).padStart(2, "0")}`;
  playControls.innerHTML = levelId === 3
    ? "<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>E</kbd> use switches · hide behind cover."
    : levelId === 5
      ? "<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>E</kbd> use · arrows aim · hide in cover."
      : levelId === 4
      ? "<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>E</kbd> interact · rotate the periscope with left/right."
      : "<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>E</kbd> interact · left/right rotate the linked mirror.";
  playSectorLabel.textContent = definition.sector;

  player.x = trainingLevel.spawnX;
  player.y = trainingLevel.spawnY;
  player.angle = 0;
  player.walkPhase = 0;
  player.idlePhase = 0;
  player.moving = false;
  movementSoundTimer = 0;
  rotationSoundTimer = 0;
  player.health = MAX_PLAYER_HEALTH;
  player.invincibilityTimer = 0;
  player.damageAnimationTimer = 0;
  player.damageMessageTimer = 0;
  player.damageMessage = "";
  player.scoreMessageTimer = 0;
  player.scoreMessage = "";

  for (const energySwitch of energySwitches) {
    energySwitch.active = false;
  }
  for (const door of doors) {
    door.openAmount = 0;
    door.targetOpen = false;
  }
  for (const sentry of securitySentries) {
    const spawn = sentry.patrolPoints[0];
    sentry.x = spawn.x;
    sentry.y = spawn.y;
    sentry.targetIndex = 1;
    sentry.heading = Math.atan2(
      sentry.patrolPoints[1].y - spawn.y,
      sentry.patrolPoints[1].x - spawn.x
    );
    sentry.detecting = false;
  }

  for (const receiver of activeReceivers) {
    receiver.charge = 0;
    receiver.illuminated = false;
    receiver.charged = false;
  }
  reactorReceiverIndex = 0;
  reactorSwitchIndex = 0;
  reactorSequenceTimer = 0;
  reactorShutdown = false;
  finalReceiverIndex = 0;
  finalSwitchIndex = 0;
  finalSequenceTimer = 0;
  finalReactorShutdown = false;
  trainingLevel.completed = false;
  periscope.mirrorAngle = Math.PI / 4;
  periscope.rotationVelocity = 0;
  periscope.interactionRange = 138;
  periscope.active = false;
  periscope.nearby = false;
  periscope.feedback = "";
  periscope.feedbackTimer = 0;
  periscope.lastHint = "";
  worldTime = 0;
  animationTime = 0;
  collectionBursts.length = 0;
  levelObjective.textContent = levelId === 3
    ? "1/3 // Reach SECURITY A along the safe corridor."
    : levelId === 5
      ? "1/8 // SECURITY OVERRIDE."
      : levelId === 4
      ? "1/7 // Charge receivers R-04A, R-04B, R-04C in order."
      : levelId === 2
        ? "1/3 // Align the periscope beam to Receiver R-02."
        : "1/3 // Align the periscope beam to Receiver R-01.";
  receiverSequenceStatus.textContent = levelId === 4
    ? "RECEIVERS // 0/3 CHARGED"
    : levelId === 5 ? "ARRAY LOCKED // SECURITY OVERRIDE" : "";
  setPeriscopeHint(levelId === 3
    ? "Stay out of the scan cones; marked cover blocks sentry sight."
    : levelId === 5
      ? "Reach SECURITY OVERRIDE first. Marked cover blocks sentry sight."
      : levelId === 4
      ? "Approach the reactor core, press E, then rotate the beam to R-04A."
      : "Approach the Filament Core and press E to interact.");
  hazardAlert.textContent = "";
  updateHealthDisplay();
  showScreen("play");
}

function startTrainingLevel() {
  startLevel(1);
}

function restartCurrentLevel() {
  playerScore = levelScoreBaseline;
  startLevel(currentLevelId, true);
}

document.getElementById("play-button").addEventListener("click", startTrainingLevel);
document.getElementById("level-select-button").addEventListener("click", () => {
  updateLevelSelectAvailability();
  showScreen("levels");
});
for (const button of document.querySelectorAll("[data-level-start]")) {
  button.addEventListener("click", () => startLevel(Number(button.dataset.levelStart)));
}
document.getElementById("instructions-button").addEventListener("click", () => showScreen("instructions"));
document.getElementById("credits-button").addEventListener("click", () => showScreen("credits"));
document.getElementById("settings-button").addEventListener("click", () => showScreen("settings"));
retryLevelButton.addEventListener("click", () => startLevel(currentLevelId));
restartLevelButton.addEventListener("click", restartCurrentLevel);
document.getElementById("pause-button").addEventListener("click", pauseGame);
document.getElementById("resume-game-button").addEventListener("click", resumeGame);
document.getElementById("pause-restart-button").addEventListener("click", restartCurrentLevel);
document.getElementById("pause-menu-button").addEventListener("click", () => showScreen("menu"));
continueLevelButton.addEventListener("click", () => startLevel(currentLevelId + 1, true));

for (const button of document.querySelectorAll("[data-back-to-menu]")) {
  button.addEventListener("click", () => showScreen("menu"));
}

document.getElementById("particles-setting").addEventListener("change", (event) => {
  particlesEnabled = event.currentTarget.checked;
});

soundToggle.addEventListener("click", () => {
  audioMuted = !audioMuted;
  localStorage.setItem("g1118.audio-muted", String(audioMuted));
  updateAudioControls();
  startAudio();
});

volumeSetting.addEventListener("input", (event) => {
  audioVolume = Number(event.currentTarget.value);
  localStorage.setItem("g1118.audio-volume", String(audioVolume));
  updateAudioControls();
  startAudio();
});

const motionSetting = document.getElementById("motion-setting");
motionSetting.checked = reduceMotion;
motionSetting.addEventListener("change", (event) => {
  reduceMotion = event.currentTarget.checked;
  document.body.classList.toggle("reduce-motion", reduceMotion);
});

updateLevelSelectAvailability();
updateScoreDisplay();

// E toggles nearby interaction; arrows rotate while linked, and held movement keys remain smooth.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (activeScreen === "play") {
      event.preventDefault();
      if (paused) {
        resumeGame();
      } else {
        pauseGame();
      }
      return;
    }
    if (activeScreen !== "menu") {
      showScreen("menu");
      return;
    }
  }

  if (activeScreen === "menu" && event.key === "Enter") {
    startTrainingLevel();
    return;
  }

  if (activeScreen !== "play" || paused) {
    return;
  }

  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === "e") {
    event.preventDefault();
    if (!event.repeat) {
      pressedKeys.delete("ArrowLeft");
      pressedKeys.delete("ArrowRight");
      interactWithNearbyTarget();
    }
    return;
  }

  if (periscope.active && (key === "ArrowLeft" || key === "ArrowRight")) {
    rotationKeys.add(key);
    event.preventDefault();
    return;
  }

  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(key)) {
    pressedKeys.add(key);
    event.preventDefault();
  }
});

document.addEventListener("keyup", (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  pressedKeys.delete(key);
  rotationKeys.delete(key);
});

window.addEventListener("blur", () => {
  pressedKeys.clear();
  rotationKeys.clear();
});
const minimumLoadingDuration = 900;
window.setTimeout(() => {
  document.body.classList.remove("is-loading");
  loadingScreen.classList.add("is-dismissed");
  window.setTimeout(() => {
    loadingScreen.hidden = true;
  }, 500);
}, Math.max(0, minimumLoadingDuration - (performance.now() - applicationStartTime)));
window.requestAnimationFrame(gameLoop);
