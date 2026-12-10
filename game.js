// The game uses a fixed logical resolution; CSS scales the canvas to fit the display.
const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const WIDTH = 1280;
const HEIGHT = 720;
const ROOM_WALL = 34;
const menuScreen = document.getElementById("menu-screen");
const instructionsScreen = document.getElementById("instructions-screen");
const settingsScreen = document.getElementById("settings-screen");
const playScreen = document.getElementById("play-screen");
const levelCompleteScreen = document.getElementById("level-complete-screen");
const screens = {
  menu: menuScreen,
  instructions: instructionsScreen,
  settings: settingsScreen,
  play: playScreen,
  completed: levelCompleteScreen
};

if (!context) {
  throw new Error("Unable to initialize the game canvas.");
}

let activeScreen = "menu";
let particlesEnabled = true;
let reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let animationTime = 0;
let worldTime = 0;
let previousFrameTime = 0;
const PLAYER_RADIUS = 22;
const PLAYER_SPEED = 230;
const MAX_PLAYER_HEALTH = 100;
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
  damageMessage: ""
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
const trainingExitDoor = doors.find((door) => door.id === "training-exit");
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
const trainingReceiver = {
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
  kind: "receiver"
};
const trainingLevel = {
  spawnX: WIDTH / 2,
  spawnY: 610,
  exitX: 1190,
  exitY: 360,
  exitRange: 34,
  completed: false
};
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
  interactionRange: 138,
  active: false,
  nearby: false,
  feedback: "",
  feedbackTimer: 0,
  lastHint: ""
};
const rotationKeys = new Set();
const periscopeHint = document.getElementById("periscope-hint");
const playerHealthLabel = document.getElementById("player-health");
const healthMeter = document.getElementById("health-meter");
const healthFill = document.getElementById("health-fill");
const hazardAlert = document.getElementById("hazard-alert");
const levelObjective = document.getElementById("level-objective");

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

