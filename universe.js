// ============================================================
// universe.js v2 — Thin Universe Layer
// Handles: map UI, station UI, mining, fuel, cargo, quantum travel
// Delegates: flying, combat, rendering, particles to game.js
//
// game.js additions required (at bottom of this file as TODO):
//   - gameMode global ("arena" | "universe")
//   - camX, camY, quadW, quadH globals for camera
//   - Camera offset in render()
//   - Universe hooks in gameLoop()
//   - Clamp player to quadW/quadH in universe mode
// ============================================================

// ── STATE ─────────────────────────────────────────────────────
let uniState = "inactive"; // inactive | map | flying | docked | quantum
let _uniFrameCount = 0;
let _uniMapLoopId = null;

let _uniCurrentSystem = null;
let _uniCurrentArea = null;
let _uniCurrentQuadrant = null;
let _uniQuadrantContents = null;

// Station
let uniStation = null;
let uniWormhole = null; // wormhole portal entity in wormhole_tunnel quadrants
let _uniDockedStation = null;
let _uniStationTab = "trading";
let _uniTradeSelected = 0;

// Mining
let _uniMiningTarget = null;
let _uniMiningProgress = 0;
const UNI_MINE_RATE = 4.0;

// Combat tracking (universe layer watches, game.js does actual combat)
let _uniInCombat = false;
let _uniDisengageTimer = 0;
const UNI_DISENGAGE_TIME = 600; // 10s at 60fps

// Quantum
let _uniQuantumTarget = null;
let _uniQuantumTimer = 0;
// Quantum phases defined near uniStartQuantum

// Map UI
let _uniMapLevel = "system";
let _uniMapSelectedSystem = null;
let _uniMapSelectedArea = null;
let _uniMapHover = null;

// Fuel
const UNI_FUEL_DRAIN = 0.001;
const UNI_QUANTUM_FUEL = 5;

// Quadrant sizes by type (variable — mining big, stations small)
const UNI_QUAD_SIZES = {
  station:         { w: 2000, h: 1400 },
  outpost:         { w: 1800, h: 1200 },
  mining:          { w: 4000, h: 3000 },
  patrol:          { w: 3200, h: 2400 },
  open:            { w: 3600, h: 2800 },
  mission:         { w: 2800, h: 2000 },
  debris:          { w: 3600, h: 2600 },
  wormhole_tunnel: { w: 1600, h: 1000 },
  sun_zone:        { w: 2400, h: 2400 },
};

// Universe-specific entities that sit alongside game.js's enemies array
let uniAsteroids = [];
let uniPOIs = [];
let uniWrecks = [];

// ── ENTER UNIVERSE ────────────────────────────────────────────

function enterUniverse(world) {
  if (!world || !window._activeUniverse) return;
  const uni = window._activeUniverse;
  const p = world.player;

  // Tell game.js we're in universe mode
  if (typeof window.gameMode === "undefined") window.gameMode = "universe";
  else window.gameMode = "universe";

  _uniCurrentSystem = uni.systems[p.currentSystemId] || uni.systems["solara"];
  _uniMapSelectedSystem = _uniCurrentSystem.id;

  // Build player using Arena's setPlayerShip — gives us full combat: boost, missiles, turrets, specials
  const shipData = p.ownedShips[p.activeShipIdx || 0];
  if (!shipData) return;
  const shipKey = shipData.key;
  const uniStats = typeof UNIVERSE_SHIP_STATS !== "undefined" ? UNIVERSE_SHIP_STATS[shipKey] : null;

  if (typeof playerLoadout !== "undefined") playerLoadout.ship = shipKey;
  if (typeof setPlayerShip === "function") setPlayerShip(shipKey);

  // Augment game.js player with universe stats
  if (typeof player !== "undefined" && player) {
    player.fuel = shipData.fuel || uniStats?.fuelMax || 50;
    player.fuelMax = uniStats?.fuelMax || 50;
    player.fuelEfficiency = uniStats?.fuelEfficiency || 1.0;
    player.cargo = shipData.cargo ? [...shipData.cargo] : [];
    player.cargoCapacity = uniStats?.cargoCapacity || 2;
    player.miningPower = uniStats?.miningPower || 0;
    player.scanRange = uniStats?.scanRange || 100;
    // Restore saved HP if any
    if (shipData.hp !== null && shipData.hp !== undefined) player.hp = shipData.hp;
    if (shipData.shields !== null && shipData.shields !== undefined) player.shields = shipData.shields;
  }

  // Clear arena entities
  if (typeof enemies !== "undefined") enemies = [];
  if (typeof playerBullets !== "undefined") playerBullets = [];
  if (typeof enemyBullets !== "undefined") enemyBullets = [];
  if (typeof allies !== "undefined") allies = [];
  if (typeof hitEffects !== "undefined") hitEffects = [];
  if (typeof deathEffects !== "undefined") deathEffects = [];
  uniAsteroids = []; uniWrecks = [];
  uniPOIs = [];
  uniStation = null; uniWormhole = null;

  // Hook game.js kill event — fires synchronously when enemy dies, before array cleanup
  // Simple counter approach: increment a pending kill count, drain it in uniUpdate
  window._uniPendingBountyKills = 0;
  window._uniPendingSalvageKills = 0;
  window.recordKill = (e) => {
    if (window.gameMode !== "universe") return;
    if (e && e._uniPatrol && !e.isPassive) {
      window._uniPendingBountyKills++;
    } else if (e && e._uniPatrol && e.isPassive) {
      window._uniPendingSalvageKills++;
    }
  };

  // If player was in a quadrant, load it
  if (p.currentQuadrantId && p.currentAreaId) {
    _uniCurrentArea = _uniCurrentSystem.areas[p.currentAreaId] || null;
    if (_uniCurrentArea) {
      const q = _uniCurrentArea.quadrants.find(q => q.id === p.currentQuadrantId);
      if (q) {
        uniLoadQuadrant(q);
        uniState = "flying";
        if (typeof state !== "undefined") setState("playing");
        _buildUniUI();
        return;
      }
    }
  }

  // Default: spawn at first station in starter system
  const defaultAreas = Object.values(_uniCurrentSystem.areas);
  for (const area of defaultAreas) {
    const stationQuad = area.quadrants.find(q => q.type === "station");
    if (stationQuad) {
      _uniCurrentArea = area;
      uniLoadQuadrant(stationQuad);
      uniState = "flying";
      if (typeof state !== "undefined") setState("playing");
      _buildUniUI();
      return;
    }
  }

  // Fallback if no station found: show map
  uniState = "map";
  if (typeof state !== "undefined") setState("menu");
  _startUniMapLoop();
}

// ── EXIT UNIVERSE ─────────────────────────────────────────────

function exitUniverse() {
  _stopUniMapLoop();
  _hideUniUI();
  uniState = "inactive";
  window.gameMode = "arena";
  if (typeof state !== "undefined") setState("menu");

  // Save player state back to world
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (world && typeof player !== "undefined" && player) {
    const ship = world.player.ownedShips[world.player.activeShipIdx || 0];
    if (ship) {
      ship.fuel = player.fuel;
      ship.cargo = player.cargo ? [...player.cargo] : [];
      ship.hp = player.hp;
      ship.shields = player.shields;
    }
    world.player.currentSystemId = _uniCurrentSystem?.id || "solara";
    world.player.currentAreaId = _uniCurrentArea?.id || null;
    world.player.currentQuadrantId = _uniCurrentQuadrant?.id || null;
  }

  // Reset camera
  if (typeof window.camX !== "undefined") { window.camX = 0; window.camY = 0; }
  if (typeof window.quadW !== "undefined") { window.quadW = typeof GAME_W !== "undefined" ? GAME_W : 1280; }
  if (typeof window.quadH !== "undefined") { window.quadH = typeof GAME_H !== "undefined" ? GAME_H : 720; }

  // Reset entities
  uniAsteroids = []; uniWrecks = [];
  uniPOIs = [];
  uniStation = null; uniWormhole = null;
  _uniInCombat = false;

  if (typeof autoSaveUniverse === "function") autoSaveUniverse();
  if (typeof exitUniverseToMenu === "function") exitUniverseToMenu();
}

// ── LOAD QUADRANT ─────────────────────────────────────────────
// Sets up camera bounds, populates game.js enemies + universe asteroids/POIs/station

function uniLoadQuadrant(quad) {
  _uniCurrentQuadrant = quad;
  _uniInCombat = false;
  _uniDisengageTimer = 0;
  _uniMiningTarget = null;
  _uniMiningProgress = 0;
  window._uniStarCache = null; // regenerate parallax stars for new quadrant size

  // Set quadrant size for camera system
  const qSize = UNI_QUAD_SIZES[quad.type] || { w: 2800, h: 2000 };
  window.quadW = qSize.w;
  window.quadH = qSize.h;
  window.camX = 0;
  window.camY = 0;

  // Clear game.js entities
  if (typeof enemies !== "undefined") enemies = [];
  if (typeof playerBullets !== "undefined") playerBullets = [];
  if (typeof enemyBullets !== "undefined") enemyBullets = [];
  if (typeof hitEffects !== "undefined") hitEffects = [];
  if (typeof deathEffects !== "undefined") deathEffects = [];
  uniAsteroids = []; uniWrecks = [];
  uniPOIs = [];
  uniStation = null; uniWormhole = null;
  window._uniPendingBountyKills = 0; // reset kill counters for new quadrant
  window._uniPendingSalvageKills = 0;

  // Generate contents from seed
  const dangerLevel = _uniCurrentSystem?.dangerLevel || 1;
  _uniQuadrantContents = typeof generateQuadrantContents === "function"
    ? generateQuadrantContents(quad, dangerLevel, _uniCurrentSystem?.faction || _uniCurrentSystem?.defaultFaction || "civilian")
    : { asteroids: [], pois: [], patrolSpawns: [] };

  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;

  // Spawn asteroids (universe-specific, not game.js enemies)
  _uniQuadrantContents.asteroids.forEach(ast => {
    const deltaKey = _uniCurrentSystem.id + ":" + (_uniCurrentArea?.id || "") + ":" + quad.id + ":" + ast.id;
    if (world && typeof getDelta === "function" && getDelta(world, deltaKey, "depleted")) return;
    // Scale positions to quadrant size
    const scaleX = qSize.w / 1280;
    const scaleY = qSize.h / 720;
    uniAsteroids.push({
      ...ast,
      x: ast.x * scaleX,
      y: ast.y * scaleY,
      w: 30 + Math.floor(ast.maxHealth / 5),
      h: 30 + Math.floor(ast.maxHealth / 5),
      color: ({
        iron:        "#cc8866",  // rusty brown-red
        copper:      "#cc6633",  // copper orange
        titanium:    "#aabbcc",  // steel blue-grey
        gold:        "#ffcc44",  // bright gold
        quantanium:  "#44ffcc",  // teal glow
        scrap:       "#778877",  // dull grey-green
        electronics: "#6688ff",  // blue-purple
        polymers:    "#88cc88",  // muted green
      })[ast.oreType] || "#aa8866",
    });
  });

  // Spawn POIs
  _uniQuadrantContents.pois.forEach(poi => {
    const deltaKey = _uniCurrentSystem.id + ":" + (_uniCurrentArea?.id || "") + ":" + quad.id + ":" + poi.id;
    const discovered = world && typeof getDelta === "function" ? getDelta(world, deltaKey, "discovered") : false;
    const scaleX = qSize.w / 1280;
    const scaleY = qSize.h / 720;
    uniPOIs.push({ ...poi, x: poi.x * scaleX, y: poi.y * scaleY, discovered: !!discovered, w: 24, h: 24 });
  });

  // Spawn wrecks (debris sectors)
  if (_uniQuadrantContents.wrecks) {
    _uniQuadrantContents.wrecks.forEach(wrk => {
      const deltaKey = _uniCurrentSystem.id + ":" + (_uniCurrentArea?.id || "") + ":" + quad.id + ":" + wrk.id;
      const salvaged = world && typeof getDelta === "function" ? getDelta(world, deltaKey, "salvaged") : false;
      if (salvaged) return;
      const scaleX = qSize.w / 1280;
      const scaleY = qSize.h / 720;
      uniWrecks.push({
        ...wrk,
        x: wrk.x * scaleX,
        y: wrk.y * scaleY,
        w: 35 + Math.floor(wrk.maxHealth / 8),
        h: 25 + Math.floor(wrk.maxHealth / 10),
      });
    });
  }

  // Spawn anomaly POI if an active explore mission targets this quadrant
  const world2 = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (world2 && world2.player.activeMissions) {
    const exploreMission = world2.player.activeMissions.find(
      m => m.type === "explore" && m.status === "active" && m.anomalyQuadId === quad.id && m.progress < m.goal
    );
    if (exploreMission) {
      uniPOIs.push({
        id: "anomaly_" + quad.id,
        type: "anomaly",
        x: qSize.w * (0.3 + Math.random() * 0.4),
        y: qSize.h * (0.3 + Math.random() * 0.4),
        w: 36, h: 36,
        discovered: false,
        missionId: exploreMission.id,
        label: "Anomaly Signal",
        color: "#44ffaa",
        scanRange: 180,
      });
    }
  }

  // Spawn station
  if (quad.station) {
    const sysFaction = _uniCurrentSystem?.defaultFaction || quad.station.faction || "civilian";
    const dangerLevel = _uniCurrentSystem?.dangerLevel || 1;
    const stationImages = {
      harvester: "HarvesterStation.png",
      eldritch:  "EldritchStation.png",
    };
    // Civilian systems: safe low-danger = Warden military presence, frontier high-danger = independent civilian
    let stationImg_key = stationImages[sysFaction];
    if (!stationImg_key) {
      stationImg_key = (sysFaction === "civilian" && dangerLevel <= 1) ? "WardenStation.png" : "CivilianStation.png";
    }
    const stationImg = typeof getImage === "function" ? getImage(stationImg_key) : null;
    // On mobile images may not be ready immediately — attach onload if needed
    if (stationImg && !stationImg._uniReady) {
      if (stationImg.complete && stationImg.naturalWidth > 0) {
        stationImg._uniReady = true;
      } else {
        stationImg.onload = () => { stationImg._uniReady = true; };
      }
    }
    uniStation = {
      x: qSize.w * 0.5 - 80, y: qSize.h * 0.35 - 80,
      w: 160, h: 160,
      color: "#00ff88",
      name: quad.station.name,
      data: quad.station,
      faction: sysFaction,
      img: stationImg,
      dockRange: 180,
      _playerNear: false,
      _animT: 0,
    };
  }

  // Spawn wormhole portal in wormhole_tunnel quadrants
  if (quad.type === "wormhole_tunnel" && quad.toSystem) {
    uniWormhole = {
      x: qSize.w * 0.65, y: qSize.h * 0.45,
      w: 70, h: 70,
      toSystem: quad.toSystem,
      enterRange: 130,
      _playerNear: false,
      _animT: 0,
    };
  }

  // Spawn patrols into game.js enemies array (they use Arena combat automatically)
  _uniQuadrantContents.patrolSpawns.forEach(ps => {
    const template = typeof PATROL_TEMPLATES !== "undefined" ? PATROL_TEMPLATES[ps.templateKey] : null;
    if (!template) return;
    const scaleX = qSize.w / 1280;
    const scaleY = qSize.h / 720;
    template.ships.forEach((shipName, idx) => {
      const e = typeof createEnemyObject === "function"
        ? createEnemyObject(shipName, ps.x * scaleX + idx * 60, ps.y * scaleY + (idx % 2 === 0 ? -30 : 30))
        : null;
      if (!e) return;
      e.aggroRange = ps.aggroRange || 200;
      e.aggroed = false;
      e.patrolX = e.x;
      e.patrolY = e.y;
      e.patrolAngle = Math.random() * Math.PI * 2;
      e.patrolPath = ps.patrolPath || null;
      e.isPassive = template.hasPassive && idx === 0;
      e.flees = !!template.flees;
      e.isGuard = !!template.isGuard;
      e.isWarAttacker = !!ps.isWarAttacker;
      e.isWarDefender = !!ps.isWarDefender;
      e.warFaction = ps.warFaction || null;
      e.enemyFaction = ps.enemyFaction || null;
      e.faction = template.faction;
      e._uniPatrol = true;
      if (typeof enemies !== "undefined") enemies.push(e);
    });
  });

  // Place player
  if (typeof player !== "undefined" && player) {
    player.x = 100;
    player.y = qSize.h / 2 - player.h / 2;
    player.vx = 0;
    player.vy = 0;
  }
}

// ── UNIVERSE UPDATE (called from game.js gameLoop) ────────────
// This is the main universe tick. game.js calls this every frame
// when gameMode === "universe" and state === "playing".

function uniUpdate() {
  if (typeof player === "undefined" || !player) return;
  _uniFrameCount++;

  // Handle quantum launch/arrive phases (these run during "playing" state)
  if (uniState === "quantum") { _uniUpdateQuantumInGame(); return; }
  if (uniState !== "flying") return;

  // Fuel drain
  player.fuel = Math.max(0, player.fuel - UNI_FUEL_DRAIN / (player.fuelEfficiency || 1));

  // Auto-save every 30 seconds
  if (_uniFrameCount % 1800 === 0 && typeof autoSaveUniverse === "function") autoSaveUniverse();

  // ── Drain pending kill counters (set by window.recordKill hook) ──
  if (window._uniPendingBountyKills > 0) {
    const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
    if (world) {
      world.player.credits = (world.player.credits || 0) + window._uniPendingBountyKills * 80;
    }
    _uniMissionProgress("bounty", window._uniPendingBountyKills);
    window._uniPendingBountyKills = 0;
    // Save immediately so progress persists if game closes
    if (typeof autoSaveUniverse === "function") autoSaveUniverse();
  }
  if (window._uniPendingSalvageKills > 0) {
    _uniMissionProgress("salvage", window._uniPendingSalvageKills);
    window._uniPendingSalvageKills = 0;
    if (typeof autoSaveUniverse === "function") autoSaveUniverse();
  }

  // Track combat state based on aggroed enemies
  const aggroedCount = (typeof enemies !== "undefined" ? enemies : []).filter(e => e._uniPatrol && e.aggroed).length;
  if (aggroedCount > 0 && !_uniInCombat) {
    _uniInCombat = true;
    _uniDisengageTimer = 0;
  }
  if (_uniInCombat && aggroedCount === 0) {
    _uniDisengageTimer++;
    if (_uniDisengageTimer > 120) { // 2 seconds after last enemy dies
      _uniInCombat = false;
    }
  }

  // Aggro check — rep-based and range-based, passive ships never aggro
  if (typeof enemies !== "undefined") {
    const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
    const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;

    enemies.forEach(e => {
      if (!e._uniPatrol || e.aggroed || e.dead) return;
      if (e.isPassive || e.flees) return;
      const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
      const dist = Math.hypot(pcx - ecx, pcy - ecy);
      const aggroRange = e.aggroRange || 200;
      const factionAggros = world && typeof doPatrolsAggro === "function"
        ? doPatrolsAggro(world, e.faction) : false;
      if (dist < aggroRange || (factionAggros && dist < aggroRange * 1.8)) {
        e.aggroed = true;
        _uniInCombat = true;
        _uniDisengageTimer = 0;
      }
    });

    // Non-aggroed combat patrols — follow patrol path
    enemies.forEach(e => {
      if (!e._uniPatrol || e.aggroed || e.dead || e.isPassive || e.flees) return;
      const path = e.patrolPath;
      if (path && path.length > 0) {
        if (e._patrolPathIdx === undefined) e._patrolPathIdx = 0;
        const target = path[e._patrolPathIdx % path.length];
        const dx = target.x - (e.x + e.w / 2);
        const dy = target.y - (e.y + e.h / 2);
        const dist = Math.hypot(dx, dy) || 1;
        if (dist < 30) {
          e._patrolPathIdx = (e._patrolPathIdx + 1) % path.length;
        } else {
          const spd = (e.speed || 1.5) * 0.3;
          e.vx = (e.vx || 0) * 0.92 + (dx / dist) * spd;
          e.vy = (e.vy || 0) * 0.92 + (dy / dist) * spd;
          e.x += e.vx; e.y += e.vy;
          e.rotation = Math.atan2(e.vy, e.vx);
          e._patrolFacing = e.rotation;
        }
      } else {
        // Fallback circular patrol
        e.patrolAngle = (e.patrolAngle || 0) + 0.006;
        const px = (e.patrolX || e.x) + Math.cos(e.patrolAngle) * 100;
        const py = (e.patrolY || e.y) + Math.sin(e.patrolAngle) * 100;
        const dx = px - e.x, dy = py - e.y, d = Math.hypot(dx, dy) || 1;
        e.vx = (e.vx || 0) * 0.95 + (dx / d) * 0.15;
        e.vy = (e.vy || 0) * 0.95 + (dy / d) * 0.15;
        e.x += e.vx; e.y += e.vy;
        e.rotation = Math.atan2(e.vy, e.vx);
        e._patrolFacing = e.rotation;
      }
    });

    // Passive/flee ships — patrol normally, flee from player when close
    enemies.forEach(e => {
      if (!e._uniPatrol || e.dead) return;
      if (!e.isPassive && !e.flees) return;
      const ecx = e.x + e.w / 2, ecy = e.y + e.h / 2;
      const distToPlayer = Math.hypot(pcx - ecx, pcy - ecy);
      if (distToPlayer < 300) {
        e.aggroed = true; // prevent game.js from engaging them as normal enemies
        const dx = ecx - pcx, dy = ecy - pcy, d = Math.hypot(dx, dy) || 1;
        const spd = (e.speed || 1.0) * 0.7;
        e.vx = (e.vx || 0) * 0.88 + (dx / d) * spd * 0.12;
        e.vy = (e.vy || 0) * 0.88 + (dy / d) * spd * 0.12;
        e.x += e.vx; e.y += e.vy;
        e.rotation = Math.atan2(e.vy, e.vx);
        if (e.x < -150 || e.x > (window.quadW || 1280) + 150 ||
            e.y < -150 || e.y > (window.quadH || 720) + 150) e.dead = true;
      } else {
        const path = e.patrolPath;
        if (path && path.length > 0) {
          if (e._patrolPathIdx === undefined) e._patrolPathIdx = 0;
          const target = path[e._patrolPathIdx % path.length];
          const dx = target.x - ecx, dy = target.y - ecy;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 40) { e._patrolPathIdx = (e._patrolPathIdx + 1) % path.length; }
          else {
            e.vx = (e.vx || 0) * 0.94 + (dx / d) * 0.3;
            e.vy = (e.vy || 0) * 0.94 + (dy / d) * 0.3;
            e.x += e.vx; e.y += e.vy;
            e.rotation = Math.atan2(e.vy, e.vx);
          }
        }
      }
    });

    // Loot + rep on passive ship death
    enemies.forEach(e => {
      if (!e._uniPatrol || !e.dead || e._looted) return;
      if (!e.isPassive && !e.flees) return;
      e._looted = true;
      if (world && typeof changePlayerRep === "function") {
        if (e.faction === "civilian") changePlayerRep(world, "warden", typeof FACTION_REP !== "undefined" ? FACTION_REP.losses.killCivilianInFactionSpace : -15);
        else if (e.faction === "harvester") changePlayerRep(world, "harvester", typeof FACTION_REP !== "undefined" ? FACTION_REP.losses.killFactionNPC : -30);
      }
      if (player.cargo && _uniCargoCount() < player.cargoCapacity) {
        const isHauler = e.type === "Hauler";
        const lootTable = isHauler
          ? ["food", "iron", "copper", "electronics", "polymers", "medSupplies"]
          : ["scrap", "iron", "copper"];
        const lootKey = lootTable[Math.floor(Math.random() * lootTable.length)];
        _uniAddCargo(lootKey, isHauler ? 3 + Math.floor(Math.random() * 8) : 1 + Math.floor(Math.random() * 2));
      }
    });

    // War participants — attack each other, only aggro player if player attacks them
    if (typeof enemies !== "undefined") {
      enemies.forEach(e => {
        if (!e._uniPatrol || e.dead || e.isPassive || e.flees) return;
        if (!e.isWarAttacker && !e.isWarDefender) return;
        // Find nearest enemy of opposing faction and force aggro on them
        if (!e._warTarget || e._warTarget.dead) {
          e._warTarget = null;
          let closest = null, closestDist = 9999;
          enemies.forEach(other => {
            if (!other._uniPatrol || other.dead) return;
            if (other.warFaction !== e.enemyFaction) return;
            const d = Math.hypot(e.x - other.x, e.y - other.y);
            if (d < closestDist) { closestDist = d; closest = other; }
          });
          if (closest) e._warTarget = closest;
        }
        // Mark as aggroed so game.js AI engages — game.js will target nearest enemy naturally
        if (e._warTarget && !e.aggroed) e.aggroed = true;
      });
    }
    // Rep change on killing combat patrol ships
    enemies.forEach(e => {
      if (!e._uniPatrol || !e.dead || e._repProcessed || e.isPassive || e.flees) return;
      e._repProcessed = true;
      if (!world || typeof changePlayerRep !== "function" || typeof FACTION_REP === "undefined") return;
      if (e.faction === "warden") {
        changePlayerRep(world, "warden", FACTION_REP.losses.killFactionNPC);
      } else if (e.faction === "harvester") {
        changePlayerRep(world, "harvester", FACTION_REP.losses.killFactionNPC);
        changePlayerRep(world, "warden", FACTION_REP.gains.killEnemyFaction);
      } else if (e.faction === "eldritch") {
        changePlayerRep(world, "eldritch", FACTION_REP.losses.killFactionNPC);
        changePlayerRep(world, "warden", FACTION_REP.gains.killEnemyFaction);
      }
    });
  }

  // Mining
  _uniUpdateMining();
  _uniUpdateSalvaging();
  _uniUpdateHacking();
  _uniCheckGuardDetection();

  // Station proximity
  _uniCheckStation();
  _uniCheckWormhole();

  // POI discovery
  _uniCheckPOIs();

  // Player death
  if (player.hp <= 0) {
    const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
    if (world) {
      // Credit penalty — lose 15% of credits
      const penalty = Math.floor(world.player.credits * 0.15);
      world.player.credits = Math.max(0, world.player.credits - penalty);
      if (window._activeUniverse) window._activeUniverse.player.credits = world.player.credits;
      // Mark ship as lost — needs recovery at a station
      const ship = world.player.ownedShips[world.player.activeShipIdx || 0];
      if (ship) {
        ship.hp = null; // will be restored to full on recovery
        ship.shields = null;
        ship._lostAt = Date.now();
        ship._recoveryCost = Math.round((typeof SHIPS !== "undefined" && SHIPS[ship.key]?.price || 10000) * 0.15);
      }
    }
    player.hp = Math.floor(player.maxHp * 0.3);
    player.shields = 0;
    player.fuel = Math.max(10, player.fuel);
    // Drop cargo — lose half
    if (player.cargo && player.cargo.length > 0) {
      player.cargo = player.cargo.map(c => ({ ...c, quantity: Math.floor(c.quantity / 2) })).filter(c => c.quantity > 0);
    }
    _uniInCombat = false;
    if (typeof showSpecialToast === "function") showSpecialToast("SHIP LOST — Escape pod activated. Recover at a station.");
    uniState = "map";
    if (typeof state !== "undefined") setState("menu");
    _uniMapLevel = "system";
    _startUniMapLoop();
  }
}

