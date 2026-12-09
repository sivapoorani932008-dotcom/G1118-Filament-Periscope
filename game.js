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
const reticle = { x: WIDTH / 2, y: HEIGHT / 2 };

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

function drawReticle() {
  context.save();
  context.translate(reticle.x, reticle.y);
  context.strokeStyle = "rgba(135, 243, 232, 0.9)";
  context.lineWidth = 1;
  context.shadowColor = "#72f2e5";
  context.shadowBlur = 10;
  context.beginPath();
  context.arc(0, 0, 21, 0, Math.PI * 2);
  context.moveTo(-34, 0);
  context.lineTo(-12, 0);
  context.moveTo(12, 0);
  context.lineTo(34, 0);
  context.moveTo(0, -34);
  context.lineTo(0, -12);
  context.moveTo(0, 12);
  context.lineTo(0, 34);
  context.stroke();
  context.restore();

  context.fillStyle = "rgba(175, 219, 230, 0.7)";
  context.font = "11px Consolas, monospace";
  context.textAlign = "left";
  context.fillText(`SCOPE POSITION  ${Math.round(reticle.x).toString().padStart(4, "0")} / ${Math.round(reticle.y).toString().padStart(4, "0")}`, 24, HEIGHT - 24);
}

function render(time) {
  context.clearRect(0, 0, WIDTH, HEIGHT);
  drawLaboratory(time);

  if (activeScreen === "play") {
    drawReticle();
  }
}

// requestAnimationFrame drives the ambient scene; reduced motion freezes its animation.
function gameLoop(timestamp) {
  const elapsed = previousFrameTime ? Math.min(timestamp - previousFrameTime, 50) : 0;
  previousFrameTime = timestamp;
  if (!reduceMotion) {
    animationTime += elapsed;
  }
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

// Escape returns to the menu; WASD and arrows move the observation reticle in the field view.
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

  const movement = {
    ArrowUp: [0, -14],
    ArrowDown: [0, 14],
    ArrowLeft: [-14, 0],
    ArrowRight: [14, 0],
    w: [0, -14],
    W: [0, -14],
    s: [0, 14],
    S: [0, 14],
    a: [-14, 0],
    A: [-14, 0],
    d: [14, 0],
    D: [14, 0]
  }[event.key];

  if (movement) {
    event.preventDefault();
    reticle.x = Math.max(24, Math.min(WIDTH - 24, reticle.x + movement[0]));
    reticle.y = Math.max(24, Math.min(HEIGHT - 24, reticle.y + movement[1]));
  }
});

window.requestAnimationFrame(gameLoop);
