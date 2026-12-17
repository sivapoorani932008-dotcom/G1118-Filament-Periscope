// The game uses a fixed logical resolution; CSS scales the canvas to fit the display.
const canvas = document.getElementById("game-canvas");
const context = canvas.getContext("2d");
const loadingScreen = document.getElementById("loading-screen");
const applicationStartTime = performance.now();
const {
  WIDTH,
  HEIGHT,
  ROOM_WALL,
  copyEntities,
  levelDefinitions,
  levelLayouts
} = window.GameLevels;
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

const { playSound } = window.GameAudio;

let activeScreen = "menu";
let paused = false;
let currentLevelId = 1;
let playerScore = 0;
let levelScoreBaseline = 0;
const puzzleBonusesEarned = new Set();
const levelProgress = {
  1: GameStorage.getBoolean("g1118.level1-complete", false),
  2: GameStorage.getBoolean("g1118.level2-complete", false),
  3: GameStorage.getBoolean("g1118.level3-complete", false),
  4: GameStorage.getBoolean("g1118.level4-complete", false),
  5: GameStorage.getBoolean("g1118.level5-complete", false)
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
let particlesEnabled = GameStorage.getBoolean("g1118.particles-enabled", true);
let reduceMotion = GameStorage.getBoolean(
  "g1118.reduce-motion",
  window.matchMedia("(prefers-reduced-motion: reduce)").matches
);
let animationTime = 0;
let worldTime = 0;
let previousFrameTime = 0;
let previousRenderTime = 0;
const PLAYER_RADIUS = 22;
const PLAYER_SPEED = 230;
const MAX_PLAYER_HEALTH = 100;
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
const obstacles = [];
const doors = [];
let trainingExitDoor = null;
const energySwitches = [];
let trainingReceiver = null;
let activeReceivers = [];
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
const anodeHazards = [];
const laserZones = [];
const securitySentries = [];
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
let fineAimActive = false;
let movementSoundTimer = 0;
let rotationSoundTimer = 0;
const defaultTouchControls =
  window.matchMedia("(pointer: coarse)").matches || (navigator.maxTouchPoints || 0) > 0;
let touchControlsEnabled = GameStorage.getBoolean("g1118.touch-controls", defaultTouchControls);
const playReadout = document.getElementById("play-readout");
const hudToggleButton = document.getElementById("hud-toggle-button");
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
const statusDot = document.getElementById("status-dot");
const statusContainmentText = document.getElementById("status-containment-text");
const statusModeValue = document.getElementById("status-mode-value");
const statusTimerValue = document.getElementById("status-timer-value");
let lastStatusSecond = -1;
let lastStatusContainment = "";
let lastStatusMode = "";

document.body.classList.toggle("reduce-motion", reduceMotion);
document.body.classList.toggle("touch-controls-enabled", touchControlsEnabled);

// Keep particle positions deterministic so the lab ambience feels calm and consistent.
const particles = Array.from({ length: 64 }, (_, index) => ({
  x: (index * 197 + 43) % WIDTH,
  y: (index * 131 + 87) % HEIGHT,
  radius: 1 + (index % 3) * 0.55,
  speed: 0.012 + (index % 5) * 0.004,
  phase: index * 1.71,
  purple: index % 4 === 0
}));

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

loadLevelLayout(1);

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
  GameStorage.setItem(`g1118.level${currentLevelId}-complete`, "true");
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

function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function updateStatusBar() {
  const isSectorActive = activeScreen === "play" || activeScreen === "completed" || activeScreen === "gameOver";
  const modeText = isSectorActive ? String(currentLevelId).padStart(2, "0") : "00";
  if (statusModeValue && modeText !== lastStatusMode) {
    statusModeValue.textContent = modeText;
    lastStatusMode = modeText;
  }

  const elapsedSeconds = isSectorActive ? Math.floor(worldTime / 1000) : 0;
  if (statusTimerValue && elapsedSeconds !== lastStatusSecond) {
    statusTimerValue.textContent = formatDuration(elapsedSeconds);
    lastStatusSecond = elapsedSeconds;
  }

  let containmentState = "stable";
  let containmentLabel = "CONTAINMENT STABLE";
  if (activeScreen === "play") {
    const alertActive = securitySentries.some((sentry) => sentry.detecting);
    if (player.health <= 35 || alertActive) {
      containmentState = "critical";
      containmentLabel = alertActive ? "SECURITY ALERT" : "SUIT CRITICAL";
    } else if (player.health <= 65) {
      containmentState = "warning";
      containmentLabel = "CONTAINMENT CAUTION";
    }
  }
  if (containmentLabel !== lastStatusContainment) {
    if (statusContainmentText) {
      statusContainmentText.textContent = containmentLabel;
    }
    if (statusDot) {
      statusDot.dataset.state = containmentState;
    }
    lastStatusContainment = containmentLabel;
  }
}

function showScreen(name) {
  paused = false;
  pauseScreen.hidden = true;
  if (activeScreen === "play" && name !== "play") {
    periscope.active = false;
    periscope.feedbackTimer = 0;
  }
  if (name !== "play") {
    document.body.classList.remove("security-level", "reactor-level", "final-escape-level", "periscope-linked");
  }
  if (name !== "completed") {
    document.body.classList.remove("mission-victory");
  }
  activeScreen = name;
  pressedKeys.clear();
  rotationKeys.clear();
  fineAimActive = false;
  for (const [screenName, element] of Object.entries(screens)) {
    element.hidden = screenName !== name;
  }
  updateStatusBar();
}

function pauseGame() {
  if (activeScreen !== "play" || paused) {
    return;
  }
  paused = true;
  pressedKeys.clear();
  rotationKeys.clear();
  fineAimActive = false;
  document.body.classList.remove("periscope-linked");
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
  document.body.classList.toggle("periscope-linked", activeScreen === "play" && periscope.active);
  document.getElementById("pause-button").focus();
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

function setPeriscopeHint(message) {
  if (periscopeHint && message !== periscope.lastHint) {
    periscopeHint.textContent = message;
    periscope.lastHint = message;
  }
}

function setContextualHint(message) {
  if (periscope.feedbackTimer <= 0) {
    setPeriscopeHint(message);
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
    const aimScale = fineAimActive ? 0.45 : 1;
    const targetVelocity = rotationDirection * 1.8 * aimScale;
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
  document.body.classList.toggle("periscope-linked", activeScreen === "play" && periscope.active && !paused);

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

/**
 * Resets a timed ordered switch sequence while preserving previously opened
 * bulkhead routes so the player is not softlocked behind closed gates.
 */
function resetSwitchSequence(completedCount) {
  for (let index = 0; index < energySwitches.length; index += 1) {
    const energySwitch = energySwitches[index];
    energySwitch.active = index < completedCount;
    const door = getDoorForSwitch(energySwitch);
    if (door) {
      door.targetOpen = energySwitch.active;
    }
  }
}

/**
 * Updates sequential receiver charging for multi-receiver sectors (Levels 4 and 5).
 * @returns {number} Updated target receiver index
 */
function updateOrderedReceivers(deltaSeconds, receiverIndex, options) {
  const beamEnd = periscope.active
    ? getBeamEndpoint(normalizeAngle(periscope.mirrorAngle * 2))
    : null;
  const targetReceiver = activeReceivers[receiverIndex];
  for (const receiver of activeReceivers) {
    receiver.illuminated = Boolean(
      targetReceiver && beamEnd && beamEnd.hitObject === receiver && receiver === targetReceiver
    );
  }

  let nextIndex = receiverIndex;
  if (targetReceiver) {
    targetReceiver.charge = targetReceiver.illuminated
      ? Math.min(targetReceiver.chargeTime, targetReceiver.charge + deltaSeconds)
      : Math.max(0, targetReceiver.charge - deltaSeconds * 0.8);
    if (targetReceiver.charge >= targetReceiver.chargeTime) {
      targetReceiver.charged = true;
      awardPuzzleBonus(targetReceiver.id);
      nextIndex += 1;
      const nextReceiver = activeReceivers[nextIndex];
      periscope.feedback = nextReceiver
        ? `${targetReceiver.label} ${options.stepVerb} // NEXT ${nextReceiver.label}`
        : options.completeMessage;
      periscope.feedbackTimer = 2.5;
      setPeriscopeHint(periscope.feedback);
    }
  }

  const chargedCount = activeReceivers.filter((receiver) => receiver.charged).length;
  receiverSequenceStatus.textContent =
    `${options.statusPrefix} // ${chargedCount}/${activeReceivers.length} ${options.statusVerb}`;
  return nextIndex;
}

function resetReactorSwitchSequence() {
  const completedSwitches = reactorSwitchIndex;
  reactorSwitchIndex = 0;
  reactorSequenceTimer = 0;
  reactorShutdown = false;
  resetSwitchSequence(completedSwitches);
}

function updateReactorReceivers(deltaSeconds) {
  reactorReceiverIndex = updateOrderedReceivers(deltaSeconds, reactorReceiverIndex, {
    stepVerb: "CHARGED",
    completeMessage: "ALL RECEIVERS CHARGED // TIMED SWITCH SEQUENCE READY",
    statusPrefix: "RECEIVERS",
    statusVerb: "CHARGED"
  });
}

function updateFinalReceivers(deltaSeconds) {
  finalReceiverIndex = updateOrderedReceivers(deltaSeconds, finalReceiverIndex, {
    stepVerb: "LOCKED",
    completeMessage: "ALL THREE RELAYS SYNCHRONIZED // ESCAPE ROUTE READY",
    statusPrefix: "RELAY ARRAY",
    statusVerb: "SYNCHRONIZED"
  });
}

function resetFinalSwitchSequence() {
  const previouslyActivated = finalSwitchIndex;
  finalSwitchIndex = 1;
  finalSequenceTimer = 0;
  finalReactorShutdown = false;
  resetSwitchSequence(previouslyActivated);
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
      setContextualHint(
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
          setPeriscopeHint(periscope.feedback);
        }
      }

      trainingExitDoor.targetOpen = finalReactorShutdown;
      if (finalReceiverIndex < activeReceivers.length) {
        const targetReceiver = activeReceivers[finalReceiverIndex];
        objective = `${finalReceiverIndex + 2}/8 // ALIGN THE BEAM TO ${targetReceiver.label}.`;
        setContextualHint(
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
          setContextualHint(`In range — press E to activate ${nextSwitch.label}.`);
        } else if (nearbySwitch) {
          setContextualHint(`Sequence active — proceed to ${nextSwitch.label}.`);
        } else {
          setContextualHint(
            finalSwitchIndex > 1
              ? `Reach ${nextSwitch.label} before the ${Math.ceil(finalSequenceTimer)} second window closes.`
              : `Relay grid synchronized — continue to ${nextSwitch.label}.`
          );
        }
      } else {
        objective = "8/8 // FINAL REACTOR SHUT DOWN. REACH THE ESCAPE AIRLOCK.";
        setContextualHint("Reactor flux is stable — evade the remaining sentries and reach the final airlock.");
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
          setPeriscopeHint(periscope.feedback);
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
        setContextualHint(
          `In range — press E to activate ${expectedSwitch.label}.`
        );
      } else if (nearbySwitch && expectedSwitch) {
        setContextualHint(`Sequence active — proceed to ${expectedSwitch.label}.`);
      } else if (reactorSwitchIndex < energySwitches.length) {
        setContextualHint(
          reactorSwitchIndex > 0
            ? `Reach ${energySwitches[reactorSwitchIndex].label} before the ${Math.ceil(reactorSequenceTimer)} second window closes.`
            : `Switch sequence: ${energySwitches.map((item) => item.label).join(" → ")}.`
        );
      } else {
        setContextualHint("Reactor shutdown confirmed — reach the exit at the east wall.");
      }
    } else {
      const targetReceiver = activeReceivers[reactorReceiverIndex];
      objective = `${reactorReceiverIndex + 1}/7 // ALIGN THE BEAM TO ${targetReceiver.label}.`;
      setContextualHint(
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
      setContextualHint(
        scanned
          ? "SCANNED — break line of sight behind marked cover."
          : `In range — press E to activate ${nearbySwitch.label}.`
      );
    } else if (scanned) {
      setContextualHint("SECURITY SCAN — use marked cover or the safe corridors.");
    } else if (trainingExitDoor.targetOpen) {
      setContextualHint("Both security gates are open — reach the exit at the east wall.");
    } else {
      setContextualHint("Stay out of the scan cones; marked cover blocks sentry sight.");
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
    periscope.feedback = periscope.enabled
      ? "OUT OF RANGE // APPROACH A SWITCH OR THE CORE"
      : "OUT OF RANGE // APPROACH A SWITCH";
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
  if (!door) {
    throw new Error(`Switch ${energySwitch.id} is missing its linked door.`);
  }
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

const renderer = window.createGameRenderer({
  context,
  WIDTH,
  HEIGHT,
  ROOM_WALL,
  getDoorPanelRect,
  getDoorForSwitch,
  isReceiverGateLocked,
  isReactorShutdown,
  isLaserActive,
  getLaserRectangle,
  normalizeAngle,
  getBeamEndpoint
});

function render(time) {
  renderer.render(
    {
      currentLevelId,
      activeScreen,
      reduceMotion,
      particlesEnabled,
      worldTime,
      player,
      periscope,
      obstacles,
      doors,
      energySwitches,
      activeReceivers,
      trainingLevel,
      trainingExitDoor,
      energyCells,
      collectionBursts,
      anodeHazards,
      laserZones,
      securitySentries,
      particles,
      reactorReceiverIndex,
      reactorSwitchIndex,
      reactorSequenceTimer,
      reactorShutdown,
      finalReceiverIndex,
      finalSwitchIndex,
      finalSequenceTimer,
      finalReactorShutdown
    },
    time
  );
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
    updateStatusBar();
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
retryLevelButton.addEventListener("click", restartCurrentLevel);
restartLevelButton.addEventListener("click", restartCurrentLevel);
if (hudToggleButton && playReadout) {
  hudToggleButton.addEventListener("click", () => {
    const collapsed = playReadout.classList.toggle("is-collapsed");
    hudToggleButton.setAttribute("aria-expanded", String(!collapsed));
    const iconSpan = hudToggleButton.querySelector("span[aria-hidden='true']");
    if (iconSpan) {
      iconSpan.textContent = collapsed ? "+" : "−";
    }
  });
}

document.getElementById("pause-button").addEventListener("click", pauseGame);
document.getElementById("resume-game-button").addEventListener("click", resumeGame);
document.getElementById("pause-restart-button").addEventListener("click", restartCurrentLevel);
document.getElementById("pause-menu-button").addEventListener("click", () => showScreen("menu"));
continueLevelButton.addEventListener("click", () => startLevel(currentLevelId + 1, true));

for (const button of document.querySelectorAll("[data-back-to-menu]")) {
  button.addEventListener("click", () => showScreen("menu"));
}

const particlesSetting = document.getElementById("particles-setting");
particlesSetting.checked = particlesEnabled;
particlesSetting.addEventListener("change", (event) => {
  particlesEnabled = event.currentTarget.checked;
  GameStorage.setItem("g1118.particles-enabled", particlesEnabled);
});

const motionSetting = document.getElementById("motion-setting");
motionSetting.checked = reduceMotion;
motionSetting.addEventListener("change", (event) => {
  reduceMotion = event.currentTarget.checked;
  GameStorage.setItem("g1118.reduce-motion", reduceMotion);
  document.body.classList.toggle("reduce-motion", reduceMotion);
});

const touchControlsSetting = document.getElementById("touch-controls-setting");
if (touchControlsSetting) {
  touchControlsSetting.checked = touchControlsEnabled;
  touchControlsSetting.addEventListener("change", (event) => {
    touchControlsEnabled = event.currentTarget.checked;
    GameStorage.setItem("g1118.touch-controls", touchControlsEnabled);
    document.body.classList.toggle("touch-controls-enabled", touchControlsEnabled);
  });
}

function bindHoldControl(button, targetSet, keyName) {
  const release = () => {
    targetSet.delete(keyName);
    button.classList.remove("is-pressed");
  };
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (activeScreen === "play" && !paused) {
      targetSet.add(keyName);
      button.classList.add("is-pressed");
    }
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", release);
}

for (const button of document.querySelectorAll("[data-touch-key]")) {
  bindHoldControl(button, pressedKeys, button.dataset.touchKey);
}
for (const button of document.querySelectorAll("[data-touch-rotate]")) {
  bindHoldControl(button, rotationKeys, button.dataset.touchRotate);
}
const touchInteractButton = document.getElementById("touch-interact-button");
if (touchInteractButton) {
  touchInteractButton.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (activeScreen === "play" && !paused) {
      interactWithNearbyTarget();
    }
  });
}

updateLevelSelectAvailability();
updateScoreDisplay();

// E toggles nearby interaction; arrows rotate while linked, and held movement keys remain smooth.
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" || (event.key.toLowerCase() === "p" && !event.repeat && activeScreen === "play")) {
    if (activeScreen === "play") {
      event.preventDefault();
      if (paused) {
        resumeGame();
      } else {
        pauseGame();
      }
      return;
    }
    if (activeScreen !== "menu" && event.key === "Escape") {
      showScreen("menu");
      return;
    }
  }

  if (event.key === "Shift") {
    fineAimActive = true;
  }

  if (activeScreen === "menu" && event.key === "Enter") {
    const focusedButton = event.target instanceof HTMLElement ? event.target.closest("button") : null;
    if (focusedButton && focusedButton.id !== "play-button") {
      return;
    }
    event.preventDefault();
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
  if (event.key === "Shift") {
    fineAimActive = false;
  }
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  pressedKeys.delete(key);
  rotationKeys.delete(key);
});

window.addEventListener("blur", () => {
  pressedKeys.clear();
  rotationKeys.clear();
  fineAimActive = false;
  for (const button of document.querySelectorAll(".touch-button.is-pressed")) {
    button.classList.remove("is-pressed");
  }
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
