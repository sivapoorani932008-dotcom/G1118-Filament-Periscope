// The game uses a fixed logical resolution; CSS scales the canvas to fit the display.
const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const WIDTH = 1280;
const HEIGHT = 720;
const menuScreen = document.getElementById("menu-screen");
const instructionsScreen = document.getElementById("instructions-screen");
const settingsScreen = document.getElementById("settings-screen");
const playScreen = document.getElementById("play-screen");
const screens = {
  menu: menuScreen,
  instructions: instructionsScreen,
  settings: settingsScreen,
  play: playScreen
};

if (!context) {
  throw new Error("Unable to initialize the game canvas.");
}

let activeScreen = "menu";
let particlesEnabled = true;
let reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let animationTime = 0;
let previousFrameTime = 0;
const PLAYER_RADIUS = 22;
const PLAYER_SPEED = 230;
const player = {
  x: WIDTH / 2,
  y: 610,
  angle: 0,
  walkPhase: 0,
  idlePhase: 0,
  moving: false
};
const pressedKeys = new Set();
const obstacles = [
  { x: 94, y: 492, width: 150, height: 50, label: "ANALYSIS" },
  { x: 1036, y: 492, width: 150, height: 50, label: "SPECTRAL" },
  { x: 320, y: 566, width: 140, height: 44, label: "CONSOLE" },
  { x: 820, y: 566, width: 140, height: 44, label: "CONSOLE" },
  { x: 574, y: 446, width: 132, height: 54, label: "ARRAY BASE" }
];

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
  activeScreen = name;
  pressedKeys.clear();
  for (const [screenName, element] of Object.entries(screens)) {
    element.hidden = screenName !== name;
  }
}