function showScreen(name) {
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

// Draw a top-down chamber, using a clear cross-corridor to guide exploration.
function drawLaboratory(time) {
  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, "#101d32");
  background.addColorStop(0.5, "#080f20");
  background.addColorStop(1, "#17112c");
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const roomGlow = context.createRadialGradient(640, 360, 40, 640, 360, 720);
  roomGlow.addColorStop(0, "rgba(56, 108, 158, 0.17)");
  roomGlow.addColorStop(0.7, "rgba(32, 54, 104, 0.08)");
  roomGlow.addColorStop(1, "rgba(8, 13, 30, 0)");
  context.fillStyle = roomGlow;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  drawFloorAndCorridors();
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
    context.shadowBlur = door.openAmount > 0.01 ? 12 : 5;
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
    context.shadowBlur = active ? 14 : 3;
    context.beginPath();
    context.arc(x, active ? y - 10 : y - 1, 7, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;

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
      const isLockedEastGate = energySwitch.id === "east-switch" && !trainingReceiver.charged;
      const action = isLockedEastGate
        ? "LOCKED // CHARGE R-01"
        : active ? "E // CLOSE" : "E // ACTIVATE";
      const prompt = `${action} ${label}`;
      context.font = "9px Consolas, monospace";
      const promptWidth = context.measureText(prompt).width + 18;
      context.fillStyle = "rgba(5, 14, 27, 0.95)";
      context.strokeStyle = color;
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(x - promptWidth / 2, y - 57, promptWidth, 21, 4);
      context.fill();
      context.stroke();
      context.fillStyle = "#e4faff";
      context.font = "9px Consolas, monospace";
      context.fillText(prompt, x, y - 43);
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

function drawTrainingReceiver(time) {
  const receiver = trainingReceiver;
  const centerX = receiver.x + receiver.width / 2;
  const centerY = receiver.y + receiver.height / 2;
  const lit = receiver.illuminated || receiver.charged;
  const color = receiver.charged ? "#83ffe4" : lit ? "#e5ffff" : "#65d9ee";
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
  context.fillStyle = receiver.charged ? "#83ffe4" : "#5cecff";
  context.fillRect(receiver.x - 3, receiver.y + receiver.height + 4, (receiver.width + 6) * charge, 4);
  context.fillStyle = color;
  context.font = "8px Consolas, monospace";
  context.textAlign = "center";
  context.fillText(receiver.label, centerX, receiver.y - 9);
  context.fillStyle = "#b9dbe8";
  context.font = "7px Consolas, monospace";
  context.fillText(
    receiver.charged ? "CHARGED" : lit ? "CHARGING" : "STANDBY",
    centerX,
    receiver.y + receiver.height + 18
  );
  context.restore();
}

function updateDoors(deltaSeconds) {
  for (const door of doors) {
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
  }
}

function isLaserActive(zone, time) {
  return ((time / 1000 + zone.phase) % zone.period) < zone.activeDuration;
}

function drawHazards(time) {
  for (const zone of laserZones) {
    const active = isLaserActive(zone, time);
    const { x, y, width, height, label } = zone;
    const color = active ? "#ff5975" : "#f2b85c";
    const pulse = reduceMotion ? 0.65 : 0.42 + (Math.sin(time * 0.008) + 1) * 0.18;

    context.save();
    context.fillStyle = active ? "rgba(255, 54, 91, 0.10)" : "rgba(231, 160, 76, 0.055)";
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
    context.fillText(`${label} // ${active ? "ACTIVE" : "DORMANT"}`, x + width / 2, y - 13);
    context.restore();
  }

  for (const anode of anodeHazards) {
    const { x, y, width, height, label } = anode;
    const pulse = reduceMotion ? 0.65 : 0.42 + (Math.sin(time * 0.006 + x) + 1) * 0.2;
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    context.save();

    context.fillStyle = "rgba(255, 104, 76, 0.055)";
    context.fillRect(x - 9, y - 9, width + 18, height + 18);
    context.strokeStyle = "rgba(255, 144, 96, 0.48)";
    context.setLineDash([4, 5]);
    context.strokeRect(x - 7, y - 7, width + 14, height + 14);
    context.setLineDash([]);

    context.fillStyle = "rgba(13, 20, 34, 0.96)";
    context.strokeStyle = "#ffab77";
    context.lineWidth = 1.5;
    context.shadowColor = "#ff795f";
    context.shadowBlur = 10;
    context.beginPath();
    context.roundRect(x + 11, y + 4, width - 22, height - 8, 9);
    context.fill();
    context.stroke();
    context.shadowBlur = 0;

    const glass = context.createLinearGradient(x + 12, y, x + width - 12, y);
    glass.addColorStop(0, "rgba(255, 117, 91, 0.18)");
    glass.addColorStop(0.5, `rgba(255, 196, 132, ${pulse})`);
    glass.addColorStop(1, "rgba(255, 117, 91, 0.18)");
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

    context.fillStyle = "#ffcc8e";
    context.font = "8px Consolas, monospace";
    context.textAlign = "center";
    context.fillText(label, centerX, y - 13);
    context.fillStyle = "#ff775f";
    context.font = "bold 9px Consolas, monospace";
    context.fillText("!", centerX, centerY + 3);
    context.restore();
  }
}

function drawSecuritySentries() {
  for (const sentry of securitySentries) {
    const { x, y, heading, detectionRange, fieldOfView, detecting, radius } = sentry;
    const coneColor = detecting ? "rgba(255, 66, 94, 0.19)" : "rgba(180, 119, 255, 0.085)";
    const coneStroke = detecting ? "rgba(255, 91, 116, 0.62)" : "rgba(176, 132, 255, 0.25)";

    context.save();
    context.fillStyle = coneColor;
    context.strokeStyle = coneStroke;
    context.beginPath();
    context.moveTo(x, y);
    context.arc(x, y, detectionRange, heading - fieldOfView / 2, heading + fieldOfView / 2);
    context.closePath();
    context.fill();
    context.stroke();

    context.translate(x, y);
    context.rotate(heading);
    context.fillStyle = "#111b2d";
    context.strokeStyle = detecting ? "#ff647d" : "#aa8aff";
    context.lineWidth = 1.5;
    context.shadowColor = detecting ? "#ff526f" : "#9c77ff";
    context.shadowBlur = detecting ? 16 : 9;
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
    context.fillStyle = detecting ? "#ff526f" : "#7ce9ee";
    context.shadowColor = context.fillStyle;
    context.shadowBlur = 9;
    context.beginPath();
    context.ellipse(6, 0, 5, 7, 0, 0, Math.PI * 2);
    context.fill();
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
  }
}

function updateHealthDisplay() {
  const health = Math.max(0, Math.round(player.health));
  playerHealthLabel.textContent = `${health}%`;
  healthMeter.setAttribute("aria-valuenow", String(health));
  healthFill.style.width = `${health}%`;
  healthMeter.dataset.state = health <= 35 ? "critical" : health <= 65 ? "warning" : "stable";
}

function damagePlayer(amount, source) {
  if (player.invincibilityTimer > 0) {
    return;
  }

  player.health = Math.max(0, player.health - amount);
  player.invincibilityTimer = 1.2;
  player.damageAnimationTimer = 0.48;
  player.damageMessageTimer = 1.7;
  player.damageMessage = `SUIT HIT // ${source} // ${Math.round(player.health)}% INTEGRITY`;

  if (player.health === 0) {
    player.x = WIDTH / 2;
    player.y = 610;
    player.health = MAX_PLAYER_HEALTH;
    player.invincibilityTimer = 2;
    player.damageMessage = "SUIT BREACH // RETURNED TO ENTRY";
  }

  updateHealthDisplay();
}

function updateThreats(deltaSeconds) {
  player.invincibilityTimer = Math.max(0, player.invincibilityTimer - deltaSeconds);
  player.damageAnimationTimer = Math.max(0, player.damageAnimationTimer - deltaSeconds);
  player.damageMessageTimer = Math.max(0, player.damageMessageTimer - deltaSeconds);
  updateSecuritySentries(deltaSeconds);

  if (activeScreen === "play" && player.invincibilityTimer <= 0) {
    const touchingSentry = securitySentries.find((sentry) =>
      Math.hypot(player.x - sentry.x, player.y - sentry.y) < PLAYER_RADIUS + sentry.radius
    );
    const touchingAnode = anodeHazards.find((anode) =>
      circleIntersectsRect(player.x, player.y, PLAYER_RADIUS, anode)
    );
    const touchingLaser = laserZones.find((zone) =>
      isLaserActive(zone, worldTime) && circleIntersectsRect(player.x, player.y, PLAYER_RADIUS, zone)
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
  } else if (securitySentries.some((sentry) => sentry.detecting)) {
    alert = "SECURITY SCAN // BREAK LINE OF SIGHT";
  } else if (anodeHazards.some((anode) =>
    Math.hypot(player.x - (anode.x + anode.width / 2), player.y - (anode.y + anode.height / 2)) < 100
  )) {
    alert = "THERMAL WARNING // OVERHEATING ANODE";
  } else if (laserZones.some((zone) =>
    isLaserActive(zone, worldTime) &&
    circleIntersectsRect(player.x, player.y, PLAYER_RADIUS + 42, zone)
  )) {
    alert = "LASER WARNING // ACTIVE LANE";
  }
  if (hazardAlert.textContent !== alert) {
    hazardAlert.textContent = alert;
  }
}

function drawFloorAndCorridors() {
  const floor = context.createLinearGradient(0, ROOM_WALL, 0, HEIGHT - ROOM_WALL);
  floor.addColorStop(0, "#101d30");
  floor.addColorStop(0.52, "#0b1728");
  floor.addColorStop(1, "#11162a");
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
  context.fillStyle = "rgba(74, 124, 166, 0.055)";
  context.fillRect(ROOM_WALL, 290, WIDTH - ROOM_WALL * 2, 150);

  // Floor tiles and lane markings give the player clear spatial reference.
  context.strokeStyle = "rgba(115, 163, 193, 0.075)";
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
  context.strokeStyle = "rgba(107, 195, 217, 0.16)";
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

  context.fillStyle = "rgba(150, 203, 222, 0.3)";
  context.font = "9px Consolas, monospace";
  context.textAlign = "left";
  context.fillText("MAIN ACCESS CORRIDOR // A-01", 432, 64);
  context.fillText("WEST LAB", 72, 320);
  context.fillText("EAST LAB", 1090, 320);
  context.restore();
}

function drawRoomWalls() {
  const wall = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  wall.addColorStop(0, "#26394e");
  wall.addColorStop(0.5, "#15243a");
  wall.addColorStop(1, "#302747");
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
  const conduits = [
    { x: 21, start: 72, end: HEIGHT - 72, color: "#5fe5ee" },
    { x: WIDTH - 21, start: 72, end: HEIGHT - 72, color: "#b28aff" }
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
    const accent = obstacle.kind === "core" ? "#8af7ed" : obstacle.kind === "tube" ? "#ae89ff" : "#71cbe9";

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

    if (obstacle.kind === "core") {
      const centerX = x + width / 2;
      const centerY = y + height / 2 - 2;
      const glow = context.createRadialGradient(centerX, centerY, 2, centerX, centerY, 43);
      glow.addColorStop(0, "rgba(134, 255, 238, 0.9)");
      glow.addColorStop(0.25, "rgba(66, 194, 220, 0.5)");
      glow.addColorStop(1, "rgba(83, 99, 187, 0)");
      context.fillStyle = glow;
      context.beginPath();
      context.arc(centerX, centerY, 43, 0, Math.PI * 2);
      context.fill();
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
    if (obstacle.kind === "core") {
      continue;
    }
    recordHit(
      getRayRectangleDistance(periscope.x, periscope.y, directionX, directionY, obstacle),
      obstacle.kind === "door" ? "door" : "equipment",
      obstacle
    );
  }
  recordHit(
    getRayRectangleDistance(periscope.x, periscope.y, directionX, directionY, trainingReceiver),
    "receiver",
    trainingReceiver
  );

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
    const x = startX + distanceX * progress;
    const y = startY + distanceY * progress;
    const radius = index % 2 === 0 ? 1.8 : 1.15;

    context.fillStyle = index % 3 === 0 ? "#f5ffff" : "rgba(134, 241, 255, 0.9)";
    context.shadowColor = "#6ae9ff";
    context.shadowBlur = 7;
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
    const panelX = 28;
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
  periscope.nearby = Math.hypot(player.x - periscope.x, player.y - periscope.y) <= periscope.interactionRange;
  const nearbySwitch = getNearbySwitch();
  if ((periscope.nearby || nearbySwitch) && periscope.feedback.startsWith("OUT OF RANGE")) {
    periscope.feedbackTimer = 0;
  }
  if (periscope.active) {
    const rotationDirection =
      Number(rotationKeys.has("ArrowRight")) - Number(rotationKeys.has("ArrowLeft"));
    periscope.mirrorAngle = normalizeAngle(periscope.mirrorAngle + rotationDirection * 1.8 * deltaSeconds);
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
    if (nearbySwitch.id === "east-switch" && !trainingReceiver.charged) {
      setPeriscopeHint("EAST GATE locked — align the beam to Receiver R-01 first.");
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

function updateTrainingLevel(deltaSeconds) {
  if (activeScreen !== "play" || trainingLevel.completed) {
    return;
  }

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
      periscope.feedback = "RECEIVER R-01 CHARGED // EAST GATE READY";
      periscope.feedbackTimer = 2;
      setPeriscopeHint(periscope.feedback);
    }
  }

  const eastSwitch = energySwitches.find((energySwitch) => energySwitch.id === "east-switch");
  trainingExitDoor.targetOpen = trainingReceiver.charged && eastSwitch.active;

  let objective;
  if (!trainingReceiver.charged) {
    objective = "1/3 // Align the periscope beam to Receiver R-01.";
  } else if (!eastSwitch.active) {
    objective = "2/3 // Reach the EAST GATE switch and press E.";
  } else {
    objective = "3/3 // Reach the glowing EXIT marker at the east wall.";
  }
  if (levelObjective.textContent !== objective) {
    levelObjective.textContent = objective;
  }

  const atExit = Math.hypot(player.x - trainingLevel.exitX, player.y - trainingLevel.exitY) <=
    trainingLevel.exitRange;
  if (trainingExitDoor.openAmount >= 0.97 && atExit) {
    trainingLevel.completed = true;
    showScreen("completed");
  }
}

function interactWithPeriscope() {
  if (periscope.active) {
    periscope.active = false;
    rotationKeys.clear();
    periscope.feedback = "PERISCOPE DISENGAGED";
  } else if (periscope.nearby) {
    periscope.active = true;
    periscope.feedback = "PERISCOPE LINK ESTABLISHED";
  } else {
    periscope.feedback = "OUT OF RANGE // APPROACH A SWITCH OR THE CORE";
  }
  periscope.feedbackTimer = 2;
  setPeriscopeHint(periscope.feedback);
}

function interactWithSwitch(energySwitch) {
  if (energySwitch.id === "east-switch" && !trainingReceiver.charged) {
    periscope.feedback = "EAST GATE LOCKED // CHARGE RECEIVER R-01 FIRST";
    periscope.feedbackTimer = 2;
    setPeriscopeHint(periscope.feedback);
    return;
  }

  const door = getDoorForSwitch(energySwitch);
  energySwitch.active = !energySwitch.active;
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

  context.save();
  context.translate(player.x, player.y - bob);
  context.rotate(player.angle);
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
  drawLimb(-8, 1, -11 - stride * 0.45, 11, 5, "#a9c5d6");
  drawLimb(8, 1, 11 + stride * 0.45, 11, 5, "#a9c5d6");
  drawLimb(-5, 12, -6 - stride, 22, 6, "#819bb2");
  drawLimb(5, 12, 6 + stride, 22, 6, "#819bb2");
  drawLimb(-6 - stride, 22, -9 - stride, 23, 5, "#d4e4eb");
  drawLimb(6 + stride, 22, 9 + stride, 23, 5, "#d4e4eb");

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
    drawSecuritySentries();
    drawTrainingReceiver(time);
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
  const deltaSeconds = elapsed / 1000;
  worldTime += elapsed;
  if (!reduceMotion) {
    animationTime += elapsed;
  }
  updatePlayer(deltaSeconds);
  updateDoors(deltaSeconds);
  updateThreats(deltaSeconds);
  updatePeriscope(deltaSeconds);
  updateTrainingLevel(deltaSeconds);
  render(animationTime);
  window.requestAnimationFrame(gameLoop);
}

function startTrainingLevel() {
  player.x = trainingLevel.spawnX;
  player.y = trainingLevel.spawnY;
  player.angle = 0;
  player.walkPhase = 0;
  player.idlePhase = 0;
  player.moving = false;
  player.health = MAX_PLAYER_HEALTH;
  player.invincibilityTimer = 0;
  player.damageAnimationTimer = 0;
  player.damageMessageTimer = 0;
  player.damageMessage = "";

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

  trainingReceiver.charge = 0;
  trainingReceiver.illuminated = false;
  trainingReceiver.charged = false;
  trainingLevel.completed = false;
  periscope.mirrorAngle = Math.PI / 4;
  periscope.active = false;
  periscope.nearby = false;
  periscope.feedback = "";
  periscope.feedbackTimer = 0;
  periscope.lastHint = "";
  worldTime = 0;
  animationTime = 0;
  levelObjective.textContent = "1/3 // Align the periscope beam to Receiver R-01.";
  hazardAlert.textContent = "";
  updateHealthDisplay();
  showScreen("play");
}

document.getElementById("play-button").addEventListener("click", startTrainingLevel);
document.getElementById("instructions-button").addEventListener("click", () => showScreen("instructions"));
document.getElementById("settings-button").addEventListener("click", () => showScreen("settings"));
document.getElementById("retry-level-button").addEventListener("click", startTrainingLevel);

for (const button of document.querySelectorAll("[data-back-to-menu]")) {
  button.addEventListener("click", () => showScreen("menu"));
}

document.getElementById("particles-setting").addEventListener("change", (event) => {
  particlesEnabled = event.currentTarget.checked;
});

const motionSetting = document.getElementById("motion-setting");
motionSetting.checked = reduceMotion;
motionSetting.addEventListener("change", (event) => {
  reduceMotion = event.currentTarget.checked;
  document.body.classList.toggle("reduce-motion", reduceMotion);
});

// E toggles nearby interaction; arrows rotate while linked, and held movement keys remain smooth.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && activeScreen !== "menu") {
    showScreen("menu");
    return;
  }

  if (activeScreen === "menu" && event.key === "Enter") {
    startTrainingLevel();
    return;
  }

  if (activeScreen !== "play") {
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
window.requestAnimationFrame(gameLoop);
