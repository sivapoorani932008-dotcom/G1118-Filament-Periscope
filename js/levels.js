/**
 * Sector definitions and level layouts for G1118: Filament Periscope.
 * Each layout defines obstacles, sliding bulkhead doors, energy switches,
 * optical receivers, hazards, patrolling sentries, collectible cells, and periscope state.
 */
(function initGameLevels(globalScope) {
  const WIDTH = 1280;
  const HEIGHT = 720;
  const ROOM_WALL = 34;
  const ENERGY_CELL_POINTS = 100;

  /**
   * Deep-copies an array of level entities, cloning nested patrolPoints arrays.
   * @param {Array<Object>} entities
   * @returns {Array<Object>}
   */
  function copyEntities(entities) {
    return entities.map((entity) => ({
      ...entity,
      ...(entity.patrolPoints
        ? { patrolPoints: entity.patrolPoints.map((point) => ({ ...point })) }
        : {})
    }));
  }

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

  const levelOneLayout = {
    obstacles: [
      { x: 244, y: 150, width: 156, height: 78, label: "CRYO STORAGE", kind: "cabinet" },
      { x: 880, y: 150, width: 156, height: 78, label: "SPECTRAL LAB", kind: "cabinet" },
      { x: 276, y: 445, width: 160, height: 64, label: "ANALYSIS", kind: "console" },
      { x: 844, y: 445, width: 160, height: 64, label: "CONTAINMENT", kind: "console" },
      { x: 542, y: 250, width: 196, height: 128, label: "FILAMENT CORE", kind: "core" },
      { x: 480, y: 525, width: 112, height: 48, label: "SPECIMEN PLATFORM", kind: "platform" },
      { x: 688, y: 525, width: 112, height: 48, label: "SPECIMEN PLATFORM", kind: "platform" },
      { x: 98, y: 342, width: 106, height: 78, label: "POWER CELL", kind: "tube" },
      { x: 1076, y: 342, width: 106, height: 78, label: "POWER CELL", kind: "tube" }
    ],
    doors: [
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
    ],
    switches: [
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
    ],
    receiver: {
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
    },
    training: {
      spawnX: WIDTH / 2,
      spawnY: 610,
      exitX: 1190,
      exitY: 360,
      exitRange: 34,
      completed: false
    },
    anodes: [
      { id: "west-anode", x: 320, y: 344, width: 48, height: 64, damage: 24, label: "ANODE // OVERHEAT" },
      { id: "east-anode", x: 936, y: 344, width: 48, height: 64, damage: 24, label: "ANODE // OVERHEAT" }
    ],
    lasers: [
      { id: "west-laser", x: 64, y: 302, width: 328, height: 8, period: 5.4, activeDuration: 3.2, phase: 0, damage: 20, label: "LASER LANE // W-03" },
      { id: "east-laser", x: 888, y: 302, width: 328, height: 8, period: 5.4, activeDuration: 3.2, phase: 2.7, damage: 20, label: "LASER LANE // E-04" }
    ],
    sentries: [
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
    ],
    energyCells: [
      { id: "training-cell-a", x: 350, y: 610, radius: 13, points: ENERGY_CELL_POINTS },
      { id: "training-cell-b", x: 640, y: 430, radius: 13, points: ENERGY_CELL_POINTS },
      { id: "training-cell-c", x: 1010, y: 610, radius: 13, points: ENERGY_CELL_POINTS }
    ],
    periscope: { x: 640, y: 314, enabled: true }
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

  globalScope.GameLevels = Object.freeze({
    WIDTH,
    HEIGHT,
    ROOM_WALL,
    ENERGY_CELL_POINTS,
    copyEntities,
    levelDefinitions,
    levelLayouts
  });
})(window);
