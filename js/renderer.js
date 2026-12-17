/**
 * Canvas 2D rendering engine for G1118: Filament Periscope.
 * Draws the research facility, dynamic bulkheads, switches, hazards,
 * security sentries, filament beam optics, and animated explorer character.
 */
(function initGameRenderer(globalScope) {
  /**
   * Draws a rounded rectangle path with fallback for contexts without roundRect().
   */
  function drawRoundRectPath(ctx, x, y, width, height, radius) {
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(x, y, width, height, radius);
      return;
    }
    const r = Math.min(radius, width / 2, height / 2);
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function createGameRenderer(deps) {
    const {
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
    } = deps;

    let cachedLevelId = null;
    let staticLayerCanvas = null;
    let staticLayerContext = null;

    function drawFloorAndCorridors(targetContext, state) {
      const securityZone = state.currentLevelId === 3;
      const reactorZone = state.currentLevelId === 4;
      const finalEscapeZone = state.currentLevelId === 5;
      const floor = targetContext.createLinearGradient(0, ROOM_WALL, 0, HEIGHT - ROOM_WALL);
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
      targetContext.fillStyle = floor;
      targetContext.fillRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);

      targetContext.save();
      targetContext.beginPath();
      targetContext.rect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);
      targetContext.clip();

      const verticalCorridor = targetContext.createLinearGradient(384, 0, 896, 0);
      verticalCorridor.addColorStop(0, "rgba(38, 101, 135, 0.015)");
      verticalCorridor.addColorStop(0.18, "rgba(48, 132, 164, 0.08)");
      verticalCorridor.addColorStop(0.5, "rgba(40, 102, 143, 0.11)");
      verticalCorridor.addColorStop(0.82, "rgba(48, 132, 164, 0.08)");
      verticalCorridor.addColorStop(1, "rgba(38, 101, 135, 0.015)");
      targetContext.fillStyle = verticalCorridor;
      targetContext.fillRect(384, ROOM_WALL, 512, HEIGHT - ROOM_WALL * 2);
      targetContext.fillStyle = finalEscapeZone
        ? "rgba(135, 80, 155, 0.065)"
        : reactorZone
          ? "rgba(194, 87, 47, 0.055)"
          : securityZone
            ? "rgba(58, 119, 90, 0.045)"
            : "rgba(74, 124, 166, 0.055)";
      targetContext.fillRect(ROOM_WALL, 290, WIDTH - ROOM_WALL * 2, 150);

      // Floor tiles and lane markings give the player clear spatial reference.
      targetContext.strokeStyle = finalEscapeZone
        ? "rgba(158, 133, 209, 0.065)"
        : reactorZone
          ? "rgba(219, 133, 84, 0.055)"
          : securityZone
            ? "rgba(97, 158, 133, 0.055)"
            : "rgba(115, 163, 193, 0.075)";
      targetContext.lineWidth = 1;
      for (let x = 80; x < WIDTH; x += 80) {
        targetContext.beginPath();
        targetContext.moveTo(x, ROOM_WALL);
        targetContext.lineTo(x, HEIGHT - ROOM_WALL);
        targetContext.stroke();
      }
      for (let y = 80; y < HEIGHT; y += 64) {
        targetContext.beginPath();
        targetContext.moveTo(ROOM_WALL, y);
        targetContext.lineTo(WIDTH - ROOM_WALL, y);
        targetContext.stroke();
      }

      targetContext.setLineDash([9, 12]);
      targetContext.strokeStyle = finalEscapeZone
        ? "rgba(212, 128, 232, 0.15)"
        : reactorZone
          ? "rgba(255, 171, 105, 0.13)"
          : securityZone
            ? "rgba(109, 217, 171, 0.11)"
            : "rgba(107, 195, 217, 0.16)";
      targetContext.beginPath();
      targetContext.moveTo(414, ROOM_WALL + 8);
      targetContext.lineTo(414, HEIGHT - ROOM_WALL - 8);
      targetContext.moveTo(866, ROOM_WALL + 8);
      targetContext.lineTo(866, HEIGHT - ROOM_WALL - 8);
      targetContext.moveTo(ROOM_WALL + 8, 282);
      targetContext.lineTo(WIDTH - ROOM_WALL - 8, 282);
      targetContext.moveTo(ROOM_WALL + 8, 438);
      targetContext.lineTo(WIDTH - ROOM_WALL - 8, 438);
      targetContext.stroke();
      targetContext.setLineDash([]);

      targetContext.fillStyle = finalEscapeZone
        ? "rgba(202, 174, 241, 0.55)"
        : reactorZone
          ? "rgba(255, 177, 115, 0.4)"
          : securityZone
            ? "rgba(111, 190, 151, 0.36)"
            : "rgba(150, 203, 222, 0.3)";
      targetContext.font = "9px Consolas, monospace";
      targetContext.textAlign = "left";
      targetContext.fillText(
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
      targetContext.fillText(
        finalEscapeZone ? "SECURITY HUB" : reactorZone ? "COOLANT WING" : securityZone ? "PATROL WING" : "WEST LAB",
        72,
        320
      );
      targetContext.fillText(
        finalEscapeZone ? "AIRLOCK WING" : reactorZone ? "CONTAINMENT WING" : securityZone ? "SENTRY WING" : "EAST LAB",
        1090,
        320
      );
      targetContext.restore();
    }

    function drawSecurityFloorGuides(targetContext) {
      targetContext.save();
      targetContext.fillStyle = "rgba(2, 8, 11, 0.24)";
      targetContext.fillRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);

      for (const [y, height] of [[82, 58], [580, 76]]) {
        const corridor = targetContext.createLinearGradient(0, y, 0, y + height);
        corridor.addColorStop(0, "rgba(73, 230, 163, 0.015)");
        corridor.addColorStop(0.5, "rgba(73, 230, 163, 0.095)");
        corridor.addColorStop(1, "rgba(73, 230, 163, 0.015)");
        targetContext.fillStyle = corridor;
        targetContext.fillRect(ROOM_WALL, y, WIDTH - ROOM_WALL * 2, height);
        targetContext.strokeStyle = "rgba(94, 243, 174, 0.22)";
        targetContext.setLineDash([12, 14]);
        targetContext.strokeRect(ROOM_WALL + 12, y + 8, WIDTH - ROOM_WALL * 2 - 24, height - 16);
      }
      targetContext.setLineDash([]);
      targetContext.fillStyle = "rgba(112, 244, 179, 0.58)";
      targetContext.font = "9px Consolas, monospace";
      targetContext.textAlign = "left";
      targetContext.fillText("SAFE ROUTE // SHADOW CORRIDOR", 62, 626);
      targetContext.textAlign = "right";
      targetContext.fillText("SAFE ROUTE // SERVICE WALK", WIDTH - 62, 116);
      targetContext.restore();
    }

    function drawReactorFloorGuides(targetContext) {
      targetContext.save();
      targetContext.fillStyle = "rgba(6, 6, 8, 0.18)";
      targetContext.fillRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);
      targetContext.strokeStyle = "rgba(255, 133, 73, 0.18)";
      targetContext.lineWidth = 2;
      for (const radius of [108, 146, 190]) {
        targetContext.beginPath();
        targetContext.arc(640, 314, radius, 0, Math.PI * 2);
        targetContext.stroke();
      }
      targetContext.strokeStyle = "rgba(255, 189, 121, 0.24)";
      targetContext.setLineDash([14, 12]);
      targetContext.strokeRect(54, 574, WIDTH - 108, 78);
      targetContext.setLineDash([]);
      targetContext.fillStyle = "rgba(255, 188, 130, 0.62)";
      targetContext.font = "9px Consolas, monospace";
      targetContext.textAlign = "left";
      targetContext.fillText("HOT ZONE // KEEP CLEAR OF GLASS ANODES", 66, 600);
      targetContext.fillStyle = "rgba(173, 220, 226, 0.46)";
      targetContext.textAlign = "right";
      targetContext.fillText("SERVICE CATWALK // SWITCH ROUTE", WIDTH - 66, 638);
      targetContext.restore();
    }

    function drawFinalEscapeFloorGuides(targetContext) {
      targetContext.save();
      targetContext.fillStyle = "rgba(5, 6, 15, 0.22)";
      targetContext.fillRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);
      targetContext.strokeStyle = "rgba(197, 126, 238, 0.14)";
      targetContext.lineWidth = 2;
      for (const radius of [92, 130, 174]) {
        targetContext.beginPath();
        targetContext.arc(640, 314, radius, 0, Math.PI * 2);
        targetContext.stroke();
      }
      targetContext.setLineDash([12, 12]);
      targetContext.strokeStyle = "rgba(111, 226, 238, 0.24)";
      for (const x of [400, 850, 1060]) {
        targetContext.beginPath();
        targetContext.moveTo(x, ROOM_WALL + 12);
        targetContext.lineTo(x, HEIGHT - ROOM_WALL - 12);
        targetContext.stroke();
      }
      targetContext.setLineDash([]);
      targetContext.fillStyle = "rgba(163, 222, 239, 0.62)";
      targetContext.font = "9px Consolas, monospace";
      targetContext.textAlign = "left";
      targetContext.fillText("FINAL RELAY ARRAY // F-05", 438, 64);
      targetContext.fillStyle = "rgba(255, 178, 127, 0.62)";
      targetContext.fillText("SECURITY HUB", 66, 320);
      targetContext.textAlign = "right";
      targetContext.fillText("ESCAPE AIRLOCK", WIDTH - 66, 320);
      targetContext.restore();
    }

    function drawRoomWalls(targetContext, state) {
      const reactorZone = state.currentLevelId === 4;
      const finalEscapeZone = state.currentLevelId === 5;
      const wall = targetContext.createLinearGradient(0, 0, WIDTH, HEIGHT);
      wall.addColorStop(0, finalEscapeZone ? "#302840" : reactorZone ? "#3d2c2b" : "#26394e");
      wall.addColorStop(0.5, finalEscapeZone ? "#151c30" : reactorZone ? "#211a20" : "#15243a");
      wall.addColorStop(1, finalEscapeZone ? "#3a253c" : reactorZone ? "#493027" : "#302747");
      targetContext.fillStyle = wall;
      targetContext.fillRect(0, 0, WIDTH, ROOM_WALL);
      targetContext.fillRect(0, HEIGHT - ROOM_WALL, WIDTH, ROOM_WALL);
      targetContext.fillRect(0, 0, ROOM_WALL, HEIGHT);
      targetContext.fillRect(WIDTH - ROOM_WALL, 0, ROOM_WALL, HEIGHT);

      targetContext.strokeStyle = "rgba(128, 218, 232, 0.45)";
      targetContext.lineWidth = 2;
      targetContext.strokeRect(ROOM_WALL, ROOM_WALL, WIDTH - ROOM_WALL * 2, HEIGHT - ROOM_WALL * 2);
      targetContext.strokeStyle = "rgba(133, 152, 200, 0.24)";
      targetContext.lineWidth = 1;
      targetContext.strokeRect(8, 8, WIDTH - 16, HEIGHT - 16);

      // Reinforced wall panels and observation windows.
      for (let index = 0; index < 6; index += 1) {
        const panelX = 90 + index * 220;
        targetContext.fillStyle = index % 2 === 0 ? "rgba(68, 153, 185, 0.17)" : "rgba(140, 103, 207, 0.17)";
        targetContext.fillRect(panelX, 5, 144, 24);
        targetContext.fillStyle = "rgba(7, 15, 28, 0.74)";
        targetContext.fillRect(panelX + 4, 8, 136, 18);
        targetContext.fillStyle = index % 2 === 0 ? "rgba(94, 226, 238, 0.7)" : "rgba(185, 140, 255, 0.7)";
        targetContext.fillRect(panelX + 8, 12, 3, 10);
        targetContext.fillStyle = "rgba(150, 191, 212, 0.14)";
        targetContext.fillRect(panelX + 18, 12, 82, 2);
      }

      for (let y = 92; y < HEIGHT - 92; y += 112) {
        targetContext.fillStyle = "rgba(6, 14, 27, 0.62)";
        targetContext.fillRect(5, y, 23, 64);
        targetContext.fillRect(WIDTH - 28, y, 23, 64);
        targetContext.fillStyle = "rgba(98, 212, 229, 0.18)";
        targetContext.fillRect(10, y + 8, 3, 48);
        targetContext.fillStyle = "rgba(177, 130, 255, 0.18)";
        targetContext.fillRect(WIDTH - 13, y + 8, 3, 48);
      }

      // Top access hatch with segmented warning lights.
      targetContext.fillStyle = "#0a1424";
      targetContext.fillRect(548, 3, 184, 29);
      targetContext.strokeStyle = "rgba(108, 216, 229, 0.52)";
      targetContext.strokeRect(552, 6, 176, 23);
      for (let index = 0; index < 8; index += 1) {
        targetContext.fillStyle = index % 2 === 0 ? "rgba(108, 226, 228, 0.7)" : "rgba(174, 122, 255, 0.7)";
        targetContext.fillRect(568 + index * 20, 11, 8, 3);
      }
    }

    function drawStaticBackdrop(targetContext, state) {
      const securityZone = state.currentLevelId === 3;
      const reactorZone = state.currentLevelId === 4;
      const finalEscapeZone = state.currentLevelId === 5;
      const background = targetContext.createLinearGradient(0, 0, WIDTH, HEIGHT);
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
      targetContext.fillStyle = background;
      targetContext.fillRect(0, 0, WIDTH, HEIGHT);

      const roomGlow = targetContext.createRadialGradient(640, 360, 40, 640, 360, 720);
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
      targetContext.fillStyle = roomGlow;
      targetContext.fillRect(0, 0, WIDTH, HEIGHT);

      drawFloorAndCorridors(targetContext, state);
      if (securityZone) {
        drawSecurityFloorGuides(targetContext);
      } else if (reactorZone) {
        drawReactorFloorGuides(targetContext);
      } else if (finalEscapeZone) {
        drawFinalEscapeFloorGuides(targetContext);
      }
      drawRoomWalls(targetContext, state);
    }

    function getStaticBackdropCanvas(state) {
      if (!staticLayerCanvas && typeof document !== "undefined") {
        staticLayerCanvas = document.createElement("canvas");
        staticLayerCanvas.width = WIDTH;
        staticLayerCanvas.height = HEIGHT;
        staticLayerContext = staticLayerCanvas.getContext("2d");
      }
      if (!staticLayerContext) {
        return null;
      }
      if (cachedLevelId !== state.currentLevelId) {
        staticLayerContext.clearRect(0, 0, WIDTH, HEIGHT);
        drawStaticBackdrop(staticLayerContext, state);
        cachedLevelId = state.currentLevelId;
      }
      return staticLayerCanvas;
    }

    function drawEnergyConduits(state, time) {
      const reactorZone = state.currentLevelId === 4;
      const finalEscapeZone = state.currentLevelId === 5;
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

        const pulse = state.reduceMotion ? 0.5 : (time * 0.00015) % 1;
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

    function drawAmbientEffects(state, time) {
      if (!state.reduceMotion) {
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

      if (!state.particlesEnabled) {
        return;
      }

      for (const particle of state.particles) {
        const drift = state.reduceMotion ? 0 : time * particle.speed;
        const y = ROOM_WALL + ((particle.y + drift) % (HEIGHT - ROOM_WALL * 2));
        const shimmer = state.reduceMotion ? 0.65 : 0.4 + (Math.sin(time * 0.002 + particle.phase) + 1) * 0.2;
        context.fillStyle = particle.purple
          ? `rgba(183, 142, 255, ${shimmer})`
          : `rgba(119, 229, 239, ${shimmer})`;
        context.beginPath();
        context.arc(particle.x, y, particle.radius, 0, Math.PI * 2);
        context.fill();
      }
    }

    function drawEquipment(state, time) {
      const reactorStable = isReactorShutdown();
      for (const obstacle of state.obstacles) {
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
        drawRoundRectPath(context, x - 6, y + 7, width + 12, height + 8, 8);
        context.fill();

        context.fillStyle = "rgba(8, 18, 33, 0.98)";
        context.strokeStyle = "rgba(100, 197, 218, 0.54)";
        context.lineWidth = 2;
        context.beginPath();
        drawRoundRectPath(context, x, y, width, height, 7);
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
          context.shadowBlur = state.reduceMotion ? 4 : 15;
          context.beginPath();
          context.arc(centerX, centerY, 23 + (state.reduceMotion ? 0 : Math.sin(time * 0.006) * 2), 0, Math.PI * 2);
          context.fill();
          context.shadowBlur = 0;
          context.fillStyle = "#ffe4bb";
          context.font = "8px Consolas, monospace";
          context.textAlign = "center";
          context.fillText(reactorStable ? "CORE // STABLE" : "CORE // CRITICAL", centerX, y + height - 14);
        } else if (obstacle.kind === "core") {
          const centerX = x + width / 2;
          const centerY = y + height / 2 - 2;
          const filamentPulse = state.reduceMotion ? 0.5 : 0.5 + Math.sin(time * 0.006) * 0.5;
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
          context.shadowBlur = state.reduceMotion ? 5 : 10 + filamentPulse * 8;
          context.beginPath();
          context.ellipse(
            centerX,
            centerY,
            7 + filamentPulse * 2,
            22,
            state.reduceMotion ? 0 : time * 0.00055,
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
            state.reduceMotion ? Math.PI / 2 : -time * 0.00055,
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
            context.shadowBlur = state.reduceMotion ? 4 : 9;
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
          context.shadowBlur = state.reduceMotion ? 3 : 8;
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

    function drawDoors(state, time) {
      for (const door of state.doors) {
        const panel = getDoorPanelRect(door);
        const accent = door.targetOpen ? "#6df3e8" : "#b18cff";
        const pulse = state.reduceMotion ? 0.65 : 0.4 + (Math.sin(time * 0.004) + 1) * 0.18;

        context.fillStyle = "rgba(4, 10, 21, 0.96)";
        context.strokeStyle = "rgba(103, 163, 193, 0.65)";
        context.lineWidth = 2;
        context.beginPath();
        drawRoundRectPath(context, door.x - 8, door.y - 8, door.width + 16, door.height + 16, 5);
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
        drawRoundRectPath(context, panel.x, panel.y, panel.width, panel.height, 3);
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
          const sweep = state.reduceMotion ? 0.5 : (time * 0.00022) % 1;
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

    function drawEnergySwitches(state, time) {
      for (const energySwitch of state.energySwitches) {
        const { x, y, color, active, label } = energySwitch;
        const door = getDoorForSwitch(energySwitch);
        const isNearby = state.activeScreen === "play" &&
          Math.hypot(state.player.x - x, state.player.y - y) <= energySwitch.range;
        const pulse = state.reduceMotion ? 0.7 : 0.48 + (Math.sin(time * 0.005 + x) + 1) * 0.24;

        context.fillStyle = "rgba(4, 12, 24, 0.94)";
        context.strokeStyle = active ? color : "rgba(109, 162, 191, 0.56)";
        context.lineWidth = 1.5;
        context.shadowColor = color;
        context.shadowBlur = active ? 16 : 4;
        context.beginPath();
        drawRoundRectPath(context, x - 42, y - 28, 84, 56, 6);
        context.fill();
        context.stroke();
        context.shadowBlur = 0;

        context.fillStyle = "rgba(26, 48, 69, 0.9)";
        context.beginPath();
        drawRoundRectPath(context, x - 12, y - 19, 24, 27, 8);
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
        const linkLabel = door ? door.linkId : "NONE";
        context.fillText(`LINK ${linkLabel}`, x, y + 26);

        if (isNearby) {
          const isLockedEastGate = isReceiverGateLocked(energySwitch);
          const isUnderSecurityScan = (state.currentLevelId === 3 || state.currentLevelId === 5) &&
            state.securitySentries.some((sentry) => sentry.detecting);
          const nextReactorSwitch = state.energySwitches[state.reactorSwitchIndex];
          const reactorAction = state.reactorReceiverIndex < state.activeReceivers.length
            ? `LOCKED // CHARGE ${state.activeReceivers[state.reactorReceiverIndex].label.replace("RECEIVER // ", "")}`
            : state.reactorShutdown
              ? "REACTOR // SHUT DOWN"
              : energySwitch === nextReactorSwitch
                ? `E // ACTIVATE${state.reactorSwitchIndex > 0 ? ` // ${Math.ceil(state.reactorSequenceTimer)}S` : ""}`
                : `ORDER // ${nextReactorSwitch ? nextReactorSwitch.label : "COMPLETE"}`;
          const nextFinalSwitch = state.energySwitches[state.finalSwitchIndex];
          const finalAction = state.finalReactorShutdown
            ? "REACTOR // SHUT DOWN"
            : state.finalSwitchIndex === 1 && state.finalReceiverIndex < state.activeReceivers.length
              ? `LOCKED // SYNC ${state.activeReceivers[state.finalReceiverIndex].label.replace("RECEIVER // ", "")}`
              : energySwitch === nextFinalSwitch
                ? `E // ACTIVATE${state.finalSwitchIndex > 1 ? ` // ${Math.ceil(state.finalSequenceTimer)}S` : ""}`
                : `ORDER // ${nextFinalSwitch ? nextFinalSwitch.label : "COMPLETE"}`;
          const action = isUnderSecurityScan
            ? "SCAN // HIDE IN COVER"
            : state.currentLevelId === 5
              ? finalAction
              : state.currentLevelId === 4
                ? reactorAction
                : isLockedEastGate
                  ? `LOCKED // CHARGE R-0${state.currentLevelId}`
                  : active ? "E // CLOSE" : "E // ACTIVATE";
          const prompt = `${action} ${label}`;
          context.font = "9px Consolas, monospace";
          const promptWidth = context.measureText(prompt).width + 18;
          const promptY = state.currentLevelId === 5 && energySwitch.id === "security-override"
            ? y + 34
            : y - 57;
          context.fillStyle = "rgba(5, 14, 27, 0.95)";
          context.strokeStyle = color;
          context.lineWidth = 1;
          context.beginPath();
          drawRoundRectPath(context, x - promptWidth / 2, promptY, promptWidth, 21, 4);
          context.fill();
          context.stroke();
          context.fillStyle = "#e4faff";
          context.font = "9px Consolas, monospace";
          context.fillText(prompt, x, promptY + 14);
        }
      }
    }

    function drawTrainingExitMarker(state, time) {
      const isOpen = state.trainingExitDoor.openAmount >= 0.97;
      const color = isOpen ? "#7df6e4" : "#ffad78";
      const pulse = state.reduceMotion ? 0.65 : 0.48 + (Math.sin(time * 0.006) + 1) * 0.2;

      context.save();
      context.strokeStyle = color;
      context.fillStyle = isOpen ? "rgba(70, 235, 206, 0.12)" : "rgba(255, 142, 93, 0.1)";
      context.shadowColor = color;
      context.shadowBlur = 12;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(state.trainingLevel.exitX, state.trainingLevel.exitY, 17, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      context.globalAlpha = pulse;
      context.beginPath();
      context.arc(state.trainingLevel.exitX, state.trainingLevel.exitY, 24, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;
      context.shadowBlur = 0;
      context.fillStyle = color;
      context.font = "8px Consolas, monospace";
      context.textAlign = "center";
      context.fillText(`EXIT // ${isOpen ? "OPEN" : "SEALED"}`, state.trainingLevel.exitX, state.trainingLevel.exitY + 36);
      context.restore();
    }

    function drawTrainingReceiver(state, receiver, time) {
      if (!receiver.enabled) {
        return;
      }
      const centerX = receiver.x + receiver.width / 2;
      const centerY = receiver.y + receiver.height / 2;
      const lit = receiver.illuminated || receiver.charged;
      const isNextReactorReceiver = (state.currentLevelId === 4 &&
        state.activeReceivers[state.reactorReceiverIndex] === receiver) ||
        (state.currentLevelId === 5 && state.finalSwitchIndex === 1 &&
          state.activeReceivers[state.finalReceiverIndex] === receiver);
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
      drawRoundRectPath(context, receiver.x, receiver.y, receiver.width, receiver.height, 5);
      context.fill();
      context.stroke();
      context.shadowBlur = 0;

      context.fillStyle = lit ? "rgba(134, 255, 231, 0.9)" : "rgba(62, 115, 145, 0.9)";
      context.beginPath();
      context.arc(centerX, centerY, 5 + (lit && !state.reduceMotion ? Math.sin(time * 0.01) * 1.5 : 0), 0, Math.PI * 2);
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

    function drawHazards(state, time) {
      const reactorStable = isReactorShutdown();
      for (const zone of state.laserZones) {
        const zoneStable = reactorStable && (state.currentLevelId === 4 || zone.reactorLinked);
        const active = isLaserActive(zone, time);
        const { x, y, width, height } = getLaserRectangle(zone, time);
        const { label } = zone;
        const color = zoneStable ? "#73e9c2" : active ? "#ff5975" : "#f2b85c";
        const pulse = state.reduceMotion ? 0.65 : 0.42 + (Math.sin(time * 0.008) + 1) * 0.18;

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
          drawRoundRectPath(context, emitterX, y - 7, 12, height + 14, 3);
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

      for (const anode of state.anodeHazards) {
        const { x, y, width, height, label } = anode;
        const pulse = state.reduceMotion ? 0.65 : 0.42 + (Math.sin(time * 0.006 + x) + 1) * 0.2;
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
        drawRoundRectPath(context, x + 11, y + 4, width - 22, height - 8, 9);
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

    function drawSecuritySentries(state, time) {
      for (const sentry of state.securitySentries) {
        const { x, y, heading, detectionRange, fieldOfView, detecting } = sentry;
        const coneColor = detecting ? "rgba(255, 66, 94, 0.19)" : "rgba(180, 119, 255, 0.085)";
        const coneStroke = detecting ? "rgba(255, 91, 116, 0.62)" : "rgba(176, 132, 255, 0.25)";
        const hover = state.reduceMotion ? 0 : Math.sin(time * 0.006 + x) * 1.2;
        const pulse = state.reduceMotion ? 0.7 : 0.55 + (Math.sin(time * 0.009 + x) + 1) * 0.18;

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
        drawRoundRectPath(context, -18, -12, 36, 24, 7);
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
        context.rotate(state.reduceMotion ? 0 : Math.sin(time * 0.003 + x) * 0.45);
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

    function drawCollectionBursts(state) {
      if (state.collectionBursts.length === 0) {
        return;
      }

      context.save();
      context.globalCompositeOperation = "lighter";
      context.lineWidth = 1.5;
      for (const burst of state.collectionBursts) {
        const progress = state.reduceMotion ? 0.3 : burst.age / 0.55;
        const alpha = state.reduceMotion ? 0.55 : 1 - progress;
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
          const angle = particle * Math.PI / 4 + (state.reduceMotion ? 0 : progress * 1.4);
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

    function drawEnergyCells(state, time) {
      for (const cell of state.energyCells) {
        if (cell.collected) {
          continue;
        }

        const pulse = state.reduceMotion ? 1 : 0.82 + Math.sin(time * 0.006 + cell.x) * 0.12;
        context.save();
        context.translate(cell.x, cell.y);
        context.rotate(state.reduceMotion ? Math.PI / 4 : time * 0.0012 + Math.PI / 4);
        context.globalAlpha = pulse;
        context.shadowColor = "#75f6e2";
        context.shadowBlur = 16;
        context.fillStyle = "rgba(54, 222, 201, 0.26)";
        context.strokeStyle = "#83ffe8";
        context.lineWidth = 2;
        context.beginPath();
        drawRoundRectPath(context, -9, -9, 18, 18, 3);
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

    function drawBeamParticles(state, startX, startY, endX, endY, time) {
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
        const progress = state.reduceMotion
          ? (index + 0.5) / 6
          : (time * (0.00018 + index * 0.000012) + index * 0.173) % 1;
        const flutter = state.reduceMotion ? 0 : Math.sin(time * 0.008 + index * 2.7) * 2.5;
        const x = startX + distanceX * progress + perpendicularX * flutter;
        const y = startY + distanceY * progress + perpendicularY * flutter;
        const radius = (index % 2 === 0 ? 2 : 1.2) *
          (state.reduceMotion ? 0.9 : 0.8 + (Math.sin(time * 0.01 + index) + 1) * 0.15);

        context.globalAlpha = state.reduceMotion ? 0.9 : 0.72 + (Math.sin(time * 0.009 + index) + 1) * 0.14;
        context.fillStyle = index % 3 === 0 ? "#f5ffff" : "rgba(134, 241, 255, 0.9)";
        context.shadowColor = "#6ae9ff";
        context.shadowBlur = 5;
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();

        if (index % 2 === 0) {
          const sparkLength = 4 + (index % 3) * 2;
          const drift = state.reduceMotion ? 0 : Math.sin(time * 0.006 + index * 2.4) * 2.5;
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

    function drawEnergyBeam(state, startX, startY, endX, endY, time) {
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

      drawBeamParticles(state, startX, startY, endX, endY, time);
    }

    function drawBeamImpact(state, x, y, time, hitType) {
      const pulse = state.reduceMotion ? 0.5 : (time * 0.004) % 1;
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
        const angle = index * Math.PI / 4 + (state.reduceMotion ? 0 : time * 0.0015);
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

    function drawMirrorImpact(state, time) {
      const { periscope } = state;
      const pulse = state.reduceMotion ? 0.5 : (time * 0.006) % 1;
      context.save();
      context.globalCompositeOperation = "lighter";
      context.fillStyle = "#f4ffff";
      context.shadowColor = "#83f3ff";
      context.shadowBlur = 18;
      context.beginPath();
      context.arc(periscope.x, periscope.y, 3 + pulse * 2, 0, Math.PI * 2);
      context.fill();
      for (let index = 0; index < 4; index += 1) {
        const angle = index * Math.PI / 2 + (state.reduceMotion ? 0 : time * 0.003);
        context.strokeStyle = "rgba(199, 255, 255, 0.9)";
        context.lineWidth = 1.2;
        context.beginPath();
        context.moveTo(periscope.x + Math.cos(angle) * 8, periscope.y + Math.sin(angle) * 8);
        context.lineTo(periscope.x + Math.cos(angle) * (12 + pulse * 3), periscope.y + Math.sin(angle) * (12 + pulse * 3));
        context.stroke();
      }
      context.restore();
    }

    function drawPeriscope(state, time) {
      const { periscope } = state;
      if (!periscope.enabled) {
        return;
      }
      const outputAngle = normalizeAngle(periscope.mirrorAngle * 2);
      let beamEnd = null;

      if (periscope.active) {
        beamEnd = getBeamEndpoint(outputAngle);
        drawEnergyBeam(state, periscope.x - 76, periscope.y, periscope.x, periscope.y, time);
        drawEnergyBeam(state, periscope.x, periscope.y, beamEnd.x, beamEnd.y, time);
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
      drawRoundRectPath(context, periscope.x - 88, periscope.y - 13, 22, 26, 4);
      context.fill();
      context.stroke();
      context.fillStyle = periscope.active ? "#c8ffff" : "#4e9bb7";
      context.shadowColor = "#55dfff";
      context.shadowBlur = periscope.active ? 14 : 5;
      context.fillRect(periscope.x - 70, periscope.y - 4, 7, 8);
      context.shadowBlur = 0;

      if (periscope.active) {
        drawMirrorImpact(state, time);
        if (beamEnd.hitType !== "range") {
          drawBeamImpact(state, beamEnd.x, beamEnd.y, time, beamEnd.hitType);
        }
      }

      if (state.activeScreen === "play" && (periscope.nearby || periscope.active)) {
        const label = periscope.active ? "LINK ACTIVE // ARROWS ROTATE" : "E // ENGAGE PERISCOPE";
        context.font = "10px Consolas, monospace";
        const labelWidth = context.measureText(label).width + 22;
        const labelX = periscope.x - labelWidth / 2;
        const labelY = periscope.y - 57;
        context.fillStyle = "rgba(5, 14, 27, 0.94)";
        context.strokeStyle = periscope.active ? "rgba(109, 245, 236, 0.85)" : "rgba(100, 196, 224, 0.58)";
        context.beginPath();
        drawRoundRectPath(context, labelX, labelY, labelWidth, 24, 5);
        context.fill();
        context.stroke();
        context.fillStyle = periscope.active ? "#91fff3" : "#c2e9f4";
        context.textAlign = "center";
        context.fillText(label, periscope.x, labelY + 16);
      }

      if (periscope.active && state.activeScreen === "play") {
        const mirrorDegrees = Math.round(normalizeAngle(periscope.mirrorAngle) * 180 / Math.PI);
        const beamDegrees = Math.round(outputAngle * 180 / Math.PI);
        const contact = beamEnd.hitObject ? beamEnd.hitObject.label : beamEnd.hitType.toUpperCase();
        const panelX = state.currentLevelId === 4 || state.currentLevelId === 5 ? WIDTH - 308 : 28;
        context.fillStyle = "rgba(5, 13, 28, 0.9)";
        context.strokeStyle = "rgba(111, 226, 238, 0.42)";
        context.beginPath();
        drawRoundRectPath(context, panelX, 52, 280, 78, 6);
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

      if (periscope.feedbackTimer > 0 && state.activeScreen === "play") {
        context.fillStyle = "rgba(205, 231, 242, 0.92)";
        context.font = "11px Consolas, monospace";
        context.textAlign = "center";
        context.fillText(periscope.feedback, WIDTH / 2, HEIGHT - 44);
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

    function drawPlayer(state) {
      const { player, reduceMotion, worldTime } = state;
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
      drawRoundRectPath(context, -8, -1, 16, 21, 5);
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
      drawRoundRectPath(context, -8, -8, 16, 23, 6);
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

    function drawLaboratory(state, time) {
      const staticCanvas = getStaticBackdropCanvas(state);
      if (staticCanvas) {
        context.drawImage(staticCanvas, 0, 0);
      } else {
        drawStaticBackdrop(context, state);
      }
      drawEnergyConduits(state, time);
      drawAmbientEffects(state, time);
      drawEquipment(state, time);
      drawDoors(state, time);
      drawEnergySwitches(state, time);
      drawTrainingExitMarker(state, time);
    }

    function render(state, time) {
      context.clearRect(0, 0, WIDTH, HEIGHT);
      drawLaboratory(state, time);
      if (state.activeScreen === "play") {
        drawHazards(state, state.worldTime);
        drawSecuritySentries(state, time);
        for (const receiver of state.activeReceivers) {
          drawTrainingReceiver(state, receiver, time);
        }
        drawEnergyCells(state, state.worldTime);
        drawCollectionBursts(state);
      }
      drawPeriscope(state, time);

      if (state.activeScreen === "play") {
        drawPlayer(state);
      }
    }

    return {
      render
    };
  }

  globalScope.createGameRenderer = createGameRenderer;
})(window);