// ── UNIVERSE RENDER OVERLAY (called from game.js render) ──────
// Draws universe-specific stuff ON TOP of game.js's normal render.
// game.js handles: player, enemies, bullets, particles, backgrounds.
// We add: asteroids, POIs, station, mining beam, universe HUD.

function uniRenderOverlay() {
  if (uniState !== "flying" && uniState !== "quantum") return;
  if (typeof ctx === "undefined") return;
  const c = ctx;
  const gw = typeof GAME_W !== "undefined" ? GAME_W : 1280;
  const gh = typeof GAME_H !== "undefined" ? GAME_H : 720;
  const cx = window.camX || 0;
  const cy = window.camY || 0;
  const qw = window.quadW || gw;
  const qh = window.quadH || gh;

  // Parallax background dots — pre-seeded positions to avoid line artifacts
  if (!window._uniStarCache || window._uniStarCacheKey !== (qw + "x" + qh)) {
    window._uniStarCacheKey = qw + "x" + qh;
    const sr = typeof seededRNG === "function" ? seededRNG(qw * 1000 + qh) : function() { return Math.random(); };
    window._uniStarCache = { l1: [], l2: [], l3: [] };
    for (let i = 0; i < 600; i++) window._uniStarCache.l1.push({ x: sr() * qw, y: sr() * qh });
    for (let i = 0; i < 200; i++) window._uniStarCache.l2.push({ x: sr() * qw, y: sr() * qh });
    for (let i = 0; i < 50; i++) window._uniStarCache.l3.push({ x: sr() * qw, y: sr() * qh });
  }
  const _sc = window._uniStarCache;
  c.fillStyle = "rgba(180,190,220,0.5)";
  for (const s of _sc.l1) { const dx = s.x - cx, dy = s.y - cy; if (dx > -2 && dx < gw + 2 && dy > -2 && dy < gh + 2) c.fillRect(dx, dy, 1, 1); }
  c.fillStyle = "rgba(210,220,255,0.65)";
  for (const s of _sc.l2) { const dx = s.x - cx, dy = s.y - cy; if (dx > -2 && dx < gw + 2 && dy > -2 && dy < gh + 2) c.fillRect(dx, dy, 1.5, 1.5); }
  c.fillStyle = "rgba(255,255,255,0.85)";
  for (const s of _sc.l3) { const dx = s.x - cx, dy = s.y - cy; if (dx > -4 && dx < gw + 4 && dy > -4 && dy < gh + 4) c.fillRect(dx, dy, 2, 2); }

  // Asteroids
  c.save();
  uniAsteroids.forEach(ast => {
    if (ast.depleted) return;
    const sx = ast.x - cx, sy = ast.y - cy;
    if (sx < -60 || sx > gw + 60 || sy < -60 || sy > gh + 60) return;
    const r = ast.w / 2;

    // Glow for rare ores
    const rareOres = { gold: "#ffcc44", quantanium: "#44ffcc", electronics: "#6688ff" };
    if (rareOres[ast.oreType]) {
      c.save();
      c.globalAlpha = 0.18 + 0.07 * Math.sin(_uniFrameCount * 0.05 + ast.x * 0.01);
      c.fillStyle = rareOres[ast.oreType];
      c.beginPath(); c.arc(sx, sy, r + 8, 0, Math.PI * 2); c.fill();
      c.restore();
    }

    c.fillStyle = ast.color;
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill();
    c.strokeStyle = "rgba(255,255,255,0.12)";
    c.lineWidth = 1; c.stroke();

    // Ore label
    c.fillStyle = "rgba(255,255,255,0.55)";
    c.font = "7px monospace";
    c.textAlign = "center";
    c.fillText(ast.oreType, sx, sy + r + 10);
    c.textAlign = "left";

    // Health bar if damaged
    if (ast.health < ast.maxHealth) {
      c.fillStyle = "#333";
      c.fillRect(sx - r, sy - r - 10, ast.w, 5);
      c.fillStyle = "#ffcc00";
      c.fillRect(sx - r, sy - r - 10, ast.w * (ast.health / ast.maxHealth), 5);
    }
  });
  c.restore();

  // Wrecks (debris salvage objects)
  uniWrecks.forEach(wrk => {
    if (wrk.salvaged) return;
    const sx = wrk.x - cx, sy = wrk.y - cy;
    if (sx < -50 || sx > gw + 50 || sy < -50 || sy > gh + 50) return;
    c.save();
    c.translate(sx, sy);
    c.rotate(wrk.x * 0.01); // slight rotation per wreck
    // Hull shape — irregular polygon
    c.fillStyle = "#55443a";
    c.beginPath();
    c.moveTo(-wrk.w / 2, -wrk.h / 4);
    c.lineTo(-wrk.w / 3, -wrk.h / 2);
    c.lineTo(wrk.w / 4, -wrk.h / 2);
    c.lineTo(wrk.w / 2, -wrk.h / 6);
    c.lineTo(wrk.w / 3, wrk.h / 2);
    c.lineTo(-wrk.w / 4, wrk.h / 3);
    c.closePath(); c.fill();
    // Damage marks
    c.strokeStyle = "#332211"; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-5, -3); c.lineTo(6, 4); c.stroke();
    c.beginPath(); c.moveTo(2, -6); c.lineTo(-3, 5); c.stroke();
    // Glow if near player
    const pcx = (typeof player !== "undefined" && player) ? player.x + player.w / 2 : 0;
    const pcy = (typeof player !== "undefined" && player) ? player.y + player.h / 2 : 0;
    const dist = Math.hypot(wrk.x - pcx, wrk.y - pcy);
    if (dist < 150) {
      c.strokeStyle = "rgba(255,170,0,0.4)"; c.lineWidth = 2;
      c.beginPath(); c.arc(0, 0, wrk.w / 2 + 5, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
    // Salvage progress bar
    if (wrk._salvageProgress && wrk._salvageProgress > 0) {
      c.fillStyle = "#333"; c.fillRect(sx - wrk.w / 2, sy - wrk.h / 2 - 10, wrk.w, 5);
      c.fillStyle = "#ffaa00"; c.fillRect(sx - wrk.w / 2, sy - wrk.h / 2 - 10, wrk.w * (wrk._salvageProgress / wrk.maxHealth), 5);
    }
    // Label
    c.fillStyle = "#aa8855"; c.font = "8px monospace"; c.textAlign = "center";
    c.fillText("WRECK", sx, sy + wrk.h / 2 + 12); c.textAlign = "left";
  });

  // POIs
  uniPOIs.forEach(poi => {
    const sx = poi.x - cx, sy = poi.y - cy;
    if (sx < -80 || sx > gw + 80 || sy < -80 || sy > gh + 80) return;

    if (poi.type === "anomaly") {
      // Anomaly signal — pulsing rings + diamond icon
      const pulse = 0.5 + 0.5 * Math.sin(_uniFrameCount * 0.06);
      if (!poi.discovered) {
        // Outer scan range indicator (faint)
        c.save();
        c.globalAlpha = 0.08 + 0.04 * pulse;
        c.strokeStyle = "#44ffaa";
        c.lineWidth = 1;
        c.beginPath(); c.arc(sx, sy, poi.scanRange || 180, 0, Math.PI * 2); c.stroke();
        c.restore();
        // Pulsing rings
        for (let r = 1; r <= 3; r++) {
          c.save();
          c.globalAlpha = (0.6 - r * 0.15) * pulse;
          c.strokeStyle = "#44ffaa";
          c.lineWidth = 1.5;
          c.beginPath(); c.arc(sx, sy, 10 + r * 12, 0, Math.PI * 2); c.stroke();
          c.restore();
        }
        // Diamond center
        c.save();
        c.globalAlpha = 0.7 + 0.3 * pulse;
        c.fillStyle = "#44ffaa";
        c.beginPath();
        c.moveTo(sx, sy - 10); c.lineTo(sx + 8, sy);
        c.lineTo(sx, sy + 10); c.lineTo(sx - 8, sy);
        c.closePath(); c.fill();
        c.restore();
        // Label
        c.fillStyle = "#44ffaa"; c.font = "bold 9px monospace"; c.textAlign = "center";
        c.fillText("📡 ANOMALY SIGNAL", sx, sy - 18);
        c.textAlign = "left";
      } else {
        // Scanned — show as completed
        c.fillStyle = "#00ff88"; c.font = "bold 10px monospace"; c.textAlign = "center";
        c.fillText("✓ SCANNED", sx, sy - 10);
        c.fillStyle = "rgba(0,255,136,0.3)";
        c.beginPath(); c.arc(sx, sy, 14, 0, Math.PI * 2); c.fill();
        c.textAlign = "left";
      }
    } else {
      // Regular POI — simple icon
      c.fillStyle = poi.discovered ? "#ffcc44" : "rgba(255,255,255,0.25)";
      c.font = poi.discovered ? "bold 11px monospace" : "10px monospace";
      c.textAlign = "center";
      c.fillText(poi.discovered ? "◆ " + (poi.type || "POI").toUpperCase() : "?", sx, sy);
      c.textAlign = "left";
    }
  });

  // Station
  if (uniStation) {
    const sx = uniStation.x - cx, sy = uniStation.y - cy;
    const sw = uniStation.w, sh = uniStation.h;
    // Draw station image if loaded, otherwise fallback rectangle
    if (uniStation.img && uniStation.img._uniReady) {
      // Delay rotation start so image renders static first, then begins spinning
      if (!uniStation._imgShown) uniStation._imgShown = 0;
      uniStation._imgShown++;
      if (uniStation._imgShown > 60) { // 1 second static before rotating
        uniStation._animT = (uniStation._animT || 0) + 0.003;
      }
      c.save();
      c.translate(sx + sw / 2, sy + sh / 2);
      c.rotate(uniStation._animT || 0);
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      c.drawImage(uniStation.img, -sw / 2, -sh / 2, sw, sh);
      c.restore();
    } else {
      c.fillStyle = "#0a1a0a";
      c.fillRect(sx, sy, sw, sh);
      c.strokeStyle = uniStation._playerNear ? "#0f0" : "#00ff88";
      c.lineWidth = uniStation._playerNear ? 3 : 1.5;
      c.strokeRect(sx, sy, sw, sh);
    }

    // Dock range indicator when near
    if (uniStation._playerNear) {
      c.save();
      c.globalAlpha = 0.15 + 0.05 * Math.sin(uniStation._animT * 4);
      c.strokeStyle = "#00ff88";
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(sx + sw / 2, sy + sh / 2, uniStation.dockRange, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    // Name label
    const factionColors = { civilian: "#00ff88", warden: "#4488ff", harvester: "#ff8844", eldritch: "#ff2244" };
    c.fillStyle = factionColors[uniStation.faction] || "#00ff88";
    c.font = "bold 11px monospace";
    c.textAlign = "center";
    c.fillText(uniStation.name, sx + sw / 2, sy - 10);
    if (uniStation._playerNear) {
      c.fillStyle = "#ffffff";
      c.font = "bold 13px monospace";
      c.fillText("[E] DOCK", sx + sw / 2, sy + sh + 20);
    }
    c.textAlign = "left";
  }

  // Wormhole portal
  if (uniWormhole) {
    uniWormhole._animT = (uniWormhole._animT || 0) + 0.03;
    const wt = uniWormhole._animT;
    const wx = uniWormhole.x + uniWormhole.w / 2 - cx;
    const wy = uniWormhole.y + uniWormhole.h / 2 - cy;
    const wr = uniWormhole.w / 2;
    // Outer glow
    c.save();
    const wGlow = c.createRadialGradient(wx, wy, 0, wx, wy, wr * 2.5);
    wGlow.addColorStop(0, "rgba(120,50,200,0.15)");
    wGlow.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = wGlow;
    c.beginPath(); c.arc(wx, wy, wr * 2.5, 0, Math.PI * 2); c.fill();
    // Main vortex
    const pulse = 0.6 + Math.sin(wt * 2) * 0.2;
    c.globalAlpha = pulse;
    const wCore = c.createRadialGradient(wx, wy, 0, wx, wy, wr * 1.3);
    wCore.addColorStop(0, "#cc88ff");
    wCore.addColorStop(0.4, "#7722cc");
    wCore.addColorStop(0.8, "#330066");
    wCore.addColorStop(1, "rgba(20,0,40,0)");
    c.fillStyle = wCore;
    c.beginPath(); c.arc(wx, wy, wr * 1.3, 0, Math.PI * 2); c.fill();
    // Spiral arms
    c.globalAlpha = 0.6;
    c.strokeStyle = "#aa66ee"; c.lineWidth = 2.5;
    for (let s = 0; s < 4; s++) {
      const sa = wt * 1.5 + s * Math.PI / 2;
      c.beginPath(); c.arc(wx, wy, wr * 0.7, sa, sa + 1.3); c.stroke();
    }
    // Inner bright core
    c.globalAlpha = 0.8;
    c.fillStyle = "#eeccff";
    c.beginPath(); c.arc(wx, wy, wr * 0.2, 0, Math.PI * 2); c.fill();
    // Orbiting particles
    c.globalAlpha = 0.7;
    c.fillStyle = "#cc88ff";
    for (let p = 0; p < 8; p++) {
      const pa = wt * 2 + p * Math.PI / 4;
      const pd = wr * (0.5 + Math.sin(wt + p) * 0.3);
      c.beginPath(); c.arc(wx + Math.cos(pa) * pd, wy + Math.sin(pa) * pd, 2, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    // Label
    c.fillStyle = "#aa88ff"; c.font = "bold 10px monospace"; c.textAlign = "center";
    c.fillText("WORMHOLE", wx, wy - wr - 10);
    const destSys = window._activeUniverse?.systems[uniWormhole.toSystem];
    c.fillStyle = "#8866cc"; c.font = "9px monospace";
    c.fillText("-> " + (destSys?.name || uniWormhole.toSystem), wx, wy - wr - 0);
    if (uniWormhole._playerNear) {
      c.fillStyle = "#cc88ff"; c.font = "bold 12px monospace";
      c.fillText("ENTER", wx, wy + wr + 20);
    }
    c.textAlign = "left";
  }

  // Mining beam
  if (_uniMiningTarget && typeof player !== "undefined" && player) {
    const px = player.x + player.w / 2 - cx;
    const py = player.y + player.h / 2 - cy;
    const mx = _uniMiningTarget.x - cx;
    const my = _uniMiningTarget.y - cy;
    const progress = _uniMiningProgress / (_uniMiningTarget.maxHealth || 100);
    c.save();
    c.globalAlpha = 0.5 + progress * 0.5;
    c.strokeStyle = "#ffcc00";
    c.lineWidth = 2 + progress * 4;
    c.shadowColor = "#ffcc00";
    c.shadowBlur = 10;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(mx, my);
    c.stroke();
    c.restore();
  }

  // Salvage beam (orange/brown for wrecks)
  if (typeof player !== "undefined" && player) {
    const activeWreck = uniWrecks.find(w => w._salvageProgress && w._salvageProgress > 0);
    if (activeWreck) {
      const px = player.x + player.w / 2 - cx;
      const py = player.y + player.h / 2 - cy;
      const wx = activeWreck.x - cx;
      const wy = activeWreck.y - cy;
      const progress = activeWreck._salvageProgress / (activeWreck.maxHealth || 60);
      c.save();
      c.globalAlpha = 0.4 + progress * 0.6;
      c.strokeStyle = "#ff8844";
      c.lineWidth = 2 + progress * 3;
      c.shadowColor = "#ff8844";
      c.shadowBlur = 8;
      c.beginPath(); c.moveTo(px, py); c.lineTo(wx, wy); c.stroke();
      c.restore();
    }
  }

  // Universe HUD (always on top, not affected by camera)
  _uniRenderHUD(c, gw, gh);

  // Mining minigame overlay
  if (_uniMiningMinigame) _uniRenderMiningMinigame(c, gw, gh);

  // Salvage minigame overlay
  if (_uniSalvageMinigame) _uniRenderSalvageMinigame(c, gw, gh);

  // Hacking minigame overlay + detection cones
  _uniRenderDetectionCones(c);
  if (_uniHackingMinigame) _uniRenderHackingMinigame(c, gw, gh);

  // Quantum travel overlay effects (launch/arrive phases render ON TOP of quadrant)
  if (uniState === "quantum") _uniRenderQuantumOverlay(c, gw, gh);
}

// ── MINING MINIGAME RENDER ────────────────────────────────────

function _uniRenderMiningMinigame(c, gw, gh) {
  const mg = _uniMiningMinigame;
  if (!mg) return;
  const pw = 320, ph = 140;
  const px = (gw - pw) / 2, py = (gh - ph) / 2;

  // Panel background
  c.save();
  c.fillStyle = "rgba(0,0,0,0.85)";
  c.strokeStyle = "#ffcc00";
  c.lineWidth = 2;
  c.fillRect(px, py, pw, ph);
  c.strokeRect(px, py, pw, ph);

  // Title
  c.fillStyle = "#ffcc00"; c.font = "bold 12px monospace"; c.textAlign = "center";
  const def = typeof COMMODITY_DEFS !== "undefined" ? COMMODITY_DEFS[mg.ast.oreType] : null;
  c.fillText("MINING: " + (def?.name || mg.ast.oreType).toUpperCase(), px + pw / 2, py + 18);

  // Strikes remaining
  c.fillStyle = "#aaa"; c.font = "10px monospace";
  c.fillText("Strikes left: " + mg.strikesLeft + " / " + mg.ast.maxStrikes, px + pw / 2, py + 32);

  // Bar background
  const barX = px + 20, barY = py + 50, barW = pw - 40, barH = 24;
  c.fillStyle = "#111"; c.fillRect(barX, barY, barW, barH);
  c.strokeStyle = "#555"; c.lineWidth = 1; c.strokeRect(barX, barY, barW, barH);

  // Sweet spot zone
  const ssX = barX + mg.sweetSpot * barW - (mg.sweetSpotSize * barW) / 2;
  const ssW = mg.sweetSpotSize * barW;
  c.fillStyle = "#44ff44"; c.fillRect(ssX, barY, ssW, barH);

  // Cursor
  const curX = barX + mg.cursorPos * barW;
  c.fillStyle = "#ffffff"; c.fillRect(curX - 3, barY - 4, 6, barH + 8);

  // Result feedback
  if (mg.lastResult) {
    const col = mg.lastResult === "hit" ? "#44ff44" : mg.lastResult === "glance" ? "#ffcc00" : "#ff4444";
    const txt = mg.lastResult === "hit" ? "HIT!" : mg.lastResult === "glance" ? "GLANCING BLOW" : "MISS";
    c.fillStyle = col; c.font = "bold 16px monospace";
    c.fillText(txt, px + pw / 2, py + 105);
  }

  // Instruction
  if (mg.phase === "swinging") {
    c.fillStyle = "#888"; c.font = "10px monospace";
    c.fillText("[H] or [SPACE] to strike", px + pw / 2, py + 125);
    c.fillText("[ESC] to cancel", px + pw / 2, py + 137);
  }

  c.restore();
}

// ── SALVAGE MINIGAME RENDER ───────────────────────────────────

function _uniRenderSalvageMinigame(c, gw, gh) {
  const mg = _uniSalvageMinigame;
  if (!mg) return;

  const pw = mg.panelW, ph = mg.panelH;
  const px = (gw - pw) / 2, py = (gh - ph) / 2;
  mg.panelX = px; mg.panelY = py;

  // Panel background
  c.save();
  c.fillStyle = "rgba(0,0,0,0.90)";
  c.strokeStyle = "#ff8844";
  c.lineWidth = 2;
  c.fillRect(px, py, pw, ph);
  c.strokeRect(px, py, pw, ph);

  // Title
  c.fillStyle = "#ff8844"; c.font = "bold 11px monospace"; c.textAlign = "center";
  c.fillText("SALVAGE: " + (mg.wrk.isMilitary ? "MILITARY WRECK" : "CIVILIAN WRECK"), px + pw / 2, py + 15);
  c.fillStyle = "#666"; c.font = "9px monospace";
  c.fillText("Hold and drag to strip components", px + pw / 2, py + 26);

  // Content area offset
  const areaX = px + 10, areaY = py + 32;
  const d = mg.debris;

  // Draw debris pieces (only cells still in mask show)
  for (let gy = 0; gy < d.GRID_H; gy++) {
    for (let gx = 0; gx < d.GRID_W; gx++) {
      if (d.mask[gy * d.GRID_W + gx] !== 1) continue;
      const cx2 = areaX + gx * d.CELL;
      const cy2 = areaY + gy * d.CELL;
      // Color based on position — gives it texture
      const shade = 0.7 + 0.3 * ((gx + gy) % 3 === 0 ? 1 : 0);
      c.fillStyle = mg.wrk.isMilitary
        ? `rgba(80,100,120,${shade})`
        : `rgba(100,80,60,${shade})`;
      c.fillRect(cx2, cy2, d.CELL, d.CELL);
    }
  }

  // Draw eraser circle at cursor position
  if (mg.mouseDown) {
    const localMx = mg.mx - areaX;
    const localMy = mg.my - areaY;
    c.save();
    c.globalAlpha = 0.35;
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(mg.mx, mg.my, mg.eraserRadius, 0, Math.PI * 2);
    c.fill();
    c.restore();
    c.strokeStyle = "#ffcc44"; c.lineWidth = 1.5;
    c.beginPath();
    c.arc(mg.mx, mg.my, mg.eraserRadius, 0, Math.PI * 2);
    c.stroke();
    // Unused — suppress lint
    void localMx; void localMy;
  } else {
    // Show cursor outline when hovering over panel
    if (mg.mx > px && mg.mx < px + pw && mg.my > py && mg.my < py + ph) {
      c.strokeStyle = "rgba(255,200,100,0.5)"; c.lineWidth = 1;
      c.beginPath();
      c.arc(mg.mx, mg.my, mg.eraserRadius, 0, Math.PI * 2);
      c.stroke();
    }
  }

  // Progress bar
  const pct = d.totalFilled > 0 ? d.erased / d.totalFilled : 0;
  const barX = px + 10, barY = py + ph - 42, barW = pw - 80, barH = 10;
  c.fillStyle = "#222"; c.fillRect(barX, barY, barW, barH);
  const barColor = pct >= mg.threshold ? "#44ff88" : "#ff8844";
  c.fillStyle = barColor; c.fillRect(barX, barY, barW * pct, barH);
  c.strokeStyle = "#555"; c.lineWidth = 1; c.strokeRect(barX, barY, barW, barH);
  // Threshold marker
  c.strokeStyle = "#ffcc44"; c.lineWidth = 1;
  c.beginPath();
  c.moveTo(barX + barW * mg.threshold, barY - 2);
  c.lineTo(barX + barW * mg.threshold, barY + barH + 2);
  c.stroke();

  c.fillStyle = pct >= mg.threshold ? "#44ff88" : "#aaa";
  c.font = "9px monospace"; c.textAlign = "left";
  c.fillText(Math.round(pct * 100) + "% stripped", barX, barY + barH + 12);

  if (pct >= mg.threshold) {
    c.fillStyle = "#44ff88"; c.font = "bold 10px monospace"; c.textAlign = "center";
    c.fillText("DONE! Close to collect loot.", px + pw / 2, barY + barH + 12);
  }

  // Close button
  const closeX = px + pw - 66, closeY = py + ph - 44, closeW = 58, closeH = 36;
  c.fillStyle = pct >= mg.threshold ? "rgba(0,120,60,0.8)" : "rgba(100,0,0,0.7)";
  c.fillRect(closeX, closeY, closeW, closeH);
  c.strokeStyle = pct >= mg.threshold ? "#44ff88" : "#f44";
  c.lineWidth = 1; c.strokeRect(closeX, closeY, closeW, closeH);
  c.fillStyle = pct >= mg.threshold ? "#44ff88" : "#f44";
  c.font = "bold 10px monospace"; c.textAlign = "center";
  c.fillText(pct >= mg.threshold ? "COLLECT" : "ABANDON", closeX + closeW / 2, closeY + 14);
  c.font = "8px monospace";
  c.fillText(pct >= mg.threshold ? "loot ready" : "lose loot", closeX + closeW / 2, closeY + 26);
  mg._closeBtn = { x: closeX, y: closeY, w: closeW, h: closeH };

  c.restore();
}

// ── HUD ───────────────────────────────────────────────────────

function _uniRenderHUD(c, gw, gh) {
  if (typeof player === "undefined" || !player) return;
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  const credits = world ? world.player.credits : 0;

  // Top bar
  c.fillStyle = "rgba(0,0,0,0.55)";
  c.fillRect(0, 0, gw, 30);

  c.font = "11px monospace";
  c.textAlign = "left";

  // Location
  const sysName = _uniCurrentSystem?.name || "Unknown";
  const quadName = _uniCurrentQuadrant?.name || "";
  c.fillStyle = "#aaa";
  c.fillText(sysName + (quadName ? " > " + quadName : ""), 8, 12);

  // Credits
  c.fillStyle = "#ffcc00";
  c.textAlign = "right";
  c.fillText(credits.toLocaleString() + " SC", gw - 8, 12);

  // Status line
  c.textAlign = "center";
  if (_uniInCombat) {
    c.fillStyle = "#ff4444";
    c.font = "bold 11px monospace";
    c.fillText("COMBAT - Cannot quantum travel", gw / 2, 12);
  }

  // Fuel bar (bottom left area, above Arena boost bar position)
  const fuelX = 8, fuelY = gh - 90, fuelW = 150, fuelH = 10;
  c.fillStyle = "#222";
  c.fillRect(fuelX, fuelY, fuelW, fuelH);
  const fuelFrac = Math.max(0, player.fuel / (player.fuelMax || 50));
  c.fillStyle = fuelFrac > 0.3 ? "#0af" : fuelFrac > 0.1 ? "#ff8800" : "#ff4444";
  c.fillRect(fuelX, fuelY, fuelW * fuelFrac, fuelH);
  c.fillStyle = "#aaa";
  c.font = "9px monospace";
  c.textAlign = "left";
  c.fillText("FUEL " + Math.floor(player.fuel) + "/" + (player.fuelMax || 50), fuelX, fuelY + fuelH + 10);

  // Cargo indicator
  const cargoStr = "CARGO " + _uniCargoCount() + "/" + (player.cargoCapacity || 2);
  c.fillText(cargoStr, fuelX, fuelY + fuelH + 22);
  if (player.cargo && player.cargo.length > 0) {
    c.fillStyle = "#777";
    const summary = player.cargo.map(ci => ci.commodity + "x" + ci.quantity).join(" ");
    c.fillText(summary, fuelX, fuelY + fuelH + 34);
  }

  // Mining/Salvage hint
  if (player.miningPower > 0 || uniWrecks.length > 0) {
    c.fillStyle = "#ffaa00";
    const hint = uniWrecks.length > 0 ? "[H] Salvage wrecks" : "[H] Mine asteroids";
    c.fillText(hint, fuelX + fuelW + 16, fuelY + 10);
  }

  // Mission tracker (right side) — shows progress
  const world2 = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  const activeMissions = world2 ? (world2.player.activeMissions || []) : [];
  if (activeMissions.length > 0) {
    const mPanelW = 210, mPanelX = gw - mPanelW - 8, mPanelY = 36;
    const mPanelH = Math.min(activeMissions.length * 42 + 22, 240);
    c.fillStyle = "rgba(0,0,0,0.55)";
    c.fillRect(mPanelX, mPanelY, mPanelW, mPanelH);
    c.strokeStyle = "rgba(100,120,160,0.3)"; c.lineWidth = 1;
    c.strokeRect(mPanelX, mPanelY, mPanelW, mPanelH);
    c.fillStyle = "#888"; c.font = "bold 9px monospace"; c.textAlign = "left";
    c.fillText("MISSIONS", mPanelX + 6, mPanelY + 12);

    let mcy = mPanelY + 22;
    const typeColors = { bounty: "#ff4444", delivery: "#4488ff", mining: "#ffaa00", explore: "#44ffaa", salvage: "#aa8844" };
    activeMissions.forEach((m, i) => {
      if (mcy > mPanelY + mPanelH - 15) return;
      const prog = m.progress || 0;
      const goal = m.goal || 1;
      const frac = Math.min(1, prog / goal);
      const isComplete = m.status === "complete";

      // Type + title
      c.fillStyle = typeColors[m.type] || "#888"; c.font = "bold 8px monospace";
      c.fillText(m.type.toUpperCase(), mPanelX + 6, mcy);
      c.fillStyle = isComplete ? "#0f0" : "#ccc"; c.font = "9px monospace";
      c.fillText(m.title, mPanelX + 56, mcy);

      // Progress bar
      const barX = mPanelX + 6, barY = mcy + 4, barW = mPanelW - 60, barH = 7;
      c.fillStyle = "#1a1a2a"; c.fillRect(barX, barY, barW, barH);
      c.fillStyle = isComplete ? "#00ff88" : typeColors[m.type] || "#0af";
      c.fillRect(barX, barY, barW * frac, barH);

      // Progress text
      c.fillStyle = isComplete ? "#0f0" : "#aaa"; c.font = "bold 8px monospace";
      c.textAlign = "right";
      c.fillText(isComplete ? "DONE!" : prog + "/" + goal, mPanelX + mPanelW - 6, mcy + 10);
      c.textAlign = "left";

      // Reward
      c.fillStyle = "#ffcc00"; c.font = "7px monospace";
      c.fillText(m.reward + " SC", mPanelX + 6, mcy + 22);

      if (isComplete) {
        c.fillStyle = "#0f0"; c.font = "bold 7px monospace";
        c.fillText("Dock to turn in!", mPanelX + 60, mcy + 22);
      }

      mcy += 38;
    });
  }

  c.textAlign = "left";
}

function _uniCargoCount() {
  if (typeof player === "undefined" || !player || !player.cargo) return 0;
  return player.cargo.reduce((sum, c) => sum + c.quantity, 0);
}

// Safe cargo add — respects capacity, returns amount actually added
function _uniAddCargo(commodity, qty) {
  if (typeof player === "undefined" || !player) return 0;
  if (!player.cargo) player.cargo = [];
  const cap = player.cargoCapacity || 2;
  const cur = _uniCargoCount();
  const space = Math.max(0, cap - cur);
  const toAdd = Math.min(qty, space);
  if (toAdd <= 0) return 0;
  const existing = player.cargo.find(c => c.commodity === commodity);
  if (existing) existing.quantity += toAdd;
  else player.cargo.push({ commodity, quantity: toAdd });
  return toAdd;
}

// ── MINING MINIGAME ───────────────────────────────────────────
// State
let _uniMiningMinigame = null; // null or { ast, phase, cursorPos, cursorDir, sweetSpot, sweetSpotSize, strikesLeft, result }
// _uniMiningTarget and _uniMiningProgress already declared at top of file
// UNI_MINE_RATE already declared at top of file

function _uniUpdateMining() {
  if (typeof player === "undefined" || !player) return;
  if (_uniMiningMinigame) { _uniTickMiningMinigame(); return; }

  // Any ship can try to mine, but miningPower 0 = very small sweet spot
  const k = typeof keys !== "undefined" ? keys : {};
  const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
  const mineRange = 160;

  let nearest = null, nearestDist = mineRange;
  uniAsteroids.forEach(ast => {
    if (ast.depleted) return;
    if (ast.locked && !ast.hacked) return; // private mine locked
    const d = Math.hypot(ast.x - pcx, ast.y - pcy);
    if (d < nearestDist) { nearestDist = d; nearest = ast; }
  });

  if (nearest && k["KeyH"]) {
    k["KeyH"] = false;
    if (_uniCargoCount() >= player.cargoCapacity) {
      if (typeof showSpecialToast === "function") showSpecialToast("Cargo full!");
      return;
    }
    // Check miningPower requirement
    const def = typeof COMMODITY_DEFS !== "undefined" ? COMMODITY_DEFS[nearest.oreType] : null;
    const minPow = def?.miningPowerMin || 0;
    if ((player.miningPower || 0) < minPow) {
      if (typeof showSpecialToast === "function") showSpecialToast("Need mining power " + minPow + "+ to mine " + (def?.name || nearest.oreType));
      return;
    }
    _uniStartMiningMinigame(nearest);
  }
}

function _uniStartMiningMinigame(ast) {
  const mPow = player.miningPower || 0;
  // Sweet spot size: bigger ship miningPower = easier
  const sweetSize = Math.max(0.08, 0.22 - (ast.maxStrikes || 3) * 0.02 + mPow * 0.04);
  _uniMiningMinigame = {
    ast,
    cursorPos: 0,      // 0..1 along the bar
    cursorDir: 1,
    cursorSpeed: 0.008 + Math.random() * 0.006,
    sweetSpot: 0.2 + Math.random() * 0.6, // random position 0..1
    sweetSpotSize: sweetSize,
    strikesLeft: ast.maxStrikes || 3,
    phase: "swinging", // swinging | result
    resultTimer: 0,
    lastResult: null,
    playerLocked: true, // player can't move during minigame
  };
  if (typeof state !== "undefined") window._uniMiningPauseState = state;
}

function _uniTickMiningMinigame() {
  const mg = _uniMiningMinigame;
  if (!mg) return;

  // Lock player movement
  if (typeof player !== "undefined" && player) {
    player.vx = 0; player.vy = 0;
  }

  if (mg.phase === "swinging") {
    // Move cursor
    mg.cursorPos += mg.cursorDir * mg.cursorSpeed;
    if (mg.cursorPos >= 1) { mg.cursorPos = 1; mg.cursorDir = -1; }
    if (mg.cursorPos <= 0) { mg.cursorPos = 0; mg.cursorDir = 1; }

    // Check for input
    const k = typeof keys !== "undefined" ? keys : {};
    const pressed = k["KeyH"] || k["Space"] || window._uniMinePressed;
    window._uniMinePressed = false;

    if (pressed) {
      k["KeyH"] = false; k["Space"] = false;
      const dist = Math.abs(mg.cursorPos - mg.sweetSpot);
      const hit = dist < mg.sweetSpotSize / 2;
      const glance = !hit && dist < mg.sweetSpotSize;

      if (hit) {
        mg.lastResult = "hit";
        mg.ast.strikes = (mg.ast.strikes || 0) + 1;
        mg.strikesLeft--;
        // Check if done
        if (mg.strikesLeft <= 0) {
          _uniCompleteMining(mg.ast);
          _uniMiningMinigame = null;
          return;
        }
        // New sweet spot position for next strike
        mg.sweetSpot = 0.15 + Math.random() * 0.70;
        mg.cursorSpeed = 0.008 + Math.random() * 0.007;
      } else if (glance) {
        mg.lastResult = "glance";
        // No strike counted, slight cargo reward
        _uniAddCargo(mg.ast.oreType, 0); // just visual feedback
      } else {
        mg.lastResult = "miss";
      }
      mg.phase = "result";
      mg.resultTimer = 40;
    }
  } else if (mg.phase === "result") {
    mg.resultTimer--;
    if (mg.resultTimer <= 0) {
      mg.phase = "swinging";
      mg.lastResult = null;
    }
  }
}

function _uniCompleteMining(ast) {
  ast.depleted = true;
  _uniAddCargo(ast.oreType, 1 + Math.floor((player.miningPower || 1) / 2));
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (world && typeof addDelta === "function") {
    const deltaKey = _uniCurrentSystem.id + ":" + (_uniCurrentArea?.id || "") + ":" + _uniCurrentQuadrant.id + ":" + ast.id;
    addDelta(world, deltaKey, "depleted", true);
    autoSaveUniverse();
  }
  uniAsteroids = uniAsteroids.filter(a => !a.depleted);
  if (typeof _uniMissionProgress === "function") _uniMissionProgress("mining", 1);
  if (typeof showSpecialToast === "function") showSpecialToast("Ore extracted: " + ast.oreType);
}

// ── PRIVATE MINE HACKING ──────────────────────────────────────
// Detection cone: guards scan in front of them. If player enters cone → alarm.
// Hacking: press H near locked asteroid → minigame. Timed button sequence.

let _uniHackingMinigame = null;
let _uniAlarmActive = false;
let _uniAlarmTimer = 0;
const UNI_ALARM_DURATION = 600; // 10 seconds of alarm before lockout ends
const UNI_HACK_SEQUENCE_LEN = 5; // buttons to press

function _uniCheckGuardDetection() {
  if (typeof player === "undefined" || !player) return;
  if (_uniCurrentQuadrant?.type !== "private_mine") return;
  if (_uniAlarmActive) {
    _uniAlarmTimer--;
    if (_uniAlarmTimer <= 0) {
      _uniAlarmActive = false;
      if (typeof showSpecialToast === "function") showSpecialToast("Alarm expired — area calming down.");
    }
    return;
  }

  const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
  if (typeof enemies === "undefined") return;

  for (const e of enemies) {
    if (!e._uniPatrol || !e.isGuard || e.dead) continue;
    const ecx = e.x + (e.w || 30) / 2, ecy = e.y + (e.h || 30) / 2;
    const dx = pcx - ecx, dy = pcy - ecy;
    const dist = Math.hypot(dx, dy);
    const coneRange = 280;
    const coneAngle = Math.PI / 3; // 60 degree cone
    if (dist > coneRange) continue;
    // Guard facing direction — use patrol path or default forward
    const guardAngle = e._patrolFacing || 0;
    const angleToPlayer = Math.atan2(dy, dx);
    let angleDiff = angleToPlayer - guardAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    if (Math.abs(angleDiff) < coneAngle / 2) {
      // Detected!
      _uniAlarmActive = true;
      _uniAlarmTimer = UNI_ALARM_DURATION;
      if (typeof showSpecialToast === "function") showSpecialToast("⚠ DETECTED — Guards alarmed!");
      // Alert all guards
      enemies.forEach(ge => { if (ge.isGuard) ge.aggroed = true; });
      break;
    }
  }
}

function _uniUpdateHacking() {
  if (!_uniHackingMinigame) {
    // Check if player pressed H near a locked asteroid
    if (_uniCurrentQuadrant?.type !== "private_mine") return;
    if (_uniAlarmActive) return;
    if (_uniMiningMinigame) return;
    const k = typeof keys !== "undefined" ? keys : {};
    if (!k["KeyH"]) return;
    k["KeyH"] = false;
    if (typeof player === "undefined" || !player) return;
    const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
    let nearest = null, nearestDist = 200;
    uniAsteroids.forEach(ast => {
      if (!ast.locked || ast.hacked || ast.depleted) return;
      const d = Math.hypot(ast.x - pcx, ast.y - pcy);
      if (d < nearestDist) { nearestDist = d; nearest = ast; }
    });
    if (!nearest) return;
    _uniStartHackingMinigame(nearest);
    return;
  }

  // Tick hacking minigame timer
  const mg = _uniHackingMinigame;
  mg.timeLeft--;
  if (mg.timeLeft <= 0) {
    _uniCloseHackingMinigame(false);
    if (typeof showSpecialToast === "function") showSpecialToast("Hack failed — timed out!");
  }
}

function _uniStartHackingMinigame(ast) {
  const KEYS = ["Q", "W", "E", "A", "S"];
  const sequence = [];
  for (let i = 0; i < UNI_HACK_SEQUENCE_LEN; i++) {
    sequence.push(KEYS[Math.floor(Math.random() * KEYS.length)]);
  }
  _uniHackingMinigame = {
    ast,
    sequence,
    currentIdx: 0,
    timeLeft: 300, // 5 seconds
    maxTime: 300,
    failed: false,
    panelW: 320, panelH: 200,
    panelX: 0, panelY: 0,
  };
}

function _uniCloseHackingMinigame(success) {
  if (!_uniHackingMinigame) return;
  const mg = _uniHackingMinigame;
  if (success) {
    mg.ast.locked = false;
    mg.ast.hacked = true;
    if (typeof showSpecialToast === "function") showSpecialToast("Device hacked — asteroid unlocked!");
  } else {
    // Failed hack triggers alarm
    _uniAlarmActive = true;
    _uniAlarmTimer = UNI_ALARM_DURATION;
    if (typeof enemies !== "undefined") enemies.forEach(e => { if (e.isGuard) e.aggroed = true; });
    if (typeof showSpecialToast === "function") showSpecialToast("⚠ HACK FAILED — Guards alarmed!");
  }
  _uniHackingMinigame = null;
}

function _uniRenderHackingMinigame(c, gw, gh) {
  const mg = _uniHackingMinigame;
  if (!mg) return;

  const pw = mg.panelW, ph = mg.panelH;
  const px = (gw - pw) / 2, py = (gh - ph) / 2;
  mg.panelX = px; mg.panelY = py;

  // Panel
  c.save();
  c.fillStyle = "rgba(0,8,0,0.94)";
  c.strokeStyle = "#00ff88"; c.lineWidth = 2;
  c.fillRect(px, py, pw, ph);
  c.strokeRect(px, py, pw, ph);

  // Title
  c.fillStyle = "#00ff88"; c.font = "bold 11px monospace"; c.textAlign = "center";
  c.fillText("HACK DEVICE", px + pw / 2, py + 16);

  // Timer bar
  const tFrac = mg.timeLeft / mg.maxTime;
  const tbX = px + 10, tbY = py + 22, tbW = pw - 20, tbH = 6;
  c.fillStyle = "#111"; c.fillRect(tbX, tbY, tbW, tbH);
  c.fillStyle = tFrac > 0.5 ? "#00ff88" : tFrac > 0.25 ? "#ffaa00" : "#ff4444";
  c.fillRect(tbX, tbY, tbW * tFrac, tbH);

  // Instruction
  c.fillStyle = "#888"; c.font = "9px monospace";
  c.fillText("Press keys in sequence:", px + pw / 2, py + 44);

  // Sequence display
  const keyW = 36, keyH = 36, gap = 8;
  const totalW = mg.sequence.length * (keyW + gap) - gap;
  const startX = px + (pw - totalW) / 2;
  const keyY = py + 52;

  mg.sequence.forEach((key, i) => {
    const kx = startX + i * (keyW + gap);
    const isDone = i < mg.currentIdx;
    const isCurrent = i === mg.currentIdx;
    c.fillStyle = isDone ? "rgba(0,255,100,0.2)" : isCurrent ? "rgba(0,200,255,0.2)" : "rgba(40,40,40,0.8)";
    c.fillRect(kx, keyY, keyW, keyH);
    c.strokeStyle = isDone ? "#00ff88" : isCurrent ? "#00ccff" : "#333";
    c.lineWidth = isCurrent ? 2 : 1;
    c.strokeRect(kx, keyY, keyW, keyH);
    c.fillStyle = isDone ? "#00ff88" : isCurrent ? "#00ccff" : "#555";
    c.font = "bold 16px monospace";
    c.fillText(isDone ? "✓" : key, kx + keyW / 2, keyY + 24);
  });

  // ESC hint
  c.fillStyle = "#444"; c.font = "8px monospace";
  c.fillText("ESC to abort (triggers alarm)", px + pw / 2, py + ph - 8);

  c.restore();
}

// Detection cone rendering (called from uniRenderOverlay)
function _uniRenderDetectionCones(c) {
  if (_uniCurrentQuadrant?.type !== "private_mine") return;
  if (typeof enemies === "undefined") return;
  const cx = window.camX || 0, cy = window.camY || 0;

  enemies.forEach(e => {
    if (!e._uniPatrol || !e.isGuard || e.dead) return;
    const ecx = e.x + (e.w || 30) / 2 - cx;
    const ecy = e.y + (e.h || 30) / 2 - cy;
    const guardAngle = e._patrolFacing || 0;
    const coneAngle = Math.PI / 3;
    const coneRange = 280;
    c.save();
    c.globalAlpha = _uniAlarmActive ? 0.35 : 0.15;
    c.fillStyle = _uniAlarmActive ? "#ff2222" : "#ffcc00";
    c.beginPath();
    c.moveTo(ecx, ecy);
    c.arc(ecx, ecy, coneRange, guardAngle - coneAngle / 2, guardAngle + coneAngle / 2);
    c.closePath();
    c.fill();
    c.restore();
  });

  // Alarm indicator
  if (_uniAlarmActive) {
    const pulse = 0.5 + 0.5 * Math.sin(Date.now() * 0.01);
    c.save();
    c.fillStyle = "rgba(255,0,0," + (pulse * 0.12) + ")";
    c.fillRect(0, 0, typeof GAME_W !== "undefined" ? GAME_W : 1280, typeof GAME_H !== "undefined" ? GAME_H : 720);
    c.fillStyle = "rgba(255,80,80," + (0.6 + pulse * 0.4) + ")";
    c.font = "bold 14px monospace"; c.textAlign = "center";
    c.fillText("⚠ ALARM ACTIVE — " + Math.ceil(_uniAlarmTimer / 60) + "s", (typeof GAME_W !== "undefined" ? GAME_W : 1280) / 2, 40);
    c.textAlign = "left";
    c.restore();
  }
}

// Handle hacking keypress
function _uniHandleHackKey(key) {
  if (!_uniHackingMinigame) return false;
  const mg = _uniHackingMinigame;
  const expected = mg.sequence[mg.currentIdx];
  if (key === expected) {
    mg.currentIdx++;
    if (mg.currentIdx >= mg.sequence.length) {
      _uniCloseHackingMinigame(true);
    }
  } else {
    // Wrong key — fail immediately
    _uniCloseHackingMinigame(false);
  }
  return true;
}


// Center panel, game keeps running, player locked.
// Shows a debris shape made of filled polygons.
// Player holds mouse/finger and drags — a circle eraser strips the shape.
// Progress = how much of the shape has been erased.
// Reach threshold = loot awarded.

let _uniSalvageMinigame = null;

function _uniGenerateDebrisShape(wrk) {
  // Generate an irregular debris silhouette as a set of filled triangles
  // that the player needs to erase with the circle brush
  const isMilitary = wrk.isMilitary;
  const cx = 160, cy = 110; // center of the panel content area
  const scale = isMilitary ? 1.3 : 1.0;
  const pieces = [];
  // Main hull chunk
  const hullPts = [];
  const numPts = 7 + Math.floor(Math.random() * 5);
  for (let i = 0; i < numPts; i++) {
    const angle = (i / numPts) * Math.PI * 2;
    const r = (35 + Math.random() * 25) * scale;
    hullPts.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r });
  }
  pieces.push({ pts: hullPts, color: isMilitary ? "#556677" : "#665544" });

  // Detached fragment chunks
  const fragCount = 2 + Math.floor(Math.random() * 3);
  for (let f = 0; f < fragCount; f++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = (50 + Math.random() * 30) * scale;
    const fx = cx + Math.cos(angle) * dist;
    const fy = cy + Math.sin(angle) * dist;
    const pts = [];
    const fPts = 4 + Math.floor(Math.random() * 3);
    for (let i = 0; i < fPts; i++) {
      const a = (i / fPts) * Math.PI * 2;
      const r = (10 + Math.random() * 12) * scale;
      pts.push({ x: fx + Math.cos(a) * r, y: fy + Math.sin(a) * r });
    }
    pieces.push({ pts, color: isMilitary ? "#445566" : "#554433" });
  }

  // Build a pixel mask — 320x220 offscreen grid of cells (4px each)
  // Each cell is 1 if it's inside any piece, 0 if empty
  const GRID_W = 80, GRID_H = 55, CELL = 4;
  const mask = new Uint8Array(GRID_W * GRID_H);
  let totalFilled = 0;
  for (let gy = 0; gy < GRID_H; gy++) {
    for (let gx = 0; gx < GRID_W; gx++) {
      const px = gx * CELL + CELL / 2;
      const py = gy * CELL + CELL / 2;
      for (const piece of pieces) {
        if (_pointInPolygon(px, py, piece.pts)) {
          mask[gy * GRID_W + gx] = 1;
          totalFilled++;
          break;
        }
      }
    }
  }

  return { pieces, mask, totalFilled, erased: 0, GRID_W, GRID_H, CELL };
}

function _pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
    if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function _uniUpdateSalvaging() {
  if (typeof player === "undefined" || !player) return;
  if (_uniSalvageMinigame) {
    // Lock player during minigame
    player.vx = 0; player.vy = 0;
    return;
  }

  const k = typeof keys !== "undefined" ? keys : {};
  const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
  const salvageRange = 160;

  let nearest = null, nearestDist = salvageRange;
  uniWrecks.forEach(wrk => {
    if (wrk.salvaged) return;
    const d = Math.hypot(wrk.x - pcx, wrk.y - pcy);
    if (d < nearestDist) { nearestDist = d; nearest = wrk; }
  });

  if (nearest && k["KeyH"]) {
    k["KeyH"] = false;
    if (_uniCargoCount() >= player.cargoCapacity) {
      if (typeof showSpecialToast === "function") showSpecialToast("Cargo full!");
      return;
    }
    _uniStartSalvageMinigame(nearest);
  }
}

function _uniStartSalvageMinigame(wrk) {
  const debris = _uniGenerateDebrisShape(wrk);
  _uniSalvageMinigame = {
    wrk,
    debris,
    mouseDown: false,
    mx: 0, my: 0,
    panelX: 0, panelY: 0, panelW: 340, panelH: 260,
    eraserRadius: wrk.isMilitary ? 14 : 20, // military = harder (smaller eraser)
    threshold: 0.65, // need to erase 65% to complete
  };
}

function _uniCloseSalvageMinigame(completed) {
  if (!_uniSalvageMinigame) return;
  const mg = _uniSalvageMinigame;
  if (completed) {
    const pct = mg.debris.totalFilled > 0 ? mg.debris.erased / mg.debris.totalFilled : 0;
    const loot = mg.wrk.loot || "scrap";
    const fullQty = mg.wrk.lootQty || 1;
    const actualQty = Math.max(1, Math.round(fullQty * Math.min(1, pct / mg.threshold)));
    _uniAddCargo(loot, actualQty);
    mg.wrk.salvaged = true;
    const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
    if (world && typeof addDelta === "function") {
      const dk = _uniCurrentSystem.id + ":" + (_uniCurrentArea?.id || "") + ":" + _uniCurrentQuadrant.id + ":" + mg.wrk.id;
      addDelta(world, dk, "salvaged", true);
      autoSaveUniverse();
    }
    uniWrecks = uniWrecks.filter(w => !w.salvaged);
    if (typeof _uniMissionProgress === "function") _uniMissionProgress("salvage", 1);
    if (typeof showSpecialToast === "function") showSpecialToast("Salvaged: " + actualQty + "x " + loot);
  }
  _uniSalvageMinigame = null;
}

// ── STATION CHECK ─────────────────────────────────────────────

function _uniCheckStation() {
  if (!uniStation || typeof player === "undefined" || !player || _uniInCombat) return;
  const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
  const scx = uniStation.x + uniStation.w / 2, scy = uniStation.y + uniStation.h / 2;
  const dist = Math.hypot(pcx - scx, pcy - scy);

  uniStation._playerNear = dist < uniStation.dockRange;

  const k = typeof keys !== "undefined" ? keys : {};
  if (uniStation._playerNear && k["KeyE"]) {
    k["KeyE"] = false;
    _uniDockedStation = uniStation.data;
    _uniStationTab = "trading";
    _uniTradeSelected = 0;
    _uniAvailableMissions = null;
    _uniMissionSelected = -1;
    _uniCheckDeliveryMissions(uniStation.data.id);
    uniState = "docked";
    if (typeof state !== "undefined") setState("menu");
    if (typeof autoSaveUniverse === "function") autoSaveUniverse();
    _startUniMapLoop();
  }
}

// ── WORMHOLE CHECK ────────────────────────────────────────────

function _uniCheckWormhole() {
  if (!uniWormhole || typeof player === "undefined" || !player || _uniInCombat) return;
  const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
  const wcx = uniWormhole.x + uniWormhole.w / 2, wcy = uniWormhole.y + uniWormhole.h / 2;
  const dist = Math.hypot(pcx - wcx, pcy - wcy);

  uniWormhole._playerNear = dist < uniWormhole.enterRange;

  const k = typeof keys !== "undefined" ? keys : {};
  if (uniWormhole._playerNear && k["KeyE"]) {
    k["KeyE"] = false;
    // Travel to destination system's wormhole area
    uniStartWormhole(uniWormhole.toSystem);
  }
}

// ── POI CHECK ─────────────────────────────────────────────────

function _uniCheckPOIs() {
  if (typeof player === "undefined" || !player) return;
  const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
  uniPOIs.forEach(poi => {
    if (poi.discovered) return;
    const scanDist = poi.type === "anomaly" ? (poi.scanRange || 180) : (player.scanRange || 100) * 0.5;
    if (Math.hypot(poi.x - pcx, poi.y - pcy) < scanDist) {
      poi.discovered = true;
      const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
      if (world && typeof addDelta === "function") {
        const deltaKey = _uniCurrentSystem.id + ":" + (_uniCurrentArea?.id || "") + ":" + _uniCurrentQuadrant.id + ":" + poi.id;
        addDelta(world, deltaKey, "discovered", true);
      }
      if (poi.type === "anomaly" && poi.missionId) {
        // Only advance the specific explore mission this anomaly belongs to
        if (world && world.player.activeMissions) {
          const m = world.player.activeMissions.find(m => m.id === poi.missionId && m.status === "active");
          if (m) {
            m.progress = Math.min((m.progress || 0) + 1, m.goal);
            if (m.progress >= m.goal) m.status = "complete";
            if (typeof autoSaveUniverse === "function") autoSaveUniverse();
            // Show scan notification
            if (typeof showSpecialToast === "function") showSpecialToast("📡 Anomaly scanned! Mission updated.");
          }
        }
      }
    }
  });
}

// ── MISSION PROGRESS TRACKING ─────────────────────────────────
// Call these from gameplay events to advance mission progress.

function _uniMissionProgress(type, amount) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (!world || !world.player.activeMissions) return;
  world.player.activeMissions.forEach(m => {
    if (m.status !== "active" || m.type !== type) return;
    m.progress = Math.min((m.progress || 0) + amount, m.goal);
    if (m.progress >= m.goal) m.status = "complete";
  });
}

// Called when docking at a station — completes delivery missions if at a different station
function _uniCheckDeliveryMissions(stationId) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (!world || !world.player.activeMissions) return;
  world.player.activeMissions.forEach(m => {
    if (m.status !== "active" || m.type !== "delivery") return;
    // Delivery is complete if you dock at any station OTHER than where you accepted it
    // AND you have the required commodity in cargo
    if (stationId !== m.originStation) {
      const hasCommodity = player && player.cargo && player.cargo.some(c => c.commodity === m.deliveryCommodity && c.quantity > 0);
      if (hasCommodity) {
        // Remove one unit of the delivery commodity
        const item = player.cargo.find(c => c.commodity === m.deliveryCommodity);
        if (item) { item.quantity -= 1; if (item.quantity <= 0) player.cargo = player.cargo.filter(c => c.quantity > 0); }
        m.progress = m.goal;
        m.status = "complete";
      }
    }
  });
}

// Turn in completed missions at a station — gives rewards
function _uniTurnInMission(missionIdx) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (!world || !world.player.activeMissions) return false;
  const m = world.player.activeMissions[missionIdx];
  if (!m || m.status !== "complete") return false;

  // Reward credits
  world.player.credits += m.reward;
  if (window._activeUniverse) window._activeUniverse.player.credits = world.player.credits;

  // Reward rep — apply to the station's faction
  if (m.repReward && typeof changePlayerRep === "function") {
    const stationFaction = _uniDockedStation?.faction || "civilian";
    // Map station faction to rep faction
    const repFaction = stationFaction === "civilian" || stationFaction === "warden" ? "warden"
      : stationFaction === "harvester" ? "harvester"
      : stationFaction === "eldritch" ? "eldritch"
      : null;
    if (repFaction) changePlayerRep(world, repFaction, m.repReward);
  }

  // Remove from active
  world.player.activeMissions.splice(missionIdx, 1);
  if (typeof autoSaveUniverse === "function") autoSaveUniverse();
  return true;
}