// Draw a deep-field laboratory with softly lit observation windows and instrument bays.
function drawLaboratory(time) {
  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, "#0b1c31");
  background.addColorStop(0.48, "#080f20");
  background.addColorStop(1, "#17112c");
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const centralGlow = context.createRadialGradient(640, 310, 35, 640, 310, 550);
  centralGlow.addColorStop(0, "rgba(54, 111, 158, 0.2)");
  centralGlow.addColorStop(0.62, "rgba(32, 54, 104, 0.1)");
  centralGlow.addColorStop(1, "rgba(8, 13, 30, 0)");
  context.fillStyle = centralGlow;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  // Tall glass bays and dark supports suggest a large research chamber.
  for (let index = 0; index < 7; index += 1) {
    const bayX = 64 + index * 192;
    const bayGlow = index % 2 === 0 ? "rgba(66, 185, 218, 0.11)" : "rgba(146, 104, 233, 0.1)";
    context.fillStyle = "rgba(10, 23, 42, 0.62)";
    context.fillRect(bayX, 76, 142, 378);
    context.fillStyle = bayGlow;
    context.fillRect(bayX + 8, 84, 126, 356);
    context.fillStyle = "rgba(7, 14, 28, 0.45)";
    context.fillRect(bayX + 14, 90, 114, 344);
    context.fillStyle = index % 2 === 0
      ? "rgba(85, 211, 232, 0.12)"
      : "rgba(173, 132, 255, 0.11)";
    context.fillRect(bayX + 18, 110 + (index % 3) * 14, 3, 280);
    context.fillStyle = "rgba(160, 205, 233, 0.12)";
    context.fillRect(bayX, 448, 142, 2);
  }

  // Chamber floor, vanishing-point lines, and the subtle calibration grid.
  const floor = context.createLinearGradient(0, 470, 0, HEIGHT);
  floor.addColorStop(0, "rgba(31, 56, 83, 0.22)");
  floor.addColorStop(1, "rgba(4, 9, 20, 0.88)");
  context.fillStyle = floor;
  context.fillRect(0, 470, WIDTH, HEIGHT - 470);
  drawEquipment();

  context.strokeStyle = "rgba(104, 158, 194, 0.1)";
  context.lineWidth = 1;
  for (let index = 0; index <= 16; index += 1) {
    const x = index * 80;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, HEIGHT);
    context.stroke();
  }
  for (let y = 40; y < HEIGHT; y += 40) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(WIDTH, y);
    context.stroke();
  }

  // A slow scan line and drifting motes add motion without distracting from the menu.
  if (!reduceMotion) {
    const scanY = (time * 0.026) % HEIGHT;
    const scan = context.createLinearGradient(0, scanY - 15, 0, scanY + 15);
    scan.addColorStop(0, "rgba(84, 196, 226, 0)");
    scan.addColorStop(0.5, "rgba(84, 196, 226, 0.055)");
    scan.addColorStop(1, "rgba(84, 196, 226, 0)");
    context.fillStyle = scan;
    context.fillRect(0, scanY - 15, WIDTH, 30);
  }

  if (particlesEnabled) {
    for (const particle of particles) {
      const drift = reduceMotion ? 0 : time * particle.speed;
      const y = (particle.y + drift) % HEIGHT;
      const shimmer = reduceMotion ? 0.7 : 0.45 + (Math.sin(time * 0.002 + particle.phase) + 1) * 0.2;
      context.fillStyle = particle.purple
        ? `rgba(183, 142, 255, ${shimmer})`
        : `rgba(119, 229, 239, ${shimmer})`;
      context.beginPath();
      context.arc(particle.x, y, particle.radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  // The lens is a visual anchor in the room and remains visible behind every menu panel.
  const lensX = WIDTH / 2;
  const lensY = 318;
  const lensGlow = context.createRadialGradient(lensX, lensY, 8, lensX, lensY, 225);
  lensGlow.addColorStop(0, "rgba(53, 114, 159, 0.16)");
  lensGlow.addColorStop(0.72, "rgba(58, 97, 158, 0.06)");
  lensGlow.addColorStop(1, "rgba(64, 99, 167, 0)");
  context.fillStyle = lensGlow;
  context.fillRect(lensX - 230, lensY - 230, 460, 460);

  context.strokeStyle = "rgba(116, 210, 232, 0.2)";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(lensX, lensY, 158, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.arc(lensX, lensY, 147, 0, Math.PI * 2);
  context.stroke();
  context.setLineDash([3, 12]);
  context.beginPath();
  context.moveTo(lensX, lensY - 205);
  context.lineTo(lensX, lensY + 205);
  context.moveTo(lensX - 205, lensY);
  context.lineTo(lensX + 205, lensY);
  context.stroke();
  context.setLineDash([]);

  const filamentOffset = reduceMotion ? 0 : Math.sin(time * 0.0007) * 48;
  const filament = context.createLinearGradient(
    lensX - 138,
    lensY + filamentOffset,
    lensX + 138,
    lensY - filamentOffset
  );
  filament.addColorStop(0, "rgba(94, 195, 234, 0)");
  filament.addColorStop(0.5, "rgba(151, 247, 234, 0.86)");
  filament.addColorStop(1, "rgba(173, 137, 255, 0)");
  context.strokeStyle = filament;
  context.lineWidth = 2;
  context.shadowColor = "#79e9ed";
  context.shadowBlur = reduceMotion ? 8 : 18;
  context.beginPath();
  context.moveTo(lensX - 150, lensY + filamentOffset);
  context.quadraticCurveTo(lensX, lensY - filamentOffset, lensX + 150, lensY);
  context.stroke();
  context.shadowBlur = 0;
}

function drawEquipment() {
  for (const obstacle of obstacles) {
    const { x, y, width, height } = obstacle;
    context.fillStyle = "rgba(8, 18, 33, 0.96)";
    context.strokeStyle = "rgba(100, 197, 218, 0.42)";
    context.lineWidth = 1.5;
    context.beginPath();
    context.roundRect(x, y, width, height, 5);
    context.fill();
    context.stroke();

    context.fillStyle = "rgba(62, 132, 166, 0.24)";
    context.fillRect(x + 8, y + 8, width - 16, 5);
    context.fillStyle = "rgba(100, 231, 228, 0.65)";
    context.fillRect(x + 10, y + 8, Math.min(34, width - 20), 2);
    context.fillStyle = "rgba(139, 173, 194, 0.72)";
    context.font = "8px Consolas, monospace";
    context.textAlign = "left";
    context.fillText(obstacle.label, x + 10, y + height - 9);
    context.fillStyle = "rgba(175, 139, 255, 0.7)";
    context.beginPath();
    context.arc(x + width - 12, y + height - 12, 2, 0, Math.PI * 2);
    context.fill();
  }
}

function isPositionAvailable(x, y) {
  const insideRoom =
    x >= PLAYER_RADIUS + 8 &&
    x <= WIDTH - PLAYER_RADIUS - 8 &&
    y >= PLAYER_RADIUS + 8 &&
    y <= HEIGHT - PLAYER_RADIUS - 8;

  if (!insideRoom) {
    return false;
  }

  return !obstacles.some((obstacle) => {
    const nearestX = Math.max(obstacle.x, Math.min(x, obstacle.x + obstacle.width));
    const nearestY = Math.max(obstacle.y, Math.min(y, obstacle.y + obstacle.height));
    const distanceX = x - nearestX;
    const distanceY = y - nearestY;
    return distanceX * distanceX + distanceY * distanceY < PLAYER_RADIUS * PLAYER_RADIUS;
  });
}

function updatePlayer(deltaSeconds) {
  if (activeScreen !== "play") {
    player.moving = false;
    return;
  }

  const keyDown = (...keys) => keys.some((key) => pressedKeys.has(key));
  let directionX = Number(keyDown("ArrowRight", "d")) - Number(keyDown("ArrowLeft", "a"));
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
    drawPlayer();
  }
}

// requestAnimationFrame drives both the ambient scene and time-based player motion.
function gameLoop(timestamp) {
  const elapsed = previousFrameTime ? Math.min(timestamp - previousFrameTime, 50) : 0;
  previousFrameTime = timestamp;
  const deltaSeconds = elapsed / 1000;
  if (!reduceMotion) {
    animationTime += elapsed;
  }
  updatePlayer(deltaSeconds);
  render(animationTime);
  window.requestAnimationFrame(gameLoop);
}

document.getElementById("play-button").addEventListener("click", () => showScreen("play"));
document.getElementById("instructions-button").addEventListener("click", () => showScreen("instructions"));
document.getElementById("settings-button").addEventListener("click", () => showScreen("settings"));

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

// Hold movement keys for continuous motion; blur and screen changes clear stale input.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && activeScreen !== "menu") {
    showScreen("menu");
    return;
  }

  if (activeScreen === "menu" && event.key === "Enter") {
    showScreen("play");
    return;
  }

  if (activeScreen !== "play") {
    return;
  }

  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d"].includes(key)) {
    pressedKeys.add(key);
    event.preventDefault();
  }
});

document.addEventListener("keyup", (event) => {
  pressedKeys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
});

window.addEventListener("blur", () => pressedKeys.clear());
window.requestAnimationFrame(gameLoop);
