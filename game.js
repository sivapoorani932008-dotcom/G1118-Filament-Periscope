// The game uses a fixed logical resolution; the canvas scales to fit its layout.
const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const WIDTH = 1280;
const HEIGHT = 720;

if (!context) {
  throw new Error("Unable to initialize the game canvas.");
}

// Draw a restrained instrument-panel backdrop for the initial project shell.
function drawScene(time) {
  context.clearRect(0, 0, WIDTH, HEIGHT);

  const background = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  background.addColorStop(0, "#0b1c28");
  background.addColorStop(0.52, "#07131d");
  background.addColorStop(1, "#0b2028");
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  // Fine grid and edge marks establish the laboratory display's scale.
  context.strokeStyle = "rgba(100, 177, 190, 0.09)";
  context.lineWidth = 1;
  for (let x = 40; x < WIDTH; x += 40) {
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

  // Central viewing aperture and a softly animated filament are visual placeholders.
  const centerX = WIDTH / 2;
  const centerY = HEIGHT / 2;
  context.strokeStyle = "rgba(103, 224, 218, 0.15)";
  context.lineWidth = 1;
  context.beginPath();
  context.arc(centerX, centerY, 190, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.arc(centerX, centerY, 178, 0, Math.PI * 2);
  context.stroke();

  context.setLineDash([4, 10]);
  context.beginPath();
  context.moveTo(centerX, centerY - 240);
  context.lineTo(centerX, centerY + 240);
  context.moveTo(centerX - 240, centerY);
  context.lineTo(centerX + 240, centerY);
  context.stroke();
  context.setLineDash([]);

  const filamentOffset = Math.sin(time * 0.0007) * 55;
  const filamentGlow = context.createLinearGradient(
    centerX - 130,
    centerY + filamentOffset,
    centerX + 130,
    centerY - filamentOffset
  );
  filamentGlow.addColorStop(0, "rgba(80, 207, 220, 0)");
  filamentGlow.addColorStop(0.5, "rgba(121, 247, 225, 0.85)");
  filamentGlow.addColorStop(1, "rgba(80, 207, 220, 0)");
  context.strokeStyle = filamentGlow;
  context.lineWidth = 2;
  context.shadowColor = "#64e8dc";
  context.shadowBlur = 18;
  context.beginPath();
  context.moveTo(centerX - 150, centerY + filamentOffset);
  context.quadraticCurveTo(centerX, centerY - filamentOffset, centerX + 150, centerY);
  context.stroke();
  context.shadowBlur = 0;

  context.fillStyle = "rgba(175, 218, 223, 0.72)";
  context.font = "12px Consolas, monospace";
  context.textAlign = "center";
  context.fillText("PERISCOPE ARRAY // STANDBY", centerX, HEIGHT - 54);

  // Subtle scan line keeps the display alive without introducing gameplay systems.
  const scanY = (time * 0.025) % HEIGHT;
  const scanGradient = context.createLinearGradient(0, scanY - 10, 0, scanY + 10);
  scanGradient.addColorStop(0, "rgba(77, 201, 202, 0)");
  scanGradient.addColorStop(0.5, "rgba(77, 201, 202, 0.045)");
  scanGradient.addColorStop(1, "rgba(77, 201, 202, 0)");
  context.fillStyle = scanGradient;
  context.fillRect(0, scanY - 10, WIDTH, 20);
}

// requestAnimationFrame drives the render loop; elapsed time powers ambient motion.
function gameLoop(time) {
  drawScene(time);
  window.requestAnimationFrame(gameLoop);
}

window.requestAnimationFrame(gameLoop);