// ── MAP KEY HANDLING (from flying) ────────────────────────────

function _uniCheckMapKey() {
  if (uniState !== "flying") return;
  const k = typeof keys !== "undefined" ? keys : {};
  if (k["Escape"] && !_uniInCombat) {
    k["Escape"] = false;
    uniState = "map";
    if (typeof state !== "undefined") setState("menu");
    _uniMapLevel = "quadrant";
    _startUniMapLoop();
  }
}

// ── QUANTUM TRAVEL ────────────────────────────────────────────

let _uniQuantumPhase = ""; // "launch" | "travel" | "arrive"
const UNI_QT_LAUNCH = 50;  // frames for launch phase
const UNI_QT_TRAVEL = 120; // frames for travel cutscene
const UNI_QT_ARRIVE = 60;  // frames for arrive phase

// ── NPC WAR SYSTEM ────────────────────────────────────────────

function _uniTickWarSystem(world) {
  if (!world || typeof WAR_CONFIG === "undefined" || typeof SYSTEM_DEFS === "undefined") return;
  const uni = window._activeUniverse;
  if (!uni) return;

  // Tick down active wars
  if (!world.activeWars) world.activeWars = [];
  if (!world.systemWarCooldowns) world.systemWarCooldowns = {};

  world.activeWars = world.activeWars.filter(war => {
    war.jumpsRemaining = (war.jumpsRemaining || 1) - 1;
    if (war.jumpsRemaining <= 0) {
      // Auto-resolve: weighted random based on influence
      const inf = world.factionInfluence?.[war.systemId] || SYSTEM_START_INFLUENCE[war.systemId] || {};
      const atkInf = inf[war.attackerFaction] || 10;
      const defInf = inf[war.defenderFaction] || 10;
      const atkWins = Math.random() < atkInf / (atkInf + defInf);
      _uniApplyWarResult(world, war.systemId, atkWins ? war.attackerFaction : war.defenderFaction,
        atkWins ? war.defenderFaction : war.attackerFaction);
      // Set cooldown
      world.systemWarCooldowns[war.systemId] = WAR_CONFIG.cooldownJumps;
      return false; // remove from active
    }
    return true;
  });

  // Tick down cooldowns
  for (const sysId of Object.keys(world.systemWarCooldowns)) {
    world.systemWarCooldowns[sysId]--;
    if (world.systemWarCooldowns[sysId] <= 0) delete world.systemWarCooldowns[sysId];
  }

  // Maybe start a new war
  if (world.activeWars.length < WAR_CONFIG.maxActiveWars && Math.random() < WAR_CONFIG.chancePerJump) {
    _uniTryStartWar(world, uni);
  }
}

function _uniTryStartWar(world, uni) {
  // Find eligible border systems
  const eligible = [];
  for (const [sysId, sysDef] of Object.entries(SYSTEM_DEFS)) {
    if (world.systemWarCooldowns?.[sysId]) continue;
    if (world.activeWars?.some(w => w.systemId === sysId)) continue;
    // Check if any connected system has a different faction
    const hasBorder = sysDef.connections.some(connId => {
      const connDef = SYSTEM_DEFS[connId];
      return connDef && connDef.defaultFaction !== sysDef.defaultFaction;
    });
    if (!hasBorder) continue;
    eligible.push({ sysId, sysDef });
  }
  if (eligible.length === 0) return;

  const pick = eligible[Math.floor(Math.random() * eligible.length)];
  const defFaction = pick.sysDef.defaultFaction;

  // Pick an attacking faction from connected systems
  const attackers = pick.sysDef.connections
    .map(id => SYSTEM_DEFS[id]?.defaultFaction)
    .filter(f => f && f !== defFaction && f !== "civilian");
  if (attackers.length === 0) return;
  const atkFaction = attackers[Math.floor(Math.random() * attackers.length)];

  const duration = WAR_CONFIG.durationMinJumps +
    Math.floor(Math.random() * (WAR_CONFIG.durationMaxJumps - WAR_CONFIG.durationMinJumps + 1));

  const war = {
    systemId: pick.sysId,
    systemName: pick.sysDef.name,
    attackerFaction: atkFaction,
    defenderFaction: defFaction,
    jumpsRemaining: duration,
    playerResolved: false,
  };
  world.activeWars.push(war);

  // Inject a warzone quadrant into the live universe system
  if (uni && uni.systems[pick.sysId]) {
    const sys = uni.systems[pick.sysId];
    const warzoneQuad = {
      id: "warzone_" + pick.sysId + "_" + Date.now(),
      type: "warzone",
      name: "War Zone",
      seed: Math.floor(Math.random() * 0xFFFFFF),
      fixed: false,
      warData: { attackerFaction: atkFaction, defenderFaction: defFaction },
    };
    // Add to first non-station area
    for (const area of Object.values(sys.areas)) {
      if (area.type !== "station" && area.type !== "sun" && area.type !== "wormhole") {
        if (!area.quadrants) area.quadrants = [];
        // Remove old warzone if exists
        area.quadrants = area.quadrants.filter(q => q.type !== "warzone");
        area.quadrants.push(warzoneQuad);
        break;
      }
    }
  }
}

function _uniApplyWarResult(world, systemId, winnerFaction, loserFaction) {
  if (!world.factionInfluence) world.factionInfluence = {};
  if (!world.factionInfluence[systemId]) {
    world.factionInfluence[systemId] = { ...(typeof SYSTEM_START_INFLUENCE !== "undefined" ? (SYSTEM_START_INFLUENCE[systemId] || { warden: 33, harvester: 33, eldritch: 33 }) : { warden: 33, harvester: 33, eldritch: 33 }) };
  }
  const inf = world.factionInfluence[systemId];
  const gain = WAR_CONFIG.influenceGain;
  inf[winnerFaction] = Math.min(100, (inf[winnerFaction] || 0) + gain);
  inf[loserFaction] = Math.max(0, (inf[loserFaction] || 0) - gain);

  // Remove warzone quadrant from live universe
  const uni = window._activeUniverse;
  if (uni && uni.systems[systemId]) {
    for (const area of Object.values(uni.systems[systemId].areas)) {
      if (area.quadrants) area.quadrants = area.quadrants.filter(q => q.type !== "warzone");
    }
  }

  // Check if capital fell
  if (typeof FACTION_CAPITALS !== "undefined") {
    const loserCapital = FACTION_CAPITALS[loserFaction];
    if (loserCapital === systemId && (inf[loserFaction] || 0) < WAR_CONFIG.capitalThreshold) {
      world[loserFaction + "_scattered"] = true;
      if (typeof showSpecialToast === "function")
        showSpecialToast("⚠ " + loserFaction.toUpperCase() + " CAPITAL FALLING!");
    }
  }
}

function getActiveWarsInSystem(world, systemId) {
  if (!world || !world.activeWars) return [];
  return world.activeWars.filter(w => w.systemId === systemId);
}

// ── QUANTUM TRAVEL ────────────────────────────────────────────

function uniStartQuantum(systemId, areaId, quad) {
  const fuelCost = UNI_QUANTUM_FUEL / (typeof player !== "undefined" && player ? player.fuelEfficiency || 1 : 1);
  if (typeof player !== "undefined" && player && player.fuel < fuelCost) return false;
  if (typeof player !== "undefined" && player) player.fuel -= fuelCost;

  _uniQuantumTarget = { systemId, areaId, quadrant: quad };
  _uniQuantumTimer = UNI_QT_LAUNCH;
  _uniQuantumPhase = "launch";
  uniState = "quantum";
  // Stop the map loop — game.js takes over rendering during launch phase
  _stopUniMapLoop();
  // Stay in playing state — game.js renders the current quadrant, we overlay effects
  if (typeof state !== "undefined") setState("playing");
  return true;
}

function uniStartWormhole(toSystemId) {
  const fuelCost = (typeof FUEL_COSTS !== "undefined" ? FUEL_COSTS.wormholeFlat : 10) / (typeof player !== "undefined" && player ? player.fuelEfficiency || 1 : 1);
  if (typeof player !== "undefined" && player && player.fuel < fuelCost) return false;
  if (typeof player !== "undefined" && player) player.fuel -= fuelCost;

  const uni = window._activeUniverse;
  if (!uni || !uni.systems[toSystemId]) return false;

  // Find destination system's wormhole area and its tunnel quadrant
  const destSys = uni.systems[toSystemId];
  let destArea = null, destQuad = null;
  for (const area of Object.values(destSys.areas)) {
    if (area.type === "wormhole") {
      destArea = area;
      destQuad = area.quadrants.find(q => q.type === "wormhole_tunnel");
      break;
    }
  }

  _uniCurrentSystem = destSys;
  _uniMapSelectedSystem = toSystemId;
  _uniQuantumTarget = {
    systemId: toSystemId,
    areaId: destArea?.id || null,
    quadrant: destQuad || null,
    isWormhole: true,
  };
  _uniQuantumTimer = UNI_QT_TRAVEL + 20; // slightly longer for wormholes
  _uniQuantumPhase = "travel";
  uniState = "quantum";
  if (typeof state !== "undefined") setState("menu");
  _startUniMapLoop();
  return true;
}

// Called from uniUpdate (during "playing" state) for launch/arrive phases
function _uniUpdateQuantumInGame() {
  if (uniState !== "quantum") return;
  if (_uniQuantumPhase === "launch") {
    _uniQuantumTimer--;
    if (_uniQuantumTimer <= 0) {
      // Transition to travel phase — switch to cutscene
      _uniQuantumPhase = "travel";
      _uniQuantumTimer = UNI_QT_TRAVEL;
      if (typeof state !== "undefined") setState("menu");
      _startUniMapLoop();
    }
  } else if (_uniQuantumPhase === "arrive") {
    _uniQuantumTimer--;
    if (_uniQuantumTimer <= 0) {
      // Done — back to normal flying
      uniState = "flying";
      _uniQuantumPhase = "";
      _uniQuantumTarget = null;
      if (typeof autoSaveUniverse === "function") autoSaveUniverse();
    }
  }
}

// Called from _uniMapTick for the travel cutscene phase
function _uniUpdateQuantum() {
  if (_uniQuantumPhase !== "travel") return;
  _uniQuantumTimer--;
  if (_uniQuantumTimer <= 0) {
    if (_uniQuantumTarget && _uniQuantumTarget.quadrant) {
      const sys = window._activeUniverse?.systems[_uniQuantumTarget.systemId];
      if (sys) {
        _uniCurrentSystem = sys;
        _uniCurrentArea = sys.areas[_uniQuantumTarget.areaId] || null;
        uniLoadQuadrant(_uniQuantumTarget.quadrant);
        // Increment jump counter and tick war system
        const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
        if (world) {
          world.totalJumps = (world.totalJumps || 0) + 1;
          _uniTickWarSystem(world);
        }
        // Transition to arrive phase — back to in-game
        _uniQuantumPhase = "arrive";
        _uniQuantumTimer = UNI_QT_ARRIVE;
        if (typeof state !== "undefined") setState("playing");
        _stopUniMapLoop();
        _buildUniUI();
      } else {
        uniState = "map"; _uniQuantumPhase = ""; _startUniMapLoop();
      }
    } else {
      // Wormhole — back to map
      uniState = "map"; _uniQuantumPhase = ""; _uniMapLevel = "area"; _startUniMapLoop();
    }
  }
}

// Render QT effects as overlay on top of the quadrant (launch/arrive phases)
function _uniRenderQuantumOverlay(c, gw, gh) {
  if (uniState !== "quantum") return;
  if (_uniQuantumPhase === "launch") {
    const dur = UNI_QT_LAUNCH;
    const pt = 1 - (_uniQuantumTimer / dur); // 0→1
    // Blue energy converging on player
    if (typeof player !== "undefined" && player) {
      const px = player.x + player.w / 2 - (window.camX || 0);
      const py = player.y + player.h / 2 - (window.camY || 0);
      // Rings expanding out
      for (let r = 0; r < 3; r++) {
        c.save(); c.globalAlpha = (1 - pt) * 0.5;
        c.strokeStyle = "#44aaff"; c.lineWidth = 2 + pt * 2;
        const ringR = 20 + r * 20 + pt * 60;
        c.beginPath(); c.arc(px, py, ringR, 0, Math.PI * 2); c.stroke(); c.restore();
      }
      // Particles spiraling in
      c.fillStyle = "#88ccff";
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI * 2 / 16 + _uniFrameCount * 0.15;
        const dist = (1 - pt) * 100 + 15;
        c.globalAlpha = pt * 0.9;
        c.beginPath(); c.arc(px + Math.cos(a) * dist, py + Math.sin(a) * dist, 2 + pt, 0, Math.PI * 2); c.fill();
      }
      c.globalAlpha = 1;
      // Screen tint
      c.save(); c.globalAlpha = pt * 0.15; c.fillStyle = "#0044aa"; c.fillRect(0, 0, gw, gh); c.restore();
      // Text
      c.textAlign = "center"; c.fillStyle = "rgba(0,170,255," + pt + ")"; c.font = "bold 12px monospace";
      c.fillText("QUANTUM DRIVE SPOOLING", gw / 2, 50); c.textAlign = "left";
    }
  } else if (_uniQuantumPhase === "arrive") {
    const dur = UNI_QT_ARRIVE;
    const pt = 1 - (_uniQuantumTimer / dur); // 0→1 as time passes
    const px = typeof player !== "undefined" && player ? player.x + player.w / 2 - (window.camX || 0) : gw / 2;
    const py = typeof player !== "undefined" && player ? player.y + player.h / 2 - (window.camY || 0) : gh / 2;

    // Radial burst from ship center, fading out
    c.save();
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const len = pt * 180;
      const alpha = (1 - pt) * 0.7;
      c.strokeStyle = "rgba(100,200,255," + alpha + ")";
      c.lineWidth = 1.5 - pt;
      c.beginPath();
      c.moveTo(px, py);
      c.lineTo(px + Math.cos(angle) * len, py + Math.sin(angle) * len);
      c.stroke();
    }
    // Expanding ring
    for (let r = 0; r < 3; r++) {
      const ringR = pt * 200 + r * 40;
      const alpha = (1 - pt) * (0.5 - r * 0.12);
      if (alpha <= 0) continue;
      c.globalAlpha = alpha;
      c.strokeStyle = "#44ccff"; c.lineWidth = 2 - r * 0.5;
      c.beginPath(); c.arc(px, py, ringR, 0, Math.PI * 2); c.stroke();
    }
    // Screen flash fading
    c.globalAlpha = (1 - pt) * 0.2;
    c.fillStyle = "#0066ff"; c.fillRect(0, 0, gw, gh);
    c.restore();
    // Text
    c.textAlign = "center"; c.fillStyle = "rgba(0,255,100," + (1 - pt) + ")"; c.font = "bold 12px monospace";
    c.fillText("ARRIVED: " + (_uniCurrentSystem?.name || ""), gw / 2, 50); c.textAlign = "left";
  }
}

function _uniRenderQuantum(c, gw, gh) {
  const totalDur = _uniQuantumTarget?.isWormhole ? (UNI_QT_TRAVEL + 20) : UNI_QT_TRAVEL;
  const pt = Math.min(1, 1 - (_uniQuantumTimer / totalDur));
  const isWH = _uniQuantumTarget?.isWormhole;
  const starColor = isWH ? "rgba(160,100,240," : "rgba(150,180,255,";
  const flashColor = isWH ? "rgba(140,60,220," : "rgba(100,180,255,";
  const textColor = isWH ? "#aa66ee" : "#0af";

  c.fillStyle = isWH ? "#0a001a" : "#000";
  c.fillRect(0, 0, gw, gh);

  // Streaking stars/particles
  for (let i = 0; i < 80; i++) {
    const sx = ((i * 137 + _uniFrameCount * 18) % gw);
    const sy = ((i * 97 + 50) % gh);
    const len = 40 + pt * 120;
    c.strokeStyle = starColor + (0.4 + pt * 0.4) + ")";
    c.lineWidth = 1 + pt;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx - len, sy); c.stroke();
  }

  // Wormhole spiral tunnel effect
  if (isWH) {
    c.save();
    for (let r = 0; r < 5; r++) {
      const ringR = 60 + r * 50 - pt * 30;
      c.globalAlpha = (1 - pt) * 0.2;
      c.strokeStyle = "#8844cc"; c.lineWidth = 2;
      c.beginPath();
      c.ellipse(gw / 2, gh / 2, ringR, ringR * 0.3, _uniFrameCount * 0.03 + r, 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  // Central flash
  const flashR = 30 + pt * gw * 0.2;
  const grad = c.createRadialGradient(gw / 2, gh / 2, 0, gw / 2, gh / 2, Math.max(1, flashR));
  grad.addColorStop(0, flashColor + (0.4 * (1 - pt)) + ")");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = grad;
  c.beginPath(); c.arc(gw / 2, gh / 2, Math.max(1, flashR), 0, Math.PI * 2); c.fill();

  // Text
  c.textAlign = "center";
  c.fillStyle = textColor; c.font = "bold 16px monospace";
  const label = isWH ? "WORMHOLE TRANSIT" : "QUANTUM TRAVEL";
  const dest = _uniQuantumTarget?.quadrant?.name || _uniQuantumTarget?.systemId || "Unknown";
  c.fillText(label, gw / 2, gh / 2 - 15);
  c.fillStyle = "#fff"; c.font = "13px monospace";
  c.fillText(dest, gw / 2, gh / 2 + 8);
  c.textAlign = "left";
}

// ── DOCKED (STATION) UI ───────────────────────────────────────

function uniRenderDockedUI() {
  if (uniState !== "docked" || !_uniDockedStation) return;
  const c = typeof ctx !== "undefined" ? ctx : null;
  if (!c) return;
  const gw = typeof GAME_W !== "undefined" ? GAME_W : 1280;
  const gh = typeof GAME_H !== "undefined" ? GAME_H : 720;

  c.fillStyle = "rgba(0,0,10,0.92)";
  c.fillRect(0, 0, gw, gh);

  const st = _uniDockedStation;
  const panelW = Math.min(620, gw - 30);
  const panelH = Math.min(520, gh - 30);
  const px = (gw - panelW) / 2;
  const py = (gh - panelH) / 2;

  // Panel
  c.fillStyle = "#090914";
  c.fillRect(px, py, panelW, panelH);
  c.strokeStyle = "#0af";
  c.lineWidth = 2;
  c.strokeRect(px, py, panelW, panelH);

  // Station name
  c.textAlign = "center";
  c.fillStyle = "#0af";
  c.font = "bold 18px monospace";
  c.fillText(st.name, gw / 2, py + 26);

  // Tabs as clickable buttons
  const tabs = [
    { id: "trading", label: "TRADE" },
    { id: "refuel", label: "FUEL" },
    { id: "repair", label: "REPAIR" },
    { id: "missions", label: "MISSIONS" },
    { id: "storage", label: "STORAGE" },
    { id: "shipyard", label: "SHIPS" },
  ];
  const tabW = (panelW - 20) / tabs.length;
  window._uniStationTabRects = [];
  tabs.forEach((tab, i) => {
    const tx = px + 10 + i * tabW;
    const ty = py + 38;
    const tw = tabW - 4;
    const th = 26;
    const isActive = tab.id === _uniStationTab;
    c.fillStyle = isActive ? "rgba(0,170,255,0.2)" : "rgba(0,0,0,0.4)";
    c.fillRect(tx, ty, tw, th);
    c.strokeStyle = isActive ? "#0af" : "#333";
    c.lineWidth = 1;
    c.strokeRect(tx, ty, tw, th);
    c.fillStyle = isActive ? "#0af" : "#888";
    c.font = "bold 10px monospace";
    c.fillText(tab.label, tx + tw / 2, ty + 17);
    window._uniStationTabRects.push({ id: tab.id, x: tx, y: ty, w: tw, h: th });
  });

  // Content area
  const contentX = px + 12, contentY = py + 72;
  const contentW = panelW - 24, contentH = panelH - 110;

  c.textAlign = "left";
  if (_uniStationTab === "trading") _uniRenderTrading(c, contentX, contentY, contentW, contentH, st);
  else if (_uniStationTab === "refuel") _uniRenderRefuel(c, contentX, contentY, contentW, contentH);
  else if (_uniStationTab === "repair") _uniRenderRepair(c, contentX, contentY, contentW, contentH);
  else if (_uniStationTab === "missions") _uniRenderMissions(c, contentX, contentY, contentW, contentH, st);
  else if (_uniStationTab === "storage") _uniRenderStorage(c, contentX, contentY, contentW, contentH, st);
  else if (_uniStationTab === "shipyard") _uniRenderShipyard(c, contentX, contentY, contentW, contentH);

  // Undock button
  const btnW = 140, btnH = 28;
  const btnX = px + (panelW - btnW) / 2, btnY = py + panelH - btnH - 8;
  c.fillStyle = "rgba(255,80,80,0.12)";
  c.fillRect(btnX, btnY, btnW, btnH);
  c.strokeStyle = "#f44";
  c.lineWidth = 1;
  c.strokeRect(btnX, btnY, btnW, btnH);
  c.fillStyle = "#f44";
  c.font = "bold 11px monospace";
  c.textAlign = "center";
  c.fillText("UNDOCK", px + panelW / 2, btnY + 18);
  window._uniUndockRect = { x: btnX, y: btnY, w: btnW, h: btnH };
  c.textAlign = "left";
}

// ── TRADING ───────────────────────────────────────────────────

function _uniRenderTrading(c, x, y, w, h, station) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  const credits = world ? world.player.credits : 0;
  const commodities = typeof COMMODITY_DEFS !== "undefined" ? COMMODITY_DEFS : {};
  const stationId = station.id;
  const stationSeed = typeof deriveEntitySeed === "function" ? deriveEntitySeed(world?.masterSeed || 0, stationId) : 0;

  c.fillStyle = "#fff";
  c.font = "bold 12px monospace";
  c.fillText("Credits: " + credits.toLocaleString() + " SC", x, y + 14);
  c.textAlign = "right";
  c.fillText("Cargo: " + _uniCargoCount() + "/" + ((typeof player !== "undefined" && player) ? player.cargoCapacity : 0), x + w, y + 14);
  c.textAlign = "left";

  const comKeys = Object.keys(commodities);
  const rowH = 26;
  let cy = y + 34;

  // Header
  c.fillStyle = "#555";
  c.font = "10px monospace";
  c.fillText("ITEM", x, cy);
  c.fillText("BUY", x + 150, cy);
  c.fillText("SELL", x + 210, cy);
  c.fillText("STOCK", x + 270, cy);
  c.fillText("HAVE", x + 320, cy);
  cy += 16;

  window._uniTradeRows = [];

  comKeys.forEach((key, idx) => {
    if (cy > y + h - 50) return;
    const def = commodities[key];
    const isSalvageOnly = !!def.salvageOnly;

    const buyPrice = typeof calculatePrice === "function"
      ? calculatePrice(key, stationSeed, 1, 1)
      : def.basePrice;
    const sellPrice = typeof getSellPrice === "function"
      ? getSellPrice(key, stationSeed, 1, 1)
      : Math.round(buyPrice * (def.sellMult || 0.55));

    const stock = isSalvageOnly ? 0 : (typeof getStationStock === "function" && world ? getStationStock(world, stationId, key) : 50);
    const playerHas = (typeof player !== "undefined" && player && player.cargo) ? player.cargo.find(ci => ci.commodity === key) : null;
    const playerQty = playerHas ? playerHas.quantity : 0;
    const isSelected = idx === _uniTradeSelected;

    // Skip commodities with no stock to buy and none in player cargo
    if (isSalvageOnly && playerQty === 0) return;

    if (isSelected) { c.fillStyle = "rgba(0,170,255,0.1)"; c.fillRect(x - 2, cy - 12, w + 4, rowH); }

    window._uniTradeRows.push({ idx, key, y1: cy - 12, y2: cy - 12 + rowH, x, w, price: buyPrice, sellPrice, stock, playerQty });

    // Item name — color by rarity
    const rarityColor = def.rarity === "exotic" ? "#ff88ff" : def.rarity === "rare" ? "#ffcc44" : def.rarity === "uncommon" ? "#88aaff" : "#ccc";
    c.fillStyle = isSelected ? "#fff" : rarityColor;
    c.font = "11px monospace";
    c.fillText(def.name + (isSalvageOnly ? " *" : ""), x, cy);

    // Buy price — show N/A for salvage-only
    c.fillStyle = isSalvageOnly ? "#444" : "#aaffaa";
    c.fillText(isSalvageOnly ? "N/A" : buyPrice + " SC", x + 150, cy);

    // Sell price — always shown
    c.fillStyle = "#ffaa44";
    c.fillText(sellPrice + " SC", x + 210, cy);

    // Stock
    c.fillStyle = "#aaa";
    c.fillText(isSalvageOnly ? "-" : stock.toString(), x + 270, cy);

    // Player qty
    c.fillStyle = playerQty > 0 ? "#ffaa00" : "#555";
    c.fillText(playerQty.toString(), x + 320, cy);

    // Buy/Sell buttons for selected row
    if (isSelected) {
      const canBuy = !isSalvageOnly && stock > 0 && credits >= buyPrice && _uniCargoCount() < ((typeof player !== "undefined" && player) ? player.cargoCapacity : 0);
      const canSell = playerQty > 0;
      const buyX = x + 360, buyY = cy - 10, buyW = 46, buyH = 18;
      const sellX = buyX + buyW + 4, sellY = buyY, sellW = 46, sellH = 18;

      // Buy button (hidden/greyed for salvage-only)
      c.fillStyle = canBuy ? "rgba(0,255,100,0.15)" : "rgba(30,30,30,0.4)";
      c.fillRect(buyX, buyY, buyW, buyH);
      c.strokeStyle = canBuy ? "#0f0" : "#222";
      c.lineWidth = 1; c.strokeRect(buyX, buyY, buyW, buyH);
      c.fillStyle = canBuy ? "#0f0" : "#333";
      c.font = "bold 9px monospace";
      c.fillText(isSalvageOnly ? "---" : "BUY", buyX + 10, buyY + 13);

      // Sell button
      c.fillStyle = canSell ? "rgba(255,130,0,0.15)" : "rgba(30,30,30,0.4)";
      c.fillRect(sellX, sellY, sellW, sellH);
      c.strokeStyle = canSell ? "#ff8800" : "#222";
      c.strokeRect(sellX, sellY, sellW, sellH);
      c.fillStyle = canSell ? "#ff8800" : "#333";
      c.fillText("SELL", sellX + 9, sellY + 13);

      window._uniTradeBuyRect = canBuy ? { x: buyX, y: buyY, w: buyW, h: buyH, key, price: buyPrice } : null;
      window._uniTradeSellRect = canSell ? { x: sellX, y: sellY, w: sellW, h: sellH, key, price: buyPrice } : null;
    }
    cy += rowH;
  });

  // Legend
  c.fillStyle = "#444"; c.font = "9px monospace";
  c.fillText("* Salvage-only — cannot be purchased", x, y + h - 8);
}

function _uniTradeBuy(commodityKey, price, stationId) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (!world || typeof player === "undefined" || !player) return;
  // Recalculate price with correct seed to match what was displayed
  const stationSeed = typeof deriveEntitySeed === "function" ? deriveEntitySeed(world.masterSeed || 0, stationId) : 0;
  const actualPrice = typeof calculatePrice === "function" ? calculatePrice(commodityKey, stationSeed, 1, 1) : price;
  if (world.player.credits < actualPrice || _uniCargoCount() >= player.cargoCapacity) return;
  const stock = typeof getStationStock === "function" ? getStationStock(world, stationId, commodityKey) : 0;
  if (stock <= 0) return;
  world.player.credits -= actualPrice;
  if (window._activeUniverse) window._activeUniverse.player.credits = world.player.credits;
  if (typeof modifyStationStock === "function") modifyStationStock(world, stationId, commodityKey, -1);
  _uniAddCargo(commodityKey, 1);
}

function _uniTradeSell(commodityKey, price, stationId) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (!world || typeof player === "undefined" || !player) return;
  const existing = player.cargo.find(ci => ci.commodity === commodityKey);
  if (!existing || existing.quantity <= 0) return;
  // Use same seed as render so displayed sell price matches actual payout
  const stationSeed = typeof deriveEntitySeed === "function" ? deriveEntitySeed(world.masterSeed || 0, stationId) : 0;
  const actualSellPrice = typeof getSellPrice === "function"
    ? getSellPrice(commodityKey, stationSeed, 1, 1)
    : Math.floor(price * 0.55);
  world.player.credits += actualSellPrice;
  if (window._activeUniverse) window._activeUniverse.player.credits = world.player.credits;
  if (typeof modifyStationStock === "function") modifyStationStock(world, stationId, commodityKey, 1);
  existing.quantity -= 1;
  if (existing.quantity <= 0) player.cargo = player.cargo.filter(ci => ci.quantity > 0);
}

// ── REFUEL ────────────────────────────────────────────────────

function _uniRenderRefuel(c, x, y, w, h) {
  if (typeof player === "undefined" || !player) return;
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  const credits = world ? world.player.credits : 0;
  const fuelNeeded = (player.fuelMax || 50) - player.fuel;
  const pricePerUnit = typeof FUEL_COSTS !== "undefined" ? FUEL_COSTS.refuelPricePerUnit : 2;
  const totalCost = Math.ceil(fuelNeeded * pricePerUnit);
  const canRefuel = fuelNeeded > 0.5 && credits >= totalCost;

  c.textAlign = "center";
  c.fillStyle = "#fff";
  c.font = "bold 16px monospace";
  c.fillText("REFUEL", x + w / 2, y + 24);

  // Fuel bar
  const barW = w * 0.6, barH = 24;
  const barX = x + (w - barW) / 2, barY = y + 44;
  c.fillStyle = "#222"; c.fillRect(barX, barY, barW, barH);
  const fuelFrac = player.fuel / (player.fuelMax || 50);
  c.fillStyle = fuelFrac > 0.5 ? "#0af" : fuelFrac > 0.2 ? "#ff8800" : "#ff4444";
  c.fillRect(barX, barY, barW * fuelFrac, barH);
  c.strokeStyle = "#444"; c.strokeRect(barX, barY, barW, barH);
  c.fillStyle = "#fff"; c.font = "12px monospace";
  c.fillText(Math.floor(player.fuel) + " / " + (player.fuelMax || 50), x + w / 2, barY + 17);

  c.fillStyle = "#aaa"; c.font = "12px monospace";
  c.fillText("Cost: " + totalCost + " SC", x + w / 2, barY + 50);

  // Refuel button
  const btnW = 160, btnH = 34;
  const btnX = x + (w - btnW) / 2, btnY = barY + 70;
  c.fillStyle = canRefuel ? "rgba(0,170,255,0.2)" : "rgba(50,50,50,0.3)";
  c.fillRect(btnX, btnY, btnW, btnH);
  c.strokeStyle = canRefuel ? "#0af" : "#555";
  c.strokeRect(btnX, btnY, btnW, btnH);
  c.fillStyle = canRefuel ? "#0af" : "#555";
  c.font = "bold 13px monospace";
  c.fillText(fuelNeeded < 0.5 ? "TANK FULL" : "REFUEL", x + w / 2, btnY + 22);
  window._uniRefuelRect = canRefuel ? { x: btnX, y: btnY, w: btnW, h: btnH, cost: totalCost } : null;

  c.textAlign = "left";
}

// ── REPAIR ────────────────────────────────────────────────────

function _uniRenderRepair(c, x, y, w, h) {
  if (typeof player === "undefined" || !player) return;
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  const credits = world ? world.player.credits : 0;
  const hpNeeded = player.maxHp - player.hp;
  const armorNeeded = player.maxArmor - player.armor;
  const repairCost = Math.ceil(hpNeeded * 0.5 + armorNeeded * 0.3);
  const canRepair = (hpNeeded > 0.5 || armorNeeded > 0.5) && credits >= repairCost;

  c.textAlign = "center";
  c.fillStyle = "#fff"; c.font = "bold 16px monospace";
  c.fillText("REPAIR BAY", x + w / 2, y + 24);

  const barW = w * 0.6, barH = 18;
  const barX = x + (w - barW) / 2;

  // HP bar
  const hpY = y + 46;
  c.fillStyle = "#222"; c.fillRect(barX, hpY, barW, barH);
  c.fillStyle = player.hp / player.maxHp > 0.5 ? "#0f0" : "#ff4444";
  c.fillRect(barX, hpY, barW * Math.max(0, player.hp / player.maxHp), barH);
  c.fillStyle = "#fff"; c.font = "11px monospace";
  c.fillText("HP " + Math.floor(player.hp) + "/" + player.maxHp, x + w / 2, hpY + 14);

  // Armor bar
  const arY = hpY + 28;
  c.fillStyle = "#222"; c.fillRect(barX, arY, barW, barH);
  c.fillStyle = "#ccc";
  c.fillRect(barX, arY, barW * Math.max(0, player.armor / player.maxArmor), barH);
  c.fillStyle = "#fff";
  c.fillText("Armor " + Math.floor(player.armor) + "/" + player.maxArmor, x + w / 2, arY + 14);

  c.fillStyle = "#aaa"; c.font = "12px monospace";
  c.fillText("Repair cost: " + repairCost + " SC", x + w / 2, arY + 44);

  const btnW = 160, btnH = 34;
  const btnX = x + (w - btnW) / 2, btnY = arY + 62;
  c.fillStyle = canRepair ? "rgba(0,255,100,0.15)" : "rgba(50,50,50,0.3)";
  c.fillRect(btnX, btnY, btnW, btnH);
  c.strokeStyle = canRepair ? "#0f0" : "#555";
  c.strokeRect(btnX, btnY, btnW, btnH);
  c.fillStyle = canRepair ? "#0f0" : "#555";
  c.font = "bold 13px monospace";
  c.fillText(hpNeeded < 0.5 && armorNeeded < 0.5 ? "HULL OK" : "REPAIR", x + w / 2, btnY + 22);
  window._uniRepairRect = canRepair ? { x: btnX, y: btnY, w: btnW, h: btnH, cost: repairCost } : null;

  // ── SHIP RECOVERY SECTION ─────────────────────────────────────
  const ship = world?.player?.ownedShips?.[world?.player?.activeShipIdx || 0];
  if (ship && ship._lostAt) {
    const recoverY = btnY + 54;
    c.fillStyle = "rgba(255,80,80,0.12)"; c.fillRect(x, recoverY - 8, w, 80);
    c.strokeStyle = "#ff4444"; c.lineWidth = 1; c.strokeRect(x, recoverY - 8, w, 80);
    c.fillStyle = "#ff8888"; c.font = "bold 12px monospace";
    c.fillText("⚠ SHIP LOST — ESCAPE POD ACTIVE", x + w / 2, recoverY + 10);
    const canRecover = credits >= ship._recoveryCost;
    c.fillStyle = canRecover ? "#aaa" : "#ff4444"; c.font = "11px monospace";
    c.fillText("Recovery cost: " + (ship._recoveryCost || 0).toLocaleString() + " SC", x + w / 2, recoverY + 28);
    const recW = 180, recH = 28, recX = x + (w - recW) / 2, recY2 = recoverY + 36;
    c.fillStyle = canRecover ? "rgba(0,255,100,0.15)" : "rgba(80,0,0,0.3)";
    c.fillRect(recX, recY2, recW, recH);
    c.strokeStyle = canRecover ? "#0f0" : "#555"; c.strokeRect(recX, recY2, recW, recH);
    c.fillStyle = canRecover ? "#0f0" : "#555"; c.font = "bold 11px monospace";
    c.fillText(canRecover ? "RECOVER SHIP" : "NOT ENOUGH CREDITS", x + w / 2, recY2 + 19);
    window._uniRecoverRect = canRecover ? { x: recX, y: recY2, w: recW, h: recH, cost: ship._recoveryCost } : null;
  } else {
    window._uniRecoverRect = null;
  }

  c.textAlign = "left";
}

// ── PLACEHOLDER TAB ───────────────────────────────────────────

function _uniRenderPlaceholder(c, x, y, w, h, title, msg) {
  c.textAlign = "center";
  c.fillStyle = "#888"; c.font = "bold 16px monospace";
  c.fillText(title, x + w / 2, y + 30);
  c.fillStyle = "#555"; c.font = "12px monospace";
  c.fillText(msg, x + w / 2, y + 55);
  c.textAlign = "left";
}

// ── STATION STORAGE ───────────────────────────────────────────
// Players can store cargo at stations. Stored per-station in world.player.stationStorage.

function _uniRenderStorage(c, x, y, w, h, station) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (!world) return;
  if (!world.player.stationStorage) world.player.stationStorage = {};
  const stId = station.id;
  if (!world.player.stationStorage[stId]) world.player.stationStorage[stId] = [];
  const stored = world.player.stationStorage[stId];
  const shipCargo = (typeof player !== "undefined" && player && player.cargo) ? player.cargo : [];
  const cargoCount = shipCargo.reduce((s, c) => s + c.quantity, 0);
  const cargoCap = (typeof player !== "undefined" && player) ? player.cargoCapacity || 2 : 2;

  c.fillStyle = "#fff"; c.font = "bold 14px monospace"; c.textAlign = "center";
  c.fillText("STATION STORAGE", x + w / 2, y + 18);
  c.textAlign = "left";

  // Two columns: Ship cargo (left) | Station storage (right)
  const colW = (w - 16) / 2;
  const leftX = x + 4, rightX = x + colW + 12;
  let ly = y + 36, ry = y + 36;

  // Ship cargo header
  c.fillStyle = "#0af"; c.font = "bold 10px monospace";
  c.fillText("SHIP CARGO (" + cargoCount + "/" + cargoCap + ")", leftX, ly); ly += 16;

  window._uniStorageDepositRects = [];
  window._uniStorageWithdrawRects = [];

  if (shipCargo.length === 0) {
    c.fillStyle = "#555"; c.font = "9px monospace"; c.fillText("Empty", leftX, ly); ly += 14;
  }
  shipCargo.forEach((item, idx) => {
    if (ly + 22 > y + h - 10) return;
    c.fillStyle = "#ccc"; c.font = "10px monospace";
    c.fillText(item.commodity + " x" + item.quantity, leftX, ly + 10);
    // Deposit button
    const btnX = leftX + colW - 55, btnY = ly, btnW = 52, btnH = 16;
    c.fillStyle = "rgba(255,170,0,0.15)"; c.fillRect(btnX, btnY, btnW, btnH);
    c.strokeStyle = "#ffaa00"; c.lineWidth = 1; c.strokeRect(btnX, btnY, btnW, btnH);
    c.fillStyle = "#ffaa00"; c.font = "bold 8px monospace"; c.textAlign = "center";
    c.fillText("STORE >", btnX + btnW / 2, btnY + 11); c.textAlign = "left";
    window._uniStorageDepositRects.push({ cargoIdx: idx, commodity: item.commodity, x: btnX, y: btnY, w: btnW, h: btnH });
    ly += 22;
  });

  // Station storage header
  c.fillStyle = "#ffaa00"; c.font = "bold 10px monospace";
  c.fillText("STORED HERE (" + stored.length + " types)", rightX, ry); ry += 16;

  if (stored.length === 0) {
    c.fillStyle = "#555"; c.font = "9px monospace"; c.fillText("Empty", rightX, ry); ry += 14;
  }
  stored.forEach((item, idx) => {
    if (ry + 22 > y + h - 10) return;
    c.fillStyle = "#ccc"; c.font = "10px monospace";
    c.fillText(item.commodity + " x" + item.quantity, rightX, ry + 10);
    // Withdraw button
    const canWithdraw = cargoCount < cargoCap;
    const btnX = rightX + colW - 55, btnY = ry, btnW = 52, btnH = 16;
    c.fillStyle = canWithdraw ? "rgba(0,170,255,0.15)" : "rgba(50,50,50,0.2)"; c.fillRect(btnX, btnY, btnW, btnH);
    c.strokeStyle = canWithdraw ? "#0af" : "#444"; c.lineWidth = 1; c.strokeRect(btnX, btnY, btnW, btnH);
    c.fillStyle = canWithdraw ? "#0af" : "#444"; c.font = "bold 8px monospace"; c.textAlign = "center";
    c.fillText("< TAKE", btnX + btnW / 2, btnY + 11); c.textAlign = "left";
    if (canWithdraw) window._uniStorageWithdrawRects.push({ storIdx: idx, commodity: item.commodity, stationId: stId, x: btnX, y: btnY, w: btnW, h: btnH });
    ry += 22;
  });

  c.fillStyle = "#555"; c.font = "8px monospace"; c.textAlign = "center";
  c.fillText("Storage is per-station. Items stay here until you take them.", x + w / 2, y + h - 6);
  c.textAlign = "left";
}

// ── MISSION BOARD ─────────────────────────────────────────────

let _uniAvailableMissions = null;
let _uniMissionSelected = -1;

function _uniGenerateMissions(stationId, systemDanger) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (!world) return [];
  const rng = typeof seededRNG === "function" ? seededRNG(typeof deriveEntitySeed === "function" ? deriveEntitySeed(world.masterSeed, stationId, "missions", Math.floor(Date.now() / 300000)) : 12345) : function(){ return Math.random(); };
  const types = ["bounty", "delivery", "mining", "explore", "salvage"];
  const count = 3 + Math.floor(rng() * 3);
  const missions = [];
  for (let i = 0; i < count; i++) {
    const type = types[Math.floor(rng() * types.length)];
    const danger = systemDanger || 1;
    const titles = {
      bounty: ["Clear hostiles", "Eliminate patrol", "Destroy raiders", "Hunt pirates"],
      delivery: ["Deliver supplies", "Transport cargo", "Rush delivery", "Freight haul"],
      mining: ["Mine ore", "Extract minerals", "Gather resources", "Rock harvest"],
      explore: ["Scan anomaly", "Survey sector", "Chart unknown", "Investigate signal"],
      salvage: ["Recover wreck", "Salvage parts", "Strip derelict", "Scrap collection"],
    };
    const titlePool = titles[type] || ["Unknown task"];

    // Concrete goals with progress tracking
    let goal = 0, goalDesc = "";
    if (type === "bounty") {
      goal = 2 + Math.floor(rng() * 4);
      goalDesc = "Destroy " + goal + " enemies";
    } else if (type === "delivery") {
      goal = 1;
      goalDesc = "Deliver cargo to another station";
    } else if (type === "mining") {
      goal = 2 + Math.floor(rng() * 4);
      goalDesc = "Mine " + goal + " ore from asteroids";
    } else if (type === "explore") {
      goal = 1;
      // Pick a non-station quadrant in the current system as anomaly target
      let anomalyQuadId = null;
      let anomalyQuadName = "Unknown Sector";
      const sys = typeof _uniCurrentSystem !== "undefined" ? _uniCurrentSystem : null;
      if (sys) {
        const scanableTypes = ["open", "debris", "patrol", "mission"];
        const allQuads = [];
        Object.values(sys.areas).forEach(area => {
          area.quadrants.forEach(q => {
            if (scanableTypes.includes(q.type)) allQuads.push(q);
          });
        });
        if (allQuads.length > 0) {
          const pick = allQuads[Math.floor(rng() * allQuads.length)];
          anomalyQuadId = pick.id;
          anomalyQuadName = pick.name || pick.id;
        }
      }
      goalDesc = anomalyQuadId ? "Scan anomaly in: " + anomalyQuadName : "Scan an anomaly sector";
      missions.push({
        id: "m_" + stationId + "_" + i,
        type,
        title: titlePool[Math.floor(rng() * titlePool.length)],
        reward: Math.round(1200 * (0.9 + rng() * 0.3) * (1 + danger * 0.3)),
        repReward: Math.round((5 + rng() * 10)),
        goal, goalDesc,
        progress: 0,
        originStation: stationId,
        deliveryCommodity: null,
        anomalyQuadId,
        anomalyQuadName,
      });
      continue;
    } else if (type === "salvage") {
      goal = 2 + Math.floor(rng() * 3);
      goalDesc = "Collect " + goal + " salvage from debris";
    }

    // Reward scales with goal count — per-unit reward * goal * danger
    const perUnit = type === "bounty" ? 350 : type === "delivery" ? 800 : type === "mining" ? 250 : type === "explore" ? 1200 : 300;
    const reward = Math.round(perUnit * goal * (0.9 + rng() * 0.3) * (1 + danger * 0.3));
    const repReward = Math.round((5 + rng() * 10) * goal);

    missions.push({
      id: "m_" + stationId + "_" + i,
      type,
      title: titlePool[Math.floor(rng() * titlePool.length)],
      reward, repReward,
      goal, goalDesc,
      progress: 0,
      originStation: stationId,
      deliveryCommodity: type === "delivery" ? (["iron","copper","food","water","electronics"][Math.floor(rng() * 5)]) : null,
    });
  }
  return missions;
}

function _uniRenderMissions(c, x, y, w, h, station) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  const activeMissions = world ? (world.player.activeMissions || []) : [];

  if (!_uniAvailableMissions) {
    _uniAvailableMissions = _uniGenerateMissions(station.id, _uniCurrentSystem?.dangerLevel || 1);
  }

  c.fillStyle = "#fff"; c.font = "bold 14px monospace"; c.textAlign = "center";
  c.fillText("MISSION BOARD", x + w / 2, y + 18);
  c.textAlign = "left";

  window._uniMissionRows = [];
  window._uniMissionAcceptRect = null;
  window._uniMissionTurnInRects = [];
  window._uniMissionAbandonRects = [];

  let cy = y + 32;
  const typeColors = { bounty: "#ff4444", delivery: "#4488ff", mining: "#ffaa00", explore: "#44ffaa", salvage: "#aa8844" };

  // ── ACTIVE MISSIONS (with progress + turn-in) ──
  if (activeMissions.length > 0) {
    c.fillStyle = "#0af"; c.font = "bold 10px monospace";
    c.fillText("ACTIVE (" + activeMissions.length + "/5)", x + 4, cy);
    cy += 14;

    activeMissions.forEach((m, idx) => {
      if (cy + 42 > y + h - 40) return;
      const prog = m.progress || 0;
      const goal = m.goal || 1;
      const frac = Math.min(1, prog / goal);
      const isComplete = m.status === "complete";

      c.fillStyle = isComplete ? "rgba(0,80,40,0.2)" : "rgba(20,20,40,0.3)";
      c.fillRect(x, cy, w, 38);

      // Type + title
      c.fillStyle = typeColors[m.type] || "#888"; c.font = "bold 9px monospace";
      c.fillText(m.type.toUpperCase(), x + 4, cy + 12);
      c.fillStyle = isComplete ? "#0f0" : "#fff"; c.font = "bold 10px monospace";
      c.fillText(m.title, x + 70, cy + 12);

      // Progress bar
      const barX = x + 4, barY = cy + 18, barW = w - 100, barH = 7;
      c.fillStyle = "#1a1a2a"; c.fillRect(barX, barY, barW, barH);
      c.fillStyle = isComplete ? "#00ff88" : typeColors[m.type] || "#0af";
      c.fillRect(barX, barY, barW * frac, barH);
      c.fillStyle = "#aaa"; c.font = "8px monospace";
      c.fillText(m.goalDesc + " [" + prog + "/" + goal + "]", x + 4, cy + 34);

      // Turn-in button for completed
      if (isComplete) {
        const btnX = x + w - 85, btnY = cy + 4, btnW = 80, btnH = 28;
        c.fillStyle = "rgba(0,255,100,0.2)"; c.fillRect(btnX, btnY, btnW, btnH);
        c.strokeStyle = "#0f0"; c.lineWidth = 1; c.strokeRect(btnX, btnY, btnW, btnH);
        c.fillStyle = "#0f0"; c.font = "bold 9px monospace"; c.textAlign = "center";
        c.fillText("TURN IN", btnX + btnW / 2, btnY + 12);
        c.fillStyle = "#ffcc00"; c.font = "8px monospace";
        c.fillText("+" + m.reward + " SC", btnX + btnW / 2, btnY + 23);
        c.textAlign = "left";
        window._uniMissionTurnInRects.push({ activeIdx: idx, x: btnX, y: btnY, w: btnW, h: btnH });
      } else {
        // Reward preview + Abandon button
        c.fillStyle = "#666"; c.font = "8px monospace"; c.textAlign = "right";
        c.fillText(m.reward + " SC", x + w - 50, cy + 12); c.textAlign = "left";
        // Abandon button
        const abX = x + w - 45, abY = cy + 18, abW = 42, abH = 16;
        c.fillStyle = "rgba(255,60,60,0.15)"; c.fillRect(abX, abY, abW, abH);
        c.strokeStyle = "#f44"; c.lineWidth = 1; c.strokeRect(abX, abY, abW, abH);
        c.fillStyle = "#f44"; c.font = "bold 7px monospace"; c.textAlign = "center";
        c.fillText("DROP", abX + abW / 2, abY + 11); c.textAlign = "left";
        window._uniMissionAbandonRects.push({ activeIdx: idx, x: abX, y: abY, w: abW, h: abH });
      }
      cy += 42;
    });
    cy += 6;
  }

  // ── AVAILABLE MISSIONS ──
  c.fillStyle = "#888"; c.font = "bold 10px monospace";
  c.fillText("AVAILABLE", x + 4, cy);
  cy += 14;

  _uniAvailableMissions.forEach((m, idx) => {
    if (cy + 44 > y + h - 5) return;
    const isSelected = idx === _uniMissionSelected;
    const alreadyActive = activeMissions.some(am => am.id === m.id);

    if (isSelected) { c.fillStyle = "rgba(0,170,255,0.1)"; c.fillRect(x, cy, w, 40); }
    window._uniMissionRows.push({ idx, y1: cy, y2: cy + 40, x, w });

    c.fillStyle = typeColors[m.type] || "#888"; c.font = "bold 9px monospace";
    c.fillText(m.type.toUpperCase(), x + 4, cy + 12);
    c.fillStyle = alreadyActive ? "#555" : "#fff"; c.font = "bold 10px monospace";
    c.fillText(m.title, x + 70, cy + 12);
    c.fillStyle = "#888"; c.font = "9px monospace";
    c.fillText(m.goalDesc, x + 4, cy + 26);
    c.fillStyle = "#ffcc00"; c.font = "9px monospace";
    c.fillText(m.reward + " SC  +" + m.repReward + " rep", x + 4, cy + 38);

    if (isSelected && !alreadyActive && activeMissions.length < 5) {
      const btnX = x + w - 80, btnY = cy + 6, btnW = 72, btnH = 24;
      c.fillStyle = "rgba(0,255,100,0.15)"; c.fillRect(btnX, btnY, btnW, btnH);
      c.strokeStyle = "#0f0"; c.lineWidth = 1; c.strokeRect(btnX, btnY, btnW, btnH);
      c.fillStyle = "#0f0"; c.font = "bold 9px monospace"; c.textAlign = "center";
      c.fillText("ACCEPT", btnX + btnW / 2, btnY + 16); c.textAlign = "left";
      window._uniMissionAcceptRect = { x: btnX, y: btnY, w: btnW, h: btnH, mission: m };
    }
    if (alreadyActive) {
      c.fillStyle = "#555"; c.font = "bold 9px monospace"; c.textAlign = "right";
      c.fillText("ACCEPTED", x + w - 6, cy + 12); c.textAlign = "left";
    }
    cy += 44;
  });
}

// ── SHIPYARD ──────────────────────────────────────────────────

let _uniShipyardTab = "owned"; // "owned" | "buy"

function _uniRenderShipyard(c, x, y, w, h) {
  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  if (!world) return;
  const credits = world.player.credits || 0;
  const ships = world.player.ownedShips || [];
  const activeIdx = world.player.activeShipIdx || 0;

  c.fillStyle = "#fff"; c.font = "bold 14px monospace"; c.textAlign = "center";
  c.fillText("SHIPYARD", x + w / 2, y + 18);

  // Sub-tabs: Owned | Buy
  const tabW = w / 2 - 10;
  const tabY = y + 28;
  window._uniShipyardTabRects = [];

  [{ id: "owned", label: "YOUR SHIPS" }, { id: "buy", label: "BUY SHIPS" }].forEach((tab, i) => {
    const tx = x + 5 + i * (tabW + 10), tw = tabW, th = 22;
    const isActive = tab.id === _uniShipyardTab;
    c.fillStyle = isActive ? "rgba(0,170,255,0.15)" : "rgba(0,0,0,0.3)";
    c.fillRect(tx, tabY, tw, th);
    c.strokeStyle = isActive ? "#0af" : "#333"; c.lineWidth = 1; c.strokeRect(tx, tabY, tw, th);
    c.fillStyle = isActive ? "#0af" : "#666"; c.font = "bold 9px monospace";
    c.fillText(tab.label, tx + tw / 2, tabY + 15);
    window._uniShipyardTabRects.push({ id: tab.id, x: tx, y: tabY, w: tw, h: th });
  });
  c.textAlign = "left";

  const contentY = tabY + 30;
  const contentH = h - (contentY - y) - 10;
  window._uniShipyardRows = [];
  window._uniShipBuyRects = [];

  if (_uniShipyardTab === "owned") {
    // Owned ships — switch active
    const rowH = 44;
    let cy = contentY;
    ships.forEach((ship, idx) => {
      if (cy + rowH > y + h - 5) return;
      const isCurrent = idx === activeIdx;
      const uniStats = typeof UNIVERSE_SHIP_STATS !== "undefined" ? UNIVERSE_SHIP_STATS[ship.key] : null;
      const shipDef = typeof SHIPS !== "undefined" ? SHIPS[ship.key] : null;

      if (isCurrent) { c.fillStyle = "rgba(0,255,100,0.08)"; c.fillRect(x, cy, w, rowH - 2); }

      c.fillStyle = isCurrent ? "#0f0" : "#fff"; c.font = "bold 11px monospace";
      c.fillText((isCurrent ? "> " : "  ") + ship.key, x + 4, cy + 14);
      c.fillStyle = "#888"; c.font = "9px monospace";
      c.fillText("HP:" + Math.floor(ship.hp || shipDef?.hp || 100) + "  Fuel:" + Math.floor(ship.fuel || 0) + "/" + (uniStats?.fuelMax || 50) + "  Cargo:" + (uniStats?.cargoCapacity || 0), x + 20, cy + 28);

      if (!isCurrent) {
        const btnX = x + w - 74, btnY = cy + 6, btnW = 66, btnH = 22;
        c.fillStyle = "rgba(0,170,255,0.15)"; c.fillRect(btnX, btnY, btnW, btnH);
        c.strokeStyle = "#0af"; c.lineWidth = 1; c.strokeRect(btnX, btnY, btnW, btnH);
        c.fillStyle = "#0af"; c.font = "bold 9px monospace"; c.textAlign = "center";
        c.fillText("SWITCH", btnX + btnW / 2, btnY + 15); c.textAlign = "left";
        window._uniShipyardRows.push({ idx, x: btnX, y: btnY, w: btnW, h: btnH });
      }
      cy += rowH;
    });
    if (ships.length === 0) {
      c.fillStyle = "#666"; c.font = "12px monospace"; c.textAlign = "center";
      c.fillText("No ships", x + w / 2, contentY + 30); c.textAlign = "left";
    }
  } else {
    // Buy ships — faction-specific
    const stationFaction = _uniDockedStation?.faction || _uniCurrentSystem?.faction || "civilian";
    const shopShips = typeof getShopShipsForStation === "function" ? getShopShipsForStation(stationFaction) : [];
    const ownedKeys = ships.map(s => s.key);

    c.fillStyle = "#888"; c.font = "9px monospace";
    c.fillText("Credits: " + credits.toLocaleString() + " SC", x + 4, contentY + 10);

    const factionLabel = stationFaction === "harvester" ? "HARVESTER" : stationFaction === "eldritch" ? "ELDRITCH" : "WARDEN/CIVILIAN";
    const factionColor = stationFaction === "harvester" ? "#ff8800" : stationFaction === "eldritch" ? "#cc0033" : "#4488ff";
    c.fillStyle = factionColor; c.font = "bold 9px monospace";
    c.textAlign = "right";
    c.fillText(factionLabel + " SHIPYARD", x + w - 4, contentY + 10);
    c.textAlign = "left";

    const rowH = 48;
    let cy = contentY + 20;

    shopShips.forEach((shopEntry, idx) => {
      if (cy + rowH > y + h - 5) return;
      const owned = ownedKeys.includes(shopEntry.key);
      const canAfford = credits >= shopEntry.price;
      const shipDef = typeof SHIPS !== "undefined" ? SHIPS[shopEntry.key] : null;
      const uniStats = typeof UNIVERSE_SHIP_STATS !== "undefined" ? UNIVERSE_SHIP_STATS[shopEntry.key] : null;

      c.fillStyle = owned ? "rgba(0,255,100,0.05)" : "rgba(10,14,26,0.5)";
      c.fillRect(x, cy, w, rowH - 2);

      // Ship name
      c.fillStyle = owned ? "#0f0" : "#fff"; c.font = "bold 11px monospace";
      c.fillText(shopEntry.key, x + 4, cy + 14);
      // Price
      if (!owned) {
        c.fillStyle = canAfford ? "#ffcc00" : "#ff4444"; c.font = "bold 10px monospace";
        c.textAlign = "right";
        c.fillText(shopEntry.price.toLocaleString() + " SC", x + w - 80, cy + 14);
        c.textAlign = "left";
      } else {
        c.fillStyle = "#0a4"; c.font = "9px monospace";
        c.textAlign = "right"; c.fillText("OWNED", x + w - 80, cy + 14); c.textAlign = "left";
      }
      // Description
      c.fillStyle = "#888"; c.font = "9px monospace";
      c.fillText(shopEntry.desc, x + 4, cy + 28);
      // Stats
      c.fillStyle = "#666"; c.font = "8px monospace";
      const statsStr = "HP:" + (shipDef?.hp || "?") + " Cargo:" + (uniStats?.cargoCapacity || 0) + " Fuel:" + (uniStats?.fuelMax || "?") + (uniStats?.miningPower ? " Mine:" + uniStats.miningPower : "");
      c.fillText(statsStr, x + 4, cy + 40);

      // Buy button
      if (!owned && canAfford) {
        const btnX = x + w - 70, btnY = cy + 22, btnW = 62, btnH = 20;
        c.fillStyle = "rgba(0,255,100,0.15)"; c.fillRect(btnX, btnY, btnW, btnH);
        c.strokeStyle = "#0f0"; c.lineWidth = 1; c.strokeRect(btnX, btnY, btnW, btnH);
        c.fillStyle = "#0f0"; c.font = "bold 9px monospace"; c.textAlign = "center";
        c.fillText("BUY", btnX + btnW / 2, btnY + 14); c.textAlign = "left";
        window._uniShipBuyRects.push({ idx, key: shopEntry.key, price: shopEntry.price, x: btnX, y: btnY, w: btnW, h: btnH });
      }
      cy += rowH;
    });
  }
}

// ── MAP RENDERING (reusing existing code from v1, will be replaced with visual map later) ──

function _startUniMapLoop() {
  if (_uniMapLoopId) return;
  _uniMapLoopId = requestAnimationFrame(_uniMapTick);
}

function _stopUniMapLoop() {
  if (_uniMapLoopId) { cancelAnimationFrame(_uniMapLoopId); _uniMapLoopId = null; }
}

function _uniMapTick() {
  if (uniState !== "map" && uniState !== "quantum" && uniState !== "docked") {
    _uniMapLoopId = null; return;
  }
  _uniFrameCount++;
  const c = typeof ctx !== "undefined" ? ctx : null;
  const gw = typeof GAME_W !== "undefined" ? GAME_W : 1280;
  const gh = typeof GAME_H !== "undefined" ? GAME_H : 720;
  if (!c) { _uniMapLoopId = requestAnimationFrame(_uniMapTick); return; }

  if (uniState === "quantum") {
    _uniUpdateQuantum();
    _uniRenderQuantum(c, gw, gh);
  } else if (uniState === "docked") {
    uniRenderDockedUI();
  } else {
    // Map
    c.fillStyle = "#020611"; c.fillRect(0, 0, gw, gh);
    const uni = window._activeUniverse;
    if (uni) {
      c.textAlign = "center";
      if (_uniMapLevel === "system") _renderSystemMap(c, gw, gh, uni);
      else if (_uniMapLevel === "area") _renderAreaMap(c, gw, gh, uni);
      else if (_uniMapLevel === "quadrant") _renderQuadrantMap(c, gw, gh, uni);
      c.textAlign = "left";
    }
    // Back button (clickable)
    const backLabel = _uniMapLevel === "system" ? "CLOSE MAP" : "BACK";
    const backW = _uniMapLevel === "system" ? 100 : 80;
    const backX = 10, backY = gh - 32, backH = 24;
    c.fillStyle = "rgba(100,120,160,0.15)"; c.fillRect(backX, backY, backW, backH);
    c.strokeStyle = "#888"; c.lineWidth = 1; c.strokeRect(backX, backY, backW, backH);
    c.fillStyle = "#aaa"; c.font = "bold 11px monospace"; c.textAlign = "center";
    c.fillText(backLabel, backX + backW / 2, backY + 16);
    window._uniMapBackRect = { x: backX, y: backY, w: backW, h: backH };
    // Full map button (jump to system view) — only when zoomed in
    window._uniMapFullRect = null;
    if (_uniMapLevel !== "system") {
      const fmX = backX + backW + 10, fmW = 90, fmH = 24;
      c.fillStyle = "rgba(0,170,255,0.12)"; c.fillRect(fmX, backY, fmW, fmH);
      c.strokeStyle = "#0af"; c.lineWidth = 1; c.strokeRect(fmX, backY, fmW, fmH);
      c.fillStyle = "#0af"; c.font = "bold 10px monospace"; c.textAlign = "center";
      c.fillText("FULL MAP", fmX + fmW / 2, backY + 16);
      window._uniMapFullRect = { x: fmX, y: backY, w: fmW, h: fmH };
    }
    c.textAlign = "left";
    if (_uniCurrentSystem) {
      c.textAlign = "right"; c.fillStyle = "#555"; c.font = "11px monospace";
      c.fillText("Current: " + _uniCurrentSystem.name, gw - 10, gh - 14);
    }
    c.textAlign = "left";
  }

  _uniMapLoopId = requestAnimationFrame(_uniMapTick);
}

// ── VISUAL STARMAP ────────────────────────────────────────────
// Zoom animation state
let _uniZoomAnim = { active: false, from: null, to: null, t: 0, duration: 20 };

function _uniStartZoom(fromLevel, toLevel) {
  _uniZoomAnim = { active: true, from: fromLevel, to: toLevel, t: 0, duration: 20 };
}

// Helper: draw a glowing sun orb
function _drawSun(c, x, y, r, sunHealth, faction) {
  const hp = (sunHealth || 100) / 100;
  const t = _uniFrameCount * 0.02;

  if (hp <= 0.05) {
    // Black hole
    const grad = c.createRadialGradient(x, y, r * 0.2, x, y, r * 1.8);
    grad.addColorStop(0, "rgba(0,0,0,1)");
    grad.addColorStop(0.4, "rgba(20,0,40,0.9)");
    grad.addColorStop(0.7, "rgba(80,0,120,0.3)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = grad;
    c.beginPath(); c.arc(x, y, r * 1.8, 0, Math.PI * 2); c.fill();
    // Accretion disk
    c.save(); c.globalAlpha = 0.5 + Math.sin(t) * 0.15;
    c.strokeStyle = "#8844cc"; c.lineWidth = 2;
    c.beginPath(); c.ellipse(x, y, r * 1.5, r * 0.4, t * 0.5, 0, Math.PI * 2); c.stroke();
    c.restore();
    return;
  }

  // Sun color based on faction and health
  let coreColor, midColor, outerColor;
  if (faction === "eldritch") {
    const corr = 1 - hp;
    coreColor = "rgba(" + Math.floor(180 + 75 * corr) + ",20," + Math.floor(60 + 40 * corr) + ",1)";
    midColor = "rgba(" + Math.floor(120 + 80 * corr) + ",0," + Math.floor(80 + 60 * corr) + ",0.6)";
    outerColor = "rgba(60,0,40,0)";
  } else if (faction === "harvester") {
    coreColor = "rgba(255," + Math.floor(200 * hp) + ",40,1)";
    midColor = "rgba(255," + Math.floor(120 * hp) + ",0,0.5)";
    outerColor = "rgba(120,40,0,0)";
  } else {
    coreColor = "rgba(255," + Math.floor(240 * hp + 15) + "," + Math.floor(180 * hp) + ",1)";
    midColor = "rgba(255," + Math.floor(200 * hp) + ",80,0.5)";
    outerColor = "rgba(100,60,0,0)";
  }

  // Outer glow
  const glow = c.createRadialGradient(x, y, 0, x, y, r * 2.2);
  glow.addColorStop(0, midColor);
  glow.addColorStop(1, outerColor);
  c.fillStyle = glow;
  c.beginPath(); c.arc(x, y, r * 2.2, 0, Math.PI * 2); c.fill();

  // Core
  const core = c.createRadialGradient(x, y, 0, x, y, r);
  core.addColorStop(0, "#ffffff");
  core.addColorStop(0.3, coreColor);
  core.addColorStop(1, midColor);
  c.fillStyle = core;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();

  // Animated sun burst / corona wisps
  c.save();
  c.globalAlpha = 0.25 + Math.sin(t * 1.5) * 0.1;
  for (let i = 0; i < 6; i++) {
    const angle = t + i * Math.PI / 3;
    const burstR = r * (1.2 + Math.sin(t * 2 + i) * 0.3);
    const bx = x + Math.cos(angle) * burstR;
    const by = y + Math.sin(angle) * burstR;
    const bg = c.createRadialGradient(bx, by, 0, bx, by, r * 0.4);
    bg.addColorStop(0, coreColor);
    bg.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = bg;
    c.beginPath(); c.arc(bx, by, r * 0.4, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

// Helper: draw a small planet dot
function _drawPlanet(c, x, y, r, biome) {
  const colors = {
    temperate: "#4488aa", oceanic: "#2266bb", volcanic: "#cc4422", industrial: "#888888",
    desert: "#ccaa44", arctic: "#aaddff", barren: "#666655", scorched: "#aa4400",
    tundra: "#88aacc", urban: "#aaaaaa", harvester_city: "#ff8844", corrupted: "#880044",
    gas_giant: "#cc8855", "default": "#888888",
  };
  c.fillStyle = colors[biome] || colors["default"];
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  // Subtle highlight
  c.save(); c.globalAlpha = 0.4;
  c.fillStyle = "#ffffff";
  c.beginPath(); c.arc(x - r * 0.25, y - r * 0.25, r * 0.35, 0, Math.PI * 2); c.fill();
  c.restore();
}

// SYSTEM MAP — zoomed out, shows all systems as suns
function _renderSystemMap(c, gw, gh, uni) {
  // Star field background
  c.fillStyle = "rgba(150,160,200,0.25)";
  for (let i = 0; i < 200; i++) c.fillRect((i * 367 + 11) % gw, (i * 211 + 53) % gh, 1, 1);

  c.fillStyle = "#aaa"; c.font = "bold 16px monospace"; c.textAlign = "center";
  c.fillText("STARMAP", gw / 2, 24);

  const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
  const mx = typeof mouse !== "undefined" ? mouse.x : 0;
  const my = typeof mouse !== "undefined" ? mouse.y : 0;
  _uniMapHover = null;

  // Hand-crafted hexagonal layout — factions grouped, Crossroads center
  // X=0..1 Y=0..1 normalized coords
  const LAYOUT = {
    // WARDEN/CIVILIAN ZONE — top left cluster
    haven_reach: { nx: 0.08, ny: 0.18 },
    solara:      { nx: 0.18, ny: 0.08 },
    meridian:    { nx: 0.32, ny: 0.08 },
    ashfall:     { nx: 0.08, ny: 0.36 },
    kestrel:     { nx: 0.42, ny: 0.18 },
    duskfall:    { nx: 0.28, ny: 0.30 },
    vantage:     { nx: 0.42, ny: 0.36 },

    // CROSSROADS — center
    crossroads:  { nx: 0.50, ny: 0.52 },

    // HARVESTER ZONE — bottom left / middle
    thornreach:  { nx: 0.32, ny: 0.52 },
    cinderdeep:  { nx: 0.18, ny: 0.64 },
    marrow:      { nx: 0.32, ny: 0.72 },
    bonefield:   { nx: 0.18, ny: 0.84 },

    // ELDRITCH ZONE — right side
    char:        { nx: 0.68, ny: 0.44 },
    voidspine:   { nx: 0.82, ny: 0.34 },
    hollow:      { nx: 0.82, ny: 0.56 },
  };

  const PAD_X = 60, PAD_Y = 40;
  const mapW = gw - PAD_X * 2, mapH = gh - PAD_Y * 2 - 30;

  function sysPos(id) {
    const l = LAYOUT[id];
    if (!l) return { x: gw / 2, y: gh / 2 };
    return { x: PAD_X + l.nx * mapW, y: PAD_Y + 30 + l.ny * mapH };
  }

  const systems = Object.values(uni.systems);
  const factionColor = { warden: "#4488ff", harvester: "#ff8844", eldritch: "#cc2244", civilian: "#66aacc" };

  // Draw connection lines
  c.save();
  const drawn = new Set();
  for (const sys of systems) {
    const p1 = sysPos(sys.id);
    for (const connId of (sys.connections || [])) {
      const key = [sys.id, connId].sort().join(":");
      if (drawn.has(key)) continue;
      drawn.add(key);
      const p2 = sysPos(connId);
      c.strokeStyle = "rgba(100,120,180,0.22)";
      c.lineWidth = 1;
      c.setLineDash([6, 5]);
      c.lineDashOffset = -_uniFrameCount * 0.4;
      c.beginPath(); c.moveTo(p1.x, p1.y); c.lineTo(p2.x, p2.y); c.stroke();
    }
  }
  c.setLineDash([]); c.restore();

  // Draw each system
  for (const sys of systems) {
    const { x, y } = sysPos(sys.id);
    const sunR = sys.id === "crossroads" ? 14 : 13;
    const isCurrent = _uniCurrentSystem && sys.id === _uniCurrentSystem.id;
    const hovered = Math.hypot(mx - x, my - y) < sunR * 3.5;
    if (hovered) _uniMapHover = sys.id;

    // Draw sun
    _drawSun(c, x, y, sunR, sys.sunHealth, sys.faction);

    // Orbiting planets (small)
    const planets = Object.values(sys.areas).filter(a => a.type === "planet");
    planets.slice(0, 2).forEach((p, pi) => {
      const orbitR = sunR * 2.0 + pi * 10;
      const angle = _uniFrameCount * 0.004 * (1 + pi * 0.3) + pi * 1.8;
      const px2 = x + Math.cos(angle) * orbitR;
      const py2 = y + Math.sin(angle) * orbitR;
      c.save(); c.globalAlpha = 0.07; c.strokeStyle = "#fff"; c.lineWidth = 0.5;
      c.beginPath(); c.arc(x, y, orbitR, 0, Math.PI * 2); c.stroke(); c.restore();
      _drawPlanet(c, px2, py2, 2.5, p.biome);
    });

    // War marker — flashing red warning
    const activeWars = world ? getActiveWarsInSystem(world, sys.id) : [];
    if (activeWars.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(_uniFrameCount * 0.12);
      c.save();
      c.globalAlpha = 0.3 + 0.4 * pulse;
      c.strokeStyle = "#ff2222"; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, sunR * 3.2, 0, Math.PI * 2); c.stroke();
      c.globalAlpha = pulse * 0.15;
      c.fillStyle = "#ff2222"; c.beginPath(); c.arc(x, y, sunR * 3.2, 0, Math.PI * 2); c.fill();
      c.restore();
      // War icon
      c.fillStyle = "rgba(255,50,50," + (0.7 + 0.3 * pulse) + ")";
      c.font = "bold 9px monospace"; c.textAlign = "center";
      c.fillText("WAR", x, y - sunR * 3.5);
    }

    // Current system ring
    if (isCurrent) {
      c.save(); c.globalAlpha = 0.35 + Math.sin(_uniFrameCount * 0.05) * 0.15;
      c.strokeStyle = "#00ff88"; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, sunR * 3.0, 0, Math.PI * 2); c.stroke(); c.restore();
      c.fillStyle = "#00ff88"; c.font = "bold 7px monospace"; c.textAlign = "center";
      c.fillText("YOU", x, y - sunR * 3.2 - 4);
    }

    // Hover ring
    if (hovered && !isCurrent) {
      c.save(); c.globalAlpha = 0.15; c.strokeStyle = "#fff"; c.lineWidth = 1.5;
      c.beginPath(); c.arc(x, y, sunR * 2.8, 0, Math.PI * 2); c.stroke(); c.restore();
    }

    // System name
    const nameY = y + sunR * 2.6 + 12;
    c.fillStyle = isCurrent ? "#00ff88" : hovered ? "#fff" : "#bbb";
    c.font = "bold 9px monospace"; c.textAlign = "center";
    c.fillText(sys.name, x, nameY);
    // Danger level
    c.fillStyle = "#555"; c.font = "7px monospace";
    c.fillText("Danger " + sys.dangerLevel, x, nameY + 10);

    // Faction hold bar
    const inf = (world?.factionInfluence?.[sys.id]) ||
      (typeof SYSTEM_START_INFLUENCE !== "undefined" ? SYSTEM_START_INFLUENCE[sys.id] : null) ||
      { warden: 33, harvester: 33, eldritch: 33 };
    const total = (inf.warden || 0) + (inf.harvester || 0) + (inf.eldritch || 0);
    if (total > 0) {
      const barW = 48, barH = 4;
      const barX = x - barW / 2, barY = nameY + 13;
      c.fillStyle = "#111"; c.fillRect(barX, barY, barW, barH);
      let bx = barX;
      for (const [fac, col] of [["warden", "#4488ff"], ["harvester", "#ff8844"], ["eldritch", "#cc2244"]]) {
        const w = Math.round(barW * ((inf[fac] || 0) / total));
        if (w > 0) { c.fillStyle = col; c.fillRect(bx, barY, w, barH); bx += w; }
      }
      // Dominant faction % label
      const dom = Object.entries(inf).sort((a, b) => b[1] - a[1])[0];
      if (dom) {
        const pct = Math.round((dom[1] / total) * 100);
        c.fillStyle = factionColor[dom[0]] || "#888";
        c.font = "6px monospace"; c.textAlign = "center";
        c.fillText(dom[0].slice(0, 3).toUpperCase() + " " + pct + "%", x, barY + barH + 8);
      }
    }
  }

  c.textAlign = "center"; c.fillStyle = "#444"; c.font = "9px monospace";
  c.fillText("Select a system", gw / 2, gh - 12);
  c.textAlign = "left";
}

// AREA MAP — zoomed into a system, sun centered, areas arranged around it
function _renderAreaMap(c, gw, gh, uni) {
  const sys = uni.systems[_uniMapSelectedSystem];
  if (!sys) { _uniMapLevel = "system"; return; }

  // Star background
  c.fillStyle = "rgba(150,160,200,0.25)";
  for (let i = 0; i < 120; i++) { c.fillRect((i * 251 + 77) % gw, (i * 179 + 33) % gh, 1, 1); }

  // Large central sun
  const sunX = gw / 2, sunY = gh / 2;
  const sunR = 40;
  _drawSun(c, sunX, sunY, sunR, sys.sunHealth, sys.faction);

  // System title
  c.fillStyle = "#aaa"; c.font = "bold 14px monospace"; c.textAlign = "center";
  c.fillText(sys.name, gw / 2, 24);

  const areas = Object.values(sys.areas);
  const mx = typeof mouse !== "undefined" ? mouse.x : 0;
  const my = typeof mouse !== "undefined" ? mouse.y : 0;
  _uniMapHover = null;

  // Place areas in orbits around the sun
  // Sun areas skip rendering (it's the center)
  const nonSunAreas = areas.filter(a => a.type !== "sun");
  const areaCount = nonSunAreas.length;

  nonSunAreas.forEach((area, i) => {
    const angle = (Math.PI * 2 * i / areaCount) - Math.PI / 2;
    const orbitR = 120 + (i % 3) * 40; // vary distance slightly
    const ax = sunX + Math.cos(angle) * orbitR;
    const ay = sunY + Math.sin(angle) * orbitR;

    // Orbit ring (faint)
    c.save(); c.globalAlpha = 0.06; c.strokeStyle = "#888"; c.lineWidth = 0.5;
    c.beginPath(); c.arc(sunX, sunY, orbitR, 0, Math.PI * 2); c.stroke(); c.restore();

    const hovered = Math.hypot(mx - ax, my - ay) < 30;
    if (hovered) _uniMapHover = area.id;

    if (area.type === "planet" || area.type === "moon") {
      const pr = area.type === "moon" ? 8 : 14;
      _drawPlanet(c, ax, ay, pr, area.biome);
      // Label
      c.fillStyle = hovered ? "#fff" : "#aaa"; c.font = "10px monospace"; c.textAlign = "center";
      c.fillText(area.name, ax, ay + pr + 14);
      c.fillStyle = "#666"; c.font = "8px monospace";
      c.fillText(area.quadrants.length + " sectors", ax, ay + pr + 24);
    } else if (area.type === "belt") {
      // Draw as arc of dots
      c.save(); c.globalAlpha = 0.6;
      for (let d = 0; d < 12; d++) {
        const da = angle - 0.3 + d * 0.05;
        const dr = orbitR - 5 + Math.sin(d * 2.3) * 8;
        c.fillStyle = "#aa8844";
        c.beginPath(); c.arc(sunX + Math.cos(da) * dr, sunY + Math.sin(da) * dr, 2, 0, Math.PI * 2); c.fill();
      }
      c.restore();
      c.fillStyle = hovered ? "#fff" : "#aa8844"; c.font = "10px monospace"; c.textAlign = "center";
      c.fillText(area.name, ax, ay + 18);
    } else if (area.type === "wormhole") {
      // Swirling portal
      c.save();
      const pulse = 0.5 + Math.sin(_uniFrameCount * 0.06 + i) * 0.3;
      c.globalAlpha = pulse;
      const wg = c.createRadialGradient(ax, ay, 0, ax, ay, 16);
      wg.addColorStop(0, "#cc88ff");
      wg.addColorStop(0.6, "#6622aa");
      wg.addColorStop(1, "rgba(40,0,80,0)");
      c.fillStyle = wg;
      c.beginPath(); c.arc(ax, ay, 16, 0, Math.PI * 2); c.fill();
      // Spiral lines
      c.strokeStyle = "rgba(200,150,255,0.4)"; c.lineWidth = 1;
      for (let s = 0; s < 3; s++) {
        const sa = _uniFrameCount * 0.04 + s * Math.PI * 2 / 3;
        c.beginPath();
        c.arc(ax, ay, 10, sa, sa + 1.5);
        c.stroke();
      }
      c.restore();
      c.fillStyle = hovered ? "#fff" : "#aa88ff"; c.font = "10px monospace"; c.textAlign = "center";
      c.fillText(area.name, ax, ay + 22);
      if (area.targetSystem) {
        c.fillStyle = "#8866cc"; c.font = "8px monospace";
        c.fillText("-> " + area.targetSystem, ax, ay + 32);
      }
    } else if (area.type === "anomaly") {
      // Glowing marker
      c.save();
      c.globalAlpha = 0.5 + Math.sin(_uniFrameCount * 0.08 + i * 2) * 0.3;
      c.fillStyle = "#ff4488";
      c.beginPath(); c.arc(ax, ay, 8, 0, Math.PI * 2); c.fill();
      c.restore();
      c.fillStyle = hovered ? "#fff" : "#ff4488"; c.font = "10px monospace"; c.textAlign = "center";
      c.fillText(area.name, ax, ay + 18);
    }

    // Hover ring
    if (hovered) {
      c.save(); c.globalAlpha = 0.3; c.strokeStyle = "#fff"; c.lineWidth = 1.5;
      c.beginPath(); c.arc(ax, ay, 28, 0, Math.PI * 2); c.stroke(); c.restore();
    }
  });

  c.textAlign = "center"; c.fillStyle = "#555"; c.font = "10px monospace";
  c.fillText("Select an area", gw / 2, gh - 16);
  c.textAlign = "left";
}

// QUADRANT MAP — sectors within an area
function _renderQuadrantMap(c, gw, gh, uni) {
  const sys = uni.systems[_uniMapSelectedSystem];
  if (!sys) { _uniMapLevel = "system"; return; }
  const area = sys.areas[_uniMapSelectedArea];
  if (!area) { _uniMapLevel = "area"; return; }

  // Background stars
  c.fillStyle = "rgba(150,160,200,0.2)";
  for (let i = 0; i < 80; i++) { c.fillRect((i * 311 + 47) % gw, (i * 197 + 61) % gh, 1, 1); }

  c.fillStyle = "#aaa"; c.font = "bold 14px monospace"; c.textAlign = "center";
  c.fillText(area.name, gw / 2, 24);

  const quads = area.quadrants;
  const mx = typeof mouse !== "undefined" ? mouse.x : 0;
  const my = typeof mouse !== "undefined" ? mouse.y : 0;
  _uniMapHover = null;

  const t = _uniFrameCount * 0.02;
  const cardW = 110, cardH = 90;
  // Scatter positions using seed — deterministic per area
  const posRng = typeof seededRNG === "function" ? seededRNG(typeof deriveEntitySeed === "function" ? deriveEntitySeed(0, _uniMapSelectedArea || "a") : 777) : function() { return Math.random(); };
  const positions = [];
  const margin = 60;
  for (let i = 0; i < quads.length; i++) {
    let px, py, tries = 0, valid = false;
    while (tries < 50 && !valid) {
      px = margin + posRng() * (gw - cardW - margin * 2);
      py = 40 + posRng() * (gh - cardH - margin - 50);
      valid = true;
      for (const p of positions) {
        if (Math.abs(px - p.x) < cardW + 10 && Math.abs(py - p.y) < cardH + 10) { valid = false; break; }
      }
      tries++;
    }
    positions.push({ x: px, y: py });
  }

  // Draw connection lines between adjacent sectors
  c.strokeStyle = "rgba(100,120,160,0.15)"; c.lineWidth = 1;
  for (let i = 0; i < quads.length; i++) {
    for (let j = i + 1; j < quads.length; j++) {
      if (Math.abs(i - j) <= 2) {
        c.beginPath();
        c.moveTo(positions[i].x + cardW / 2, positions[i].y + cardH / 2);
        c.lineTo(positions[j].x + cardW / 2, positions[j].y + cardH / 2);
        c.stroke();
      }
    }
  }

  for (let i = 0; i < quads.length; i++) {
    const q = quads[i];
    const x = positions[i].x;
    const y = positions[i].y;
    const w = cardW, h = cardH;
    const cx = x + w / 2, cy = y + h / 2 - 8;
    const hovered = mx > x && mx < x + w && my > y && my < y + h;
    if (hovered) _uniMapHover = q.id;

    const borderColor = q.type === "station" ? "#00ff88" : q.type === "mining" ? "#ffaa00" :
      q.type === "patrol" ? "#ff4444" : q.type === "debris" ? "#aa8844" :
      q.type === "wormhole_tunnel" ? "#aa44ff" : q.type === "sun_zone" ? "#ffcc00" :
      q.type === "mission" ? "#ff8844" : "#446688";

    // Card background — dark space
    c.fillStyle = "rgba(2,6,17,0.85)";
    c.fillRect(x, y, w, h);
    c.strokeStyle = hovered ? "#fff" : borderColor;
    c.lineWidth = hovered ? 2 : 1;
    c.strokeRect(x, y, w, h);

    // Mini scene inside card
    c.save();
    c.beginPath(); c.rect(x + 1, y + 1, w - 2, h - 2); c.clip();

    // Tiny stars in every card
    c.fillStyle = "rgba(180,190,220,0.4)";
    for (let s = 0; s < 15; s++) { c.fillRect(x + ((s * 37 + i * 13) % (w - 4)) + 2, y + ((s * 23 + i * 7) % (h - 20)) + 2, 1, 1); }

    if (q.type === "station") {
      // Station structure — hexagon with lights
      c.strokeStyle = "#00ff88"; c.lineWidth = 2;
      c.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = s * Math.PI / 3 - Math.PI / 6;
        const px = cx + Math.cos(a) * 18, py = cy + Math.sin(a) * 18;
        s === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
      }
      c.closePath(); c.stroke();
      // Inner cross
      c.strokeStyle = "rgba(0,255,136,0.4)"; c.lineWidth = 1;
      c.beginPath(); c.moveTo(cx - 8, cy); c.lineTo(cx + 8, cy); c.moveTo(cx, cy - 8); c.lineTo(cx, cy + 8); c.stroke();
      // Blinking lights
      c.fillStyle = Math.sin(t * 3 + i) > 0 ? "#00ff88" : "#004422";
      c.beginPath(); c.arc(cx + 20, cy - 12, 2, 0, Math.PI * 2); c.fill();
      c.fillStyle = Math.sin(t * 3 + i + 2) > 0 ? "#00ff88" : "#004422";
      c.beginPath(); c.arc(cx - 20, cy + 12, 2, 0, Math.PI * 2); c.fill();

    } else if (q.type === "mining") {
      // Scattered asteroid rocks
      const rocks = [[-22,-8,7],[-5,10,9],[18,-12,6],[8,5,8],[-15,14,5],[22,10,4]];
      rocks.forEach(r => {
        c.fillStyle = "#8a7744";
        c.beginPath(); c.arc(cx + r[0], cy + r[1], r[2], 0, Math.PI * 2); c.fill();
        c.fillStyle = "rgba(255,255,255,0.1)";
        c.beginPath(); c.arc(cx + r[0] - 1, cy + r[1] - 1, r[2] * 0.4, 0, Math.PI * 2); c.fill();
      });
      // Sparkle on one rock
      c.fillStyle = "rgba(255,200,0," + (0.4 + Math.sin(t * 4 + i) * 0.3) + ")";
      c.beginPath(); c.arc(cx - 5, cy + 10, 2, 0, Math.PI * 2); c.fill();

    } else if (q.type === "patrol") {
      // Enemy ship silhouettes
      c.fillStyle = "#ff4444";
      for (let e = 0; e < 3; e++) {
        const ex = cx - 20 + e * 20, ey = cy - 5 + (e % 2) * 10;
        c.save(); c.translate(ex, ey); c.rotate(-0.3);
        c.beginPath(); c.moveTo(8, 0); c.lineTo(-6, -5); c.lineTo(-4, 0); c.lineTo(-6, 5); c.closePath(); c.fill();
        c.restore();
      }
      // Danger pulse
      c.save(); c.globalAlpha = 0.15 + Math.sin(t * 2 + i) * 0.1;
      c.fillStyle = "#ff0000";
      c.beginPath(); c.arc(cx, cy, 25, 0, Math.PI * 2); c.fill();
      c.restore();

    } else if (q.type === "debris") {
      // Scattered wreckage
      c.strokeStyle = "#887755"; c.lineWidth = 1.5;
      const pieces = [[-18,-6,12,3],[-2,8,8,6],[14,-10,6,10],[6,4,15,2],[-12,12,10,4]];
      pieces.forEach(p => {
        c.save(); c.translate(cx + p[0], cy + p[1]); c.rotate(p[0] * 0.1);
        c.strokeRect(-p[2] / 2, -p[3] / 2, p[2], p[3]);
        c.restore();
      });
      // Floating particles
      c.fillStyle = "rgba(170,136,68,0.5)";
      for (let p = 0; p < 6; p++) {
        const pa = t + p * 1.2 + i;
        c.fillRect(cx + Math.cos(pa) * 20, cy + Math.sin(pa * 0.7) * 15, 2, 2);
      }

    } else if (q.type === "open") {
      // Just empty space — more stars, a subtle nebula hint
      c.fillStyle = "rgba(180,190,220,0.3)";
      for (let s = 0; s < 12; s++) { c.fillRect(x + ((s * 47 + i * 19) % (w - 6)) + 3, y + ((s * 31 + i * 11) % (h - 24)) + 3, 1, 1); }
      // Faint nebula
      c.save(); c.globalAlpha = 0.06;
      const ng = c.createRadialGradient(cx, cy, 0, cx, cy, 30);
      ng.addColorStop(0, "#224466"); ng.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = ng;
      c.beginPath(); c.arc(cx, cy, 30, 0, Math.PI * 2); c.fill();
      c.restore();

    } else if (q.type === "mission") {
      // Beacon / waypoint marker
      c.strokeStyle = "#ff8844"; c.lineWidth = 2;
      // Diamond shape
      c.beginPath(); c.moveTo(cx, cy - 16); c.lineTo(cx + 12, cy); c.lineTo(cx, cy + 16); c.lineTo(cx - 12, cy); c.closePath(); c.stroke();
      // Pulse ring
      const pulseR = 10 + Math.sin(t * 3 + i) * 8;
      c.save(); c.globalAlpha = 0.3; c.strokeStyle = "#ff8844"; c.lineWidth = 1;
      c.beginPath(); c.arc(cx, cy, pulseR, 0, Math.PI * 2); c.stroke(); c.restore();

    } else if (q.type === "wormhole_tunnel") {
      // Swirling portal
      c.save();
      const pulse = 0.5 + Math.sin(t * 2 + i) * 0.3;
      c.globalAlpha = pulse;
      const wg = c.createRadialGradient(cx, cy, 0, cx, cy, 22);
      wg.addColorStop(0, "#cc88ff"); wg.addColorStop(0.6, "#6622aa"); wg.addColorStop(1, "rgba(40,0,80,0)");
      c.fillStyle = wg;
      c.beginPath(); c.arc(cx, cy, 22, 0, Math.PI * 2); c.fill();
      c.strokeStyle = "rgba(200,150,255,0.5)"; c.lineWidth = 1.5;
      for (let s = 0; s < 4; s++) {
        const sa = t * 2 + s * Math.PI / 2;
        c.beginPath(); c.arc(cx, cy, 14, sa, sa + 1.2); c.stroke();
      }
      c.restore();

    } else if (q.type === "sun_zone") {
      // Small sun glow
      _drawSun(c, cx, cy, 14, sys.sunHealth, sys.faction);
    }

    c.restore(); // unclip

    // Mission markers
    const missionMatch = { bounty: "patrol", mining: "mining", explore: ["open","debris","mission"], salvage: "debris", delivery: "station" };
    const world3 = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
    const actMissions = world3 ? (world3.player.activeMissions || []) : [];
    const typeColors2 = { bounty: "#ff4444", delivery: "#4488ff", mining: "#ffaa00", explore: "#44ffaa", salvage: "#aa8844" };
    let mMarkerY = y + 3;
    actMissions.forEach(m => {
      if (m.status !== "active" && m.status !== "complete") return;
      const match = missionMatch[m.type];
      const matches = Array.isArray(match) ? match.includes(q.type) : q.type === match;
      if (!matches) return;
      // Delivery: skip the origin station
      if (m.type === "delivery" && q.station && q.station.id === m.originStation) return;
      const mkX = x + w - 12, mkY = mMarkerY + 8;
      const col = m.status === "complete" ? "#00ff88" : typeColors2[m.type] || "#fff";
      // Big diamond
      c.fillStyle = col;
      c.beginPath(); c.moveTo(mkX, mkY - 7); c.lineTo(mkX + 6, mkY); c.lineTo(mkX, mkY + 7); c.lineTo(mkX - 6, mkY); c.closePath(); c.fill();
      // Pulsing glow ring
      const pulseA = 0.4 + Math.sin(_uniFrameCount * 0.1 + mMarkerY) * 0.3;
      c.save(); c.globalAlpha = pulseA;
      c.strokeStyle = col; c.lineWidth = 2;
      c.beginPath(); c.arc(mkX, mkY, 10 + Math.sin(_uniFrameCount * 0.06) * 3, 0, Math.PI * 2); c.stroke();
      c.restore();
      // Exclamation for complete
      if (m.status === "complete") {
        c.fillStyle = "#000"; c.font = "bold 8px monospace"; c.textAlign = "center";
        c.fillText("!", mkX, mkY + 3); c.textAlign = "left";
      }
      mMarkerY += 18;
    });

    // Name below scene
    c.fillStyle = hovered ? "#fff" : "#bbb"; c.font = "bold 9px monospace"; c.textAlign = "center";
    c.fillText(q.name || q.id, x + w / 2, y + h - 20);
    c.fillStyle = borderColor; c.font = "8px monospace";
    c.fillText(q.type.replace("_", " ").toUpperCase(), x + w / 2, y + h - 9);

    // Travel prompt on hover
    if (hovered) {
      c.save(); c.globalAlpha = 0.85;
      c.fillStyle = "rgba(0,40,20,0.9)";
      c.fillRect(x + w / 2 - 30, y + h / 2 - 10, 60, 20);
      c.strokeStyle = "#0f0"; c.lineWidth = 1; c.strokeRect(x + w / 2 - 30, y + h / 2 - 10, 60, 20);
      c.fillStyle = "#0f0"; c.font = "bold 10px monospace";
      c.fillText("TRAVEL", x + w / 2, y + h / 2 + 4);
      c.restore();
    }
  }

  // Fuel indicator
  c.textAlign = "center";
  if (typeof player !== "undefined" && player && player.fuel !== undefined) {
    c.fillStyle = "#888"; c.font = "10px monospace";
    c.fillText("Fuel: " + Math.floor(player.fuel) + "/" + (player.fuelMax || 50) + "  |  Cost: " + Math.ceil(UNI_QUANTUM_FUEL / (player.fuelEfficiency || 1)), gw / 2, gh - 34);
  }
  c.fillStyle = "#555"; c.font = "10px monospace";
  c.fillText("Select a sector", gw / 2, gh - 16);
  c.textAlign = "left";
}

// ── INPUT HANDLERS ────────────────────────────────────────────

// Recalculate _uniMapHover from given coords (needed for mobile tap before render)
function _uniRecalcHover(mx, my) {
  _uniMapHover = null;
  const uni = window._activeUniverse;
  if (!uni) return;
  const gw = typeof GAME_W !== "undefined" ? GAME_W : 1280;
  const gh = typeof GAME_H !== "undefined" ? GAME_H : 720;

  if (_uniMapLevel === "system") {
    const systems = Object.values(uni.systems);
    const cols = 3, rows = Math.ceil(systems.length / cols);
    const cellW = (gw - 120) / cols, cellH = (gh - 110) / rows;
    const startX = 60, startY = 50;
    for (let i = 0; i < systems.length; i++) {
      const x = startX + (i % cols) * cellW + cellW / 2;
      const y = startY + Math.floor(i / cols) * cellH + cellH / 2;
      if (Math.hypot(mx - x, my - y) < 50) { _uniMapHover = systems[i].id; return; }
    }
  } else if (_uniMapLevel === "area") {
    const sys = uni.systems[_uniMapSelectedSystem];
    if (!sys) return;
    const areas = Object.values(sys.areas).filter(a => a.type !== "sun");
    const sunX = gw / 2, sunY = gh / 2;
    areas.forEach((area, i) => {
      const angle = (Math.PI * 2 * i / areas.length) - Math.PI / 2;
      const orbitR = 120 + (i % 3) * 40;
      const ax = sunX + Math.cos(angle) * orbitR;
      const ay = sunY + Math.sin(angle) * orbitR;
      if (Math.hypot(mx - ax, my - ay) < 30) _uniMapHover = area.id;
    });
  } else if (_uniMapLevel === "quadrant") {
    const sys = uni.systems[_uniMapSelectedSystem];
    if (!sys) return;
    const area = sys.areas[_uniMapSelectedArea];
    if (!area) return;
    const quads = area.quadrants;
    const cardW = 110, cardH = 90;
    const posRng = typeof seededRNG === "function" ? seededRNG(typeof deriveEntitySeed === "function" ? deriveEntitySeed(0, _uniMapSelectedArea || "a") : 777) : function() { return Math.random(); };
    const positions = [];
    const margin = 60;
    for (let i = 0; i < quads.length; i++) {
      let px, py, tries = 0, valid = false;
      while (tries < 50 && !valid) {
        px = margin + posRng() * (gw - cardW - margin * 2);
        py = 40 + posRng() * (gh - cardH - margin - 50);
        valid = true;
        for (const p of positions) { if (Math.abs(px - p.x) < cardW + 10 && Math.abs(py - p.y) < cardH + 10) { valid = false; break; } }
        tries++;
      }
      positions.push({ x: px, y: py });
    }
    for (let i = 0; i < quads.length; i++) {
      const x = positions[i].x, y = positions[i].y;
      if (mx > x && mx < x + cardW && my > y && my < y + cardH) { _uniMapHover = quads[i].id; return; }
    }
  }
}

function _uniHandleClick(mx, my) {
  if (uniState === "inactive") return;
  if (typeof mouse !== "undefined") { mouse.x = mx; mouse.y = my; }

  // Mining minigame — ESC or tap to strike
  if (_uniMiningMinigame) {
    if (_uniMiningMinigame.phase === "swinging") {
      window._uniMinePressed = true;
    }
    return;
  }

  // Salvage minigame — close button or start erasing
  if (_uniSalvageMinigame) {
    const mg = _uniSalvageMinigame;
    mg.mx = mx; mg.my = my;
    if (mg._closeBtn) {
      const b = mg._closeBtn;
      if (mx > b.x && mx < b.x + b.w && my > b.y && my < b.y + b.h) {
        const pct = mg.debris.totalFilled > 0 ? mg.debris.erased / mg.debris.totalFilled : 0;
        _uniCloseSalvageMinigame(pct >= mg.threshold);
        return;
      }
    }
    mg.mouseDown = true;
    return;
  }

  if (uniState === "map") {
    _uniRecalcHover(mx, my);
    if (window._uniMapBackRect) {
      const r = window._uniMapBackRect;
      if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { _uniMapBack(); return; }
    }
    if (window._uniMapFullRect) {
      const r = window._uniMapFullRect;
      if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { _uniMapLevel = "system"; return; }
    }
    if (_uniMapHover) {
      if (_uniMapLevel === "system") { _uniMapSelectedSystem = _uniMapHover; _uniMapLevel = "area"; }
      else if (_uniMapLevel === "area") { _uniMapSelectedArea = _uniMapHover; _uniMapLevel = "quadrant"; }
      else if (_uniMapLevel === "quadrant") {
        const sys = window._activeUniverse?.systems[_uniMapSelectedSystem];
        const area = sys?.areas[_uniMapSelectedArea];
        const quad = area?.quadrants.find(q => q.id === _uniMapHover);
        if (quad) { uniStartQuantum(_uniMapSelectedSystem, _uniMapSelectedArea, quad); }
      }
    }
    return;
  }

  if (uniState === "docked") {
    if (window._uniStationTabRects) { for (const r of window._uniStationTabRects) { if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { _uniStationTab = r.id; return; } } }
    if (_uniStationTab === "trading") {
      if (window._uniTradeBuyRect) { const r = window._uniTradeBuyRect; if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { _uniTradeBuy(r.key, r.price, _uniDockedStation.id); return; } }
      if (window._uniTradeSellRect) { const r = window._uniTradeSellRect; if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { _uniTradeSell(r.key, r.price, _uniDockedStation.id); return; } }
      if (window._uniTradeRows) { for (const r of window._uniTradeRows) { if (my > r.y1 && my < r.y2 && mx > r.x && mx < r.x + r.w) { _uniTradeSelected = r.idx; return; } } }
    }
    if (_uniStationTab === "refuel" && window._uniRefuelRect) {
      const r = window._uniRefuelRect;
      if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) {
        if (typeof player !== "undefined" && player) player.fuel = player.fuelMax || 50;
        const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
        if (world) { world.player.credits -= r.cost; if (window._activeUniverse) window._activeUniverse.player.credits = world.player.credits; }
        window._uniRefuelRect = null; return;
      }
    }
    if (_uniStationTab === "repair" && window._uniRepairRect) {
      const r = window._uniRepairRect;
      if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) {
        if (typeof player !== "undefined" && player) { player.hp = player.maxHp; player.armor = player.maxArmor; }
        const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
        if (world) { world.player.credits -= r.cost; if (window._activeUniverse) window._activeUniverse.player.credits = world.player.credits; }
        window._uniRepairRect = null; return;
      }
    }
    if (_uniStationTab === "repair" && window._uniRecoverRect) {
      const r = window._uniRecoverRect;
      if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) {
        const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null;
        if (world) {
          world.player.credits -= r.cost;
          if (window._activeUniverse) window._activeUniverse.player.credits = world.player.credits;
          const ship = world.player.ownedShips?.[world.player.activeShipIdx || 0];
          if (ship) { delete ship._lostAt; delete ship._recoveryCost; }
          if (typeof player !== "undefined" && player) { player.hp = player.maxHp; player.armor = player.maxArmor; player.shields = player.maxShields || 0; }
          if (typeof showSpecialToast === "function") showSpecialToast("Ship recovered and repaired.");
          if (typeof autoSaveUniverse === "function") autoSaveUniverse();
        }
        window._uniRecoverRect = null; return;
      }
    }
    if (_uniStationTab === "missions") {
      if (window._uniMissionTurnInRects) { for (const r of window._uniMissionTurnInRects) { if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { _uniTurnInMission(r.activeIdx); return; } } }
      if (window._uniMissionAbandonRects) { for (const r of window._uniMissionAbandonRects) { if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null; if (world && world.player.activeMissions) { const m = world.player.activeMissions[r.activeIdx]; if (m && m.type === "delivery" && m.deliveryCommodity && typeof player !== "undefined" && player && player.cargo) { const ci = player.cargo.find(c => c.commodity === m.deliveryCommodity); if (ci) { ci.quantity -= 1; player.cargo = player.cargo.filter(c => c.quantity > 0); } } world.player.activeMissions.splice(r.activeIdx, 1); } return; } } }
      if (window._uniMissionAcceptRect) { const r = window._uniMissionAcceptRect; if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null; if (world && r.mission) { if (!world.player.activeMissions) world.player.activeMissions = []; if (world.player.activeMissions.length < 5) { const m = { ...r.mission, status: "active", progress: 0, acceptedAt: Date.now() }; if (m.type === "delivery" && m.deliveryCommodity && typeof player !== "undefined" && player) { const cap = player.cargoCapacity || 2; const cur = player.cargo ? player.cargo.reduce((s,c)=>s+c.quantity,0) : 0; if (cur >= cap) return; const ex = player.cargo.find(c=>c.commodity===m.deliveryCommodity); if (ex) ex.quantity+=1; else player.cargo.push({commodity:m.deliveryCommodity,quantity:1}); } world.player.activeMissions.push(m); } } return; } }
      if (window._uniMissionRows) { for (const r of window._uniMissionRows) { if (my > r.y1 && my < r.y2 && mx > r.x && mx < r.x + r.w) { _uniMissionSelected = r.idx; return; } } }
    }
    // Storage deposit/withdraw
    if (_uniStationTab === "storage") {
      if (window._uniStorageDepositRects) { for (const r of window._uniStorageDepositRects) { if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null; if (world && typeof player !== "undefined" && player && player.cargo) { const ci = player.cargo.find(c => c.commodity === r.commodity); if (ci && ci.quantity > 0) { ci.quantity -= 1; if (ci.quantity <= 0) player.cargo = player.cargo.filter(c => c.quantity > 0); if (!world.player.stationStorage) world.player.stationStorage = {}; const stId = _uniDockedStation.id; if (!world.player.stationStorage[stId]) world.player.stationStorage[stId] = []; const si = world.player.stationStorage[stId].find(c => c.commodity === r.commodity); if (si) si.quantity += 1; else world.player.stationStorage[stId].push({ commodity: r.commodity, quantity: 1 }); } } return; } } }
      if (window._uniStorageWithdrawRects) { for (const r of window._uniStorageWithdrawRects) { if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null; if (world && typeof player !== "undefined" && player) { const cap = player.cargoCapacity || 2; const cur = player.cargo ? player.cargo.reduce((s,c) => s + c.quantity, 0) : 0; if (cur >= cap) return; const stored = world.player.stationStorage?.[r.stationId]; if (!stored) return; const si = stored.find(c => c.commodity === r.commodity); if (si && si.quantity > 0) { si.quantity -= 1; if (si.quantity <= 0) { const idx = stored.indexOf(si); stored.splice(idx, 1); } const ci = player.cargo.find(c => c.commodity === r.commodity); if (ci) ci.quantity += 1; else player.cargo.push({ commodity: r.commodity, quantity: 1 }); } } return; } } }
    }
    if (_uniStationTab === "shipyard") {
      if (window._uniShipyardTabRects) { for (const r of window._uniShipyardTabRects) { if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { _uniShipyardTab = r.id; return; } } }
      if (_uniShipyardTab === "owned" && window._uniShipyardRows) { for (const r of window._uniShipyardRows) { if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null; if (world) { const curShip = world.player.ownedShips[world.player.activeShipIdx || 0]; if (curShip && typeof player !== "undefined" && player) { curShip.fuel = player.fuel; curShip.hp = player.hp; curShip.shields = player.shields; curShip.cargo = player.cargo ? [...player.cargo] : []; } world.player.activeShipIdx = r.idx; const newShip = world.player.ownedShips[r.idx]; if (newShip && typeof setPlayerShip === "function") { if (typeof playerLoadout !== "undefined") playerLoadout.ship = newShip.key; setPlayerShip(newShip.key); const uniStats = typeof UNIVERSE_SHIP_STATS !== "undefined" ? UNIVERSE_SHIP_STATS[newShip.key] : null; if (player) { player.fuel = newShip.fuel || uniStats?.fuelMax || 50; player.fuelMax = uniStats?.fuelMax || 50; player.fuelEfficiency = uniStats?.fuelEfficiency || 1.0; player.cargo = newShip.cargo ? [...newShip.cargo] : []; player.cargoCapacity = uniStats?.cargoCapacity || 2; player.miningPower = uniStats?.miningPower || 0; player.scanRange = uniStats?.scanRange || 100; if (newShip.hp !== null && newShip.hp !== undefined) player.hp = newShip.hp; if (newShip.shields !== null && newShip.shields !== undefined) player.shields = newShip.shields; } } } return; } } }
      if (_uniShipyardTab === "buy" && window._uniShipBuyRects) { for (const r of window._uniShipBuyRects) { if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { const world = typeof getCurrentWorld === "function" ? getCurrentWorld() : null; if (world && world.player.credits >= r.price) { world.player.credits -= r.price; if (window._activeUniverse) window._activeUniverse.player.credits = world.player.credits; const shipDef = typeof SHIPS !== "undefined" ? SHIPS[r.key] : null; const uniStats = typeof UNIVERSE_SHIP_STATS !== "undefined" ? UNIVERSE_SHIP_STATS[r.key] : null; world.player.ownedShips.push({ id: "ship_" + Date.now(), key: r.key, fuel: uniStats?.fuelMax || 50, cargo: [], hp: shipDef?.hp || 500, shields: shipDef?.shields || 300, armor: shipDef?.armor || 100, }); if (typeof autoSaveUniverse === "function") autoSaveUniverse(); } return; } } }
    }
    if (window._uniUndockRect) { const r = window._uniUndockRect; if (mx > r.x && mx < r.x + r.w && my > r.y && my < r.y + r.h) { uniState = "flying"; if (typeof state !== "undefined") setState("playing"); _uniDockedStation = null; _stopUniMapLoop(); return; } }
    return;
  }
}

document.addEventListener("mousedown", function(e) {
  if (uniState === "inactive") return;
  const ds = typeof displayScale !== "undefined" ? displayScale : 1;
  _uniHandleClick(e.clientX / ds, e.clientY / ds);
});

document.addEventListener("mousemove", function(e) {
  if (!_uniSalvageMinigame) return;
  const ds = typeof displayScale !== "undefined" ? displayScale : 1;
  const mx = e.clientX / ds, my = e.clientY / ds;
  _uniSalvageMinigame.mx = mx;
  _uniSalvageMinigame.my = my;
  if (_uniSalvageMinigame.mouseDown) _uniSalvageDrag(mx, my);
});

document.addEventListener("mouseup", function() {
  if (_uniSalvageMinigame) _uniSalvageMinigame.mouseDown = false;
});

document.addEventListener("touchstart", function(e) {
  if (uniState === "inactive") return;
  // Intercept for minigames too
  if (uniState !== "map" && uniState !== "docked" && !_uniMiningMinigame && !_uniSalvageMinigame) return;
  if (e.touches.length === 0) return;
  const ds = typeof displayScale !== "undefined" ? displayScale : 1;
  const mx = e.touches[0].clientX / ds, my = e.touches[0].clientY / ds;
  _uniHandleClick(mx, my);
}, { passive: true });

document.addEventListener("touchmove", function(e) {
  if (!_uniSalvageMinigame || !_uniSalvageMinigame.mouseDown) return;
  if (e.touches.length === 0) return;
  const ds = typeof displayScale !== "undefined" ? displayScale : 1;
  _uniSalvageDrag(e.touches[0].clientX / ds, e.touches[0].clientY / ds);
}, { passive: true });

document.addEventListener("touchend", function() {
  if (_uniSalvageMinigame) _uniSalvageMinigame.mouseDown = false;
});

document.addEventListener("keydown", function(e) {
  if (uniState === "inactive") return;
  if (_uniHackingMinigame) {
    if (e.code === "Escape") { _uniCloseHackingMinigame(false); return; }
    const keyMap = { KeyQ:"Q", KeyW:"W", KeyE:"E", KeyA:"A", KeyS:"S" };
    if (keyMap[e.code]) { e.preventDefault(); _uniHandleHackKey(keyMap[e.code]); return; }
  }
  if (_uniMiningMinigame) {
    if (e.code === "Escape") { _uniMiningMinigame = null; return; }
    if (e.code === "Space" || e.code === "KeyH") { e.preventDefault(); window._uniMinePressed = true; return; }
  }
  if (_uniSalvageMinigame) {
    if (e.code === "Escape") { _uniCloseSalvageMinigame(false); return; }
  }
  if (uniState === "map" && e.code === "Escape") { e.preventDefault(); _uniMapBack(); return; }
  if (uniState === "docked" && e.code === "Escape") { e.preventDefault(); uniState = "flying"; if (typeof state !== "undefined") setState("playing"); _uniDockedStation = null; _stopUniMapLoop(); return; }
});

function _uniSalvageDrag(mx, my) {
  const mg = _uniSalvageMinigame;
  if (!mg) return;
  mg.mx = mx; mg.my = my;
  if (!mg.mouseDown) return;

  const areaX = mg.panelX + 10;
  const areaY = mg.panelY + 32;
  const d = mg.debris;
  const er = mg.eraserRadius;

  // Convert screen coords to grid space
  const localX = mx - areaX;
  const localY = my - areaY;

  // Clear all mask cells within eraser radius
  const minGx = Math.max(0, Math.floor((localX - er) / d.CELL));
  const maxGx = Math.min(d.GRID_W - 1, Math.ceil((localX + er) / d.CELL));
  const minGy = Math.max(0, Math.floor((localY - er) / d.CELL));
  const maxGy = Math.min(d.GRID_H - 1, Math.ceil((localY + er) / d.CELL));

  for (let gy = minGy; gy <= maxGy; gy++) {
    for (let gx = minGx; gx <= maxGx; gx++) {
      const cellCx = gx * d.CELL + d.CELL / 2;
      const cellCy = gy * d.CELL + d.CELL / 2;
      if (Math.hypot(cellCx - localX, cellCy - localY) <= er) {
        if (d.mask[gy * d.GRID_W + gx] === 1) {
          d.mask[gy * d.GRID_W + gx] = 0;
          d.erased++;
        }
      }
    }
  }
}

function _uniMapBack() {
  if (_uniMapLevel === "quadrant") _uniMapLevel = "area";
  else if (_uniMapLevel === "area") _uniMapLevel = "system";
  else {
    // At system level — close map, return to flying
    uniState = "flying";
    if (typeof state !== "undefined") setState("playing");
    _stopUniMapLoop();
  }
}
// ── UNIVERSE UI ───────────────────────────────────────────────
// Buttons for both mobile and desktop. Hides Arena-specific buttons.

let _uniUI = null;

function _buildUniUI() {
  _hideUniUI();

  // Hide Arena-specific buttons that don't apply to Universe
  ["formationBtn","deployBtn","mobileSpecialBtn","mobilePingBtn"].forEach(id => {
    const el = document.getElementById(id); if (el) el.style.display = "none";
  });
  // Hide Arena HUD and inGameBack
  const hud = document.getElementById("hud"); if (hud) hud.style.display = "none";
  const igb = document.getElementById("inGameBack"); if (igb) igb.style.display = "none";

  // Show Arena mobile joysticks + boost + missile (those still work for flying/combat)
  if (typeof IS_MOBILE !== "undefined" && IS_MOBILE) {
    const arenaUI = document.getElementById("mobileUI");
    if (arenaUI) arenaUI.style.display = "block";
  }

  const ui = document.createElement("div");
  ui.id = "uniUI";
  ui.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:998;touch-action:none";

  const btnCss = "pointer-events:all;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer;font:bold 12px monospace;border-radius:8px;text-align:center;";

  // MAP button
  const mapBtn = document.createElement("div");
  mapBtn.id = "uniMapBtn";
  mapBtn.textContent = "MAP";
  mapBtn.style.cssText = "position:absolute;top:38px;right:10px;padding:8px 18px;" + btnCss + "background:rgba(0,170,255,0.18);border:2px solid rgba(0,170,255,0.7);color:#0af";
  const mapAction = () => { if (!_uniInCombat && uniState === "flying") { uniState = "map"; if (typeof state !== "undefined") setState("menu"); _uniMapLevel = "quadrant"; _startUniMapLoop(); } };
  mapBtn.addEventListener("click", mapAction);
  mapBtn.addEventListener("touchstart", e => { e.preventDefault(); mapAction(); }, { passive: false });
  ui.appendChild(mapBtn);

  // DOCK button
  const dockBtn = document.createElement("div");
  dockBtn.id = "uniDockBtn";
  dockBtn.textContent = "DOCK";
  dockBtn.style.cssText = "position:absolute;top:76px;right:10px;padding:8px 18px;display:none;" + btnCss + "background:rgba(0,255,100,0.18);border:2px solid rgba(0,255,100,0.7);color:#0f0";
  const dockAction = () => {
    if (uniStation && uniStation._playerNear && !_uniInCombat) {
      _uniDockedStation = uniStation.data;
      _uniStationTab = "trading";
      _uniTradeSelected = 0;
      _uniAvailableMissions = null;
      _uniMissionSelected = -1;
      _uniCheckDeliveryMissions(uniStation.data.id);
      uniState = "docked";
      if (typeof state !== "undefined") setState("menu");
      if (typeof autoSaveUniverse === "function") autoSaveUniverse();
      _startUniMapLoop();
    }
  };
  dockBtn.addEventListener("click", dockAction);
  dockBtn.addEventListener("touchstart", e => { e.preventDefault(); dockAction(); }, { passive: false });
  ui.appendChild(dockBtn);

  // WORMHOLE button
  const whBtn = document.createElement("div");
  whBtn.id = "uniWormholeBtn";
  whBtn.textContent = "ENTER WORMHOLE";
  whBtn.style.cssText = "position:absolute;top:76px;right:10px;padding:8px 14px;display:none;" + btnCss + "background:rgba(120,50,200,0.2);border:2px solid rgba(160,80,240,0.7);color:#aa66ee;font-size:11px";
  const whAction = () => {
    if (uniWormhole && uniWormhole._playerNear && !_uniInCombat) {
      uniStartWormhole(uniWormhole.toSystem);
    }
  };
  whBtn.addEventListener("click", whAction);
  whBtn.addEventListener("touchstart", e => { e.preventDefault(); whAction(); }, { passive: false });
  ui.appendChild(whBtn);

  // MINE button
  const mineBtn = document.createElement("div");
  mineBtn.id = "uniMineBtn";
  mineBtn.textContent = "MINE";
  mineBtn.style.cssText = "position:absolute;top:114px;right:10px;padding:8px 18px;display:none;" + btnCss + "background:rgba(255,170,0,0.18);border:2px solid rgba(255,170,0,0.7);color:#ffaa00";
  mineBtn.addEventListener("mousedown", () => { if (typeof keys !== "undefined") keys["KeyH"] = true; });
  mineBtn.addEventListener("mouseup", () => { if (typeof keys !== "undefined") keys["KeyH"] = false; });
  mineBtn.addEventListener("touchstart", e => { e.preventDefault(); if (typeof keys !== "undefined") keys["KeyH"] = true; }, { passive: false });
  mineBtn.addEventListener("touchend", e => { e.preventDefault(); if (typeof keys !== "undefined") keys["KeyH"] = false; }, { passive: false });
  ui.appendChild(mineBtn);

  // EXIT button
  const exitBtn = document.createElement("div");
  exitBtn.id = "uniExitBtn";
  exitBtn.textContent = "EXIT";
  exitBtn.style.cssText = "position:absolute;top:38px;left:10px;padding:6px 14px;" + btnCss + "background:rgba(255,60,60,0.12);border:1.5px solid rgba(255,60,60,0.5);color:#f66;font-size:11px";
  const exitAction = () => { if (confirm("Leave Universe Mode? Progress is saved.")) exitUniverse(); };
  exitBtn.addEventListener("click", exitAction);
  exitBtn.addEventListener("touchstart", e => { e.preventDefault(); exitAction(); }, { passive: false });
  ui.appendChild(exitBtn);

  document.body.appendChild(ui);
  _uniUI = ui;
}

function _hideUniUI() {
  if (_uniUI) { _uniUI.remove(); _uniUI = null; }
  ["formationBtn","deployBtn","mobileSpecialBtn","mobilePingBtn"].forEach(id => {
    const el = document.getElementById(id); if (el) el.style.display = "";
  });
}

function _uniUpdateButtons() {
  if (!_uniUI) return;
  const dockBtn = document.getElementById("uniDockBtn");
  const mineBtn = document.getElementById("uniMineBtn");
  const whBtn = document.getElementById("uniWormholeBtn");
  if (dockBtn) dockBtn.style.display = (uniStation && uniStation._playerNear && !_uniInCombat) ? "block" : "none";
  if (whBtn) whBtn.style.display = (uniWormhole && uniWormhole._playerNear && !_uniInCombat) ? "block" : "none";
  if (mineBtn) mineBtn.style.display = (typeof player !== "undefined" && player && ((player.miningPower > 0 && uniAsteroids.length > 0) || uniWrecks.length > 0)) ? "block" : "none";
}
