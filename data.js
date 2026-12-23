// data.js

const WEAPON_DEFS = {
  // ── STANDARD WEAPONS ──────────────────────────────────────────────────────
  laser_repeater:       { name: "Laser Repeater",        category: "laser",        fireInterval: 10,  dmgMult: 0.50, penMult: 1.0, speed: 12, w: 7,  h: 3, spread: 0,    playerColor: "#00eeff", enemyColor: "#ff3333" },
  laser_cannon:         { name: "Laser Cannon",           category: "laser",        fireInterval: 22,  dmgMult: 1.10, penMult: 1.4, speed: 9,  w: 11, h: 4, spread: 0,    playerColor: "#0055ff", enemyColor: "#ff6600" },
  ballistic_gatling:    { name: "Ballistic Gatling",      category: "ballistic",    fireInterval: 7,   dmgMult: 0.45, penMult: 1.3, speed: 15, w: 6,  h: 3, spread: 0.05, playerColor: "#ffee44", enemyColor: "#ffbb00" },
  ballistic_cannon:     { name: "Ballistic Cannon",       category: "ballistic",    fireInterval: 30,  dmgMult: 1.90, penMult: 2.2, speed: 9,  w: 15, h: 5, spread: 0,    playerColor: "#ffcc00", enemyColor: "#ff8800" },
  ballistic_railgun:    { name: "Ballistic Railgun",      category: "ballistic",    fireInterval: 90,  dmgMult: 10.0, penMult: 5.0, speed: 22, w: 36, h: 3, spread: 0,    playerColor: "#ffffff", enemyColor: "#ffff88", hitscan: true },
  scattergun_ballistic: { name: "Ballistic Scattergun",   category: "ballistic",    fireInterval: 20,  dmgMult: 0.75, penMult: 2.0, speed: 9,  w: 6,  h: 4, spread: 0.3,  playerColor: "#ffcc44", enemyColor: "#ffaa44", scattergun: true, pellets: 5, rangeFraction: 0.22, piercing: true },
  scattergun_laser:     { name: "Laser Scattergun",       category: "laser",        fireInterval: 20,  dmgMult: 0.75, penMult: 1.8, speed: 11, w: 6,  h: 4, spread: 0.3,  playerColor: "#00ffbb", enemyColor: "#ff44bb", scattergun: true, pellets: 5, rangeFraction: 0.22, piercing: true },
  distortion:           { name: "Distortion Repeater",    category: "distortion",   fireInterval: 15,  dmgMult: 0.25, penMult: 0.4, speed: 9,  w: 8,  h: 4, spread: 0,    playerColor: "#aa44ff", enemyColor: "#cc66ff", stunOnHull: true },
  vengeance_cannon:     { name: "Vengeance Cannon",       category: "ballistic",    fireInterval: 30,  dmgMult: 1.90, penMult: 2.2, speed: 12, w: 15, h: 5, spread: 0,    playerColor: "#ff0000", enemyColor: "#ff8800", vengeanceGun: true },

  // ── SPECIAL UNLOCKABLE WEAPONS (challenge rewards) ─────────────────────────
  // Autocannon — fills gap between gatling and cannon; RPM/speed/dmg all between both
  autocannon:           { name: "Autocannon",             category: "ballistic",    fireInterval: 17,  dmgMult: 1.10, penMult: 1.8, speed: 12, w: 10, h: 4, spread: 0.02, playerColor: "#ffdd66", enemyColor: "#ffaa33" },
  // LC Ballistic — laser-coated shells: 50% shield / 50% hull when shields up, 90% hull when down
  lc_ballistic:         { name: "LC Ballistic",           category: "lc_ballistic", fireInterval: 22,  dmgMult: 0.90, penMult: 1.5, speed: 10, w: 12, h: 4, spread: 0,    playerColor: "#88ffff", enemyColor: "#ff8844" },
  // Critical Railgun — 15% crit for 3× damage
  critical_railgun:     { name: "Critical Railgun",       category: "ballistic",    fireInterval: 90,  dmgMult: 10.0, penMult: 5.0, speed: 22, w: 36, h: 3, spread: 0,    playerColor: "#ffaaff", enemyColor: "#ff88ff", hitscan: true, critChance: 0.15, critMult: 3.0 },
  // Corrosion Beam — applies DoT that ignores armor reduction
  corrosion_beam:       { name: "Corrosion Beam",         category: "corrosion",    fireInterval: 12,  dmgMult: 0.40, penMult: 0.6, speed: 11, w: 8,  h: 3, spread: 0,    playerColor: "#88ff44", enemyColor: "#aaff22", corrosionDPS: 0.18 },
  // Phase Repeater — passes through shields entirely, half hull damage
  phase_repeater:       { name: "Phase Repeater",         category: "phase",        fireInterval: 10,  dmgMult: 0.25, penMult: 0.8, speed: 12, w: 7,  h: 3, spread: 0,    playerColor: "#aaaaff", enemyColor: "#8888ff" },
  // Chain Arc — zaps primary then chains to 2 nearby enemies at 55% damage per hop
  chain_arc:            { name: "Chain Arc",              category: "laser",        fireInterval: 18,  dmgMult: 0.80, penMult: 0.9, speed: 11, w: 9,  h: 4, spread: 0,    playerColor: "#44ffff", enemyColor: "#ff44ff", chainHops: 2, chainRange: 160, chainDmgMult: 0.55 },
  // Void Cannon — slow massive AOE; destroys your shields, 50% dmg to you and allies in AOE
  void_cannon:          { name: "Void Cannon",            category: "void",         fireInterval: 55,  dmgMult: 6.00, penMult: 3.0, speed: 5,  w: 20, h: 8, spread: 0,    playerColor: "#8800ff", enemyColor: "#aa00ff", aoeRadius: 120, voidSelfDmg: true },
  // Overload Bolt — slow rate but staggers every target hit (brief movement stop, 45 frames)
  overload_bolt:        { name: "Overload Bolt",          category: "laser",        fireInterval: 50,  dmgMult: 2.20, penMult: 1.8, speed: 9,  w: 14, h: 5, spread: 0,    playerColor: "#ffff00", enemyColor: "#ffaa00", staggerOnHit: true, staggerDur: 45 },
  // Distortion Pulse — 25% chance to bypass shields entirely per shot
  distortion_pulse:     { name: "Distortion Pulse",       category: "distortion",   fireInterval: 20,  dmgMult: 0.45, penMult: 0.5, speed: 9,  w: 10, h: 5, spread: 0.05, playerColor: "#cc44ff", enemyColor: "#ff44cc", shieldBypassChance: 0.25, stunOnHull: true },

  // ── BESPOKE ALTERNATE WEAPONS (ship-locked) ────────────────────────────────
  // Comet base is now single-shot ballistic_cannon. Nova Burst = 3-shot light-spread long-range fan
  nova_burst:           { name: "Nova Burst",             category: "ballistic",    fireInterval: 30,  dmgMult: 1.60, penMult: 2.0, speed: 14, w: 13, h: 4, spread: 0.07, playerColor: "#ff8844", enemyColor: "#ff6622", novaFan: true, fanShots: 3, bespoke: true },
  // Shadow Round — vengeance cannon speed/dmg + 35% chance phase through shields + damage trail
  shadow_round:         { name: "Shadow Round",           category: "ballistic",    fireInterval: 30,  dmgMult: 1.90, penMult: 2.2, speed: 12, w: 15, h: 5, spread: 0,    playerColor: "#ff1166", enemyColor: "#880044", shadowPhaseChance: 0.35, shadowTrail: true, bespoke: true },
  // Siege Breaker — 3-shot burst escalating 1× / 1.5× / 2.5×, third shot staggers
  siege_breaker:        { name: "Siege Breaker",          category: "ballistic",    fireInterval: 30,  dmgMult: 1.90, penMult: 2.2, speed: 9,  w: 15, h: 5, spread: 0,    playerColor: "#ff6600", enemyColor: "#ff4400", siegeBursts: 3, bespoke: true },
  // Vortex Cannon — slow AOE shell that pulls enemies inward on impact
  vortex_cannon:        { name: "Vortex Cannon",          category: "laser",        fireInterval: 60,  dmgMult: 4.00, penMult: 2.5, speed: 4,  w: 22, h: 10, spread: 0,   playerColor: "#00ffaa", enemyColor: "#00cc88", aoeRadius: 90, vortexPull: true, vortexPullDur: 60, bespoke: true },
  // Scatter Gatling — cone burst, gatling RPM but spread wide; rewards close range
  scatter_gatling:      { name: "Scatter Gatling",        category: "ballistic",    fireInterval: 7,   dmgMult: 0.35, penMult: 1.2, speed: 14, w: 6,  h: 3, spread: 0.18, playerColor: "#ffcc44", enemyColor: "#ffaa22", scattergun: true, pellets: 3, rangeFraction: 0.35, piercing: true, bespoke: true },
  // Gravity Beam — slow hitscan that pulls enemies toward impact for 90 frames
  gravity_beam:         { name: "Gravity Beam",           category: "distortion",   fireInterval: 90,  dmgMult: 6.00, penMult: 3.0, speed: 22, w: 30, h: 4, spread: 0,    playerColor: "#8844ff", enemyColor: "#6622cc", hitscan: true, gravityPull: true, gravityPullDur: 90, bespoke: true },
};

function calcBaseDmg(size) { return Math.round(7  * Math.pow(1.52, size - 1)); }
function calcBasePen(size) { return Math.round(4  * Math.pow(1.62, size - 1)); }
function getWeaponStats(type, size) {
  const d = WEAPON_DEFS[type];
  if (!d) return null;
  const s = Math.max(1, Math.min(10, size));
  return { ...d, damage: Math.round(calcBaseDmg(s) * d.dmgMult), penetration: Math.round(calcBasePen(s) * d.penMult * 10) / 10, size: s };
}
function getStunDuration(weaponSize) { return 60 + Math.round(weaponSize * 28); }

const ARMOR_TYPES = {
  light:      { name: "Light",      minFull: 1, minHalf: 1 },
  medium:     { name: "Medium",     minFull: 2, minHalf: 1 },
  heavy:      { name: "Heavy",      minFull: 3, minHalf: 2 },
  subcapital: { name: "Subcapital", minFull: 4, minHalf: 3 },
  capital:    { name: "Capital",    minFull: 5, minHalf: 4 },
};
function armorDamageMultiplier(weaponSize, armorTypeKey) {
  const a = ARMOR_TYPES[armorTypeKey];
  if (!a) return 1;
  if (weaponSize >= a.minFull) return 1;
  if (weaponSize >= a.minHalf) return 0.5;
  return 0;
}

const ARMOR_UPGRADE_TIERS = {
  1: { name: "Stock Plating",  mult: 3.0 },
  2: { name: "Extra Plating",  mult: 5.0 },
  3: { name: "Hardened",       mult: 7.5 },
};
const ARMOR_UPGRADE_PRICES = { 2: 30000, 3: 120000 };


// === PER-SHIP UPGRADE PRICES ===
// Used for ALL upgrade types per ship. Replaces the old global SHIELD_TIER_PRICES/ARMOR_UPGRADE_PRICES/ENGINE_UPGRADE_PRICES.
// Wave money reference: W1=1k W3=2.5k W5=5k W7=9k W10=22k W12=35k W15=55k W17=100k W20=500k
const SHIP_UPGRADE_PRICES = {
  // ── SMALL (waves 1-4, ~3-8k accumulated) ─────────────────────────────────
  Starlight: { shield:{2:600,  3:2000  }, armor:{2:600,  3:2000  }, engine:{2:700,  3:2200  }, weapon:{2:800,  3:2500  }, missile:{2:600,  3:1800  } },
  Falcon:    { shield:{2:900,  3:2800  }, armor:{2:900,  3:2800  }, engine:{2:1000, 3:3200  }, weapon:{2:1100, 3:3500  }, missile:{2:900,  3:2800  } },
  // ── MEDIUM (waves 3-7, ~10-20k accumulated) ───────────────────────────────
  Rouge:     { shield:{2:2000, 3:6500  }, armor:{2:2000, 3:6500  }, engine:{2:2400, 3:7500  }, weapon:{2:2800, 3:8500  }, missile:{2:2000, 3:6500  }, turret:{2:3000, 3:9000  } },
  Marauder:  { shield:{2:2200, 3:7000  }, armor:{2:2400, 3:7500  }, engine:{2:2200, 3:7000  }, weapon:{2:2800, 3:8500  }, missile:{2:2000, 3:6500  }, turret:{2:3200, 3:9500  } },
  // ── HEAVY (waves 6-10, ~30-50k accumulated) ───────────────────────────────
  Wasp:      { shield:{2:7000, 3:21000 }, armor:{2:7000, 3:21000 }, engine:{2:8500, 3:25000 }, weapon:{2:9500, 3:28000 }, missile:{2:7000, 3:21000 }, turret:{2:10000,3:30000 } },
  Supernova: { shield:{2:8500, 3:25000 }, armor:{2:8500, 3:25000 }, engine:{2:8000, 3:23000 }, weapon:{2:11000,3:33000 }, missile:{2:8500, 3:25000 }, turret:{2:10000,3:30000 } },
  // ── SUBCAPITAL (Bulwark early cheap; Tempest waves 13+, ~120k) ────────────
  Bulwark:   { shield:{2:5000, 3:15000 }, armor:{2:6000, 3:18000 }, engine:{2:4500, 3:13500 }, weapon:{2:0,    3:0     }, missile:{2:4500, 3:13500 }, turret:{2:8000, 3:24000 } },
  Tempest:   { shield:{2:22000,3:65000 }, armor:{2:25000,3:75000 }, engine:{2:20000,3:60000 }, weapon:{2:28000,3:85000 }, missile:{2:22000,3:65000 }, turret:{2:25000,3:75000 } },
  // ── CAPITAL (waves 13-16, ~150-280k accumulated) ──────────────────────────
  Nemesis:   { shield:{2:50000,3:100000}, armor:{2:55000,3:110000}, engine:{2:45000,3:90000 }, weapon:{2:60000,3:120000}, missile:{2:50000,3:100000}, turret:{2:55000,3:110000} },
  Prometheus:{ shield:{2:60000,3:120000}, armor:{2:65000,3:130000}, engine:{2:55000,3:110000}, weapon:{2:75000,3:150000}, missile:{2:60000,3:120000}, turret:{2:70000,3:140000} },
  // ── SUPER-CAPITAL (waves 16-19, ~350-600k accumulated) ────────────────────
  Leviathan: { shield:{2:80000,3:200000}, armor:{2:80000,3:200000}, engine:{2:70000,3:175000}, weapon:{2:0,    3:0     }, missile:{2:75000,3:190000}, turret:{2:90000,3:225000} },
  Dominion:  { shield:{2:90000,3:225000}, armor:{2:90000,3:225000}, engine:{2:80000,3:200000}, weapon:{2:100000,3:250000},missile:{2:85000,3:215000}, turret:{2:95000,3:240000} },
  // ── SECRET (unlocked around wave 12, ~80-120k) ────────────────────────────
  Comet:     { shield:{2:8000, 3:24000 }, armor:{2:8000, 3:24000 }, engine:{2:9500, 3:28000 }, weapon:{2:11000,3:33000 }, missile:{2:8000, 3:24000 } },
  Vengeance:   { shield:{2:10000,3:30000 }, armor:{2:10000,3:30000 }, engine:{2:12000,3:36000 }, weapon:{2:0,    3:0     }, missile:{2:10000,3:30000 }, turret:{2:13000,3:39000} },
  Retribution: { shield:{2:15000,3:45000 }, armor:{2:18000,3:54000 }, engine:{2:16000,3:48000 }, weapon:{2:0,    3:0     }, missile:{2:15000,3:45000 }, turret:{2:20000,3:60000 } },
};

// === MISSILE STORAGE UPGRADES ===
const MISSILE_STORAGE_TIERS = {
  1: { name: "Stock Racks",   mult: 1.0  },
  2: { name: "Extended Racks", mult: 1.5  },
  3: { name: "Max Capacity",  mult: 2.0  },
};

// === WEAPON QUALITY UPGRADES ===
const WEAPON_QUALITY_TIERS = {
  1: { name: "Standard",    damageMult: 1.0  },
  2: { name: "Upgraded",    damageMult: 1.5  },
  3: { name: "Elite",       damageMult: 2.0  },
};

// === TURRET UPGRADE TIERS ===
const TURRET_UPGRADE_TIERS = {
  1: { name: "Stock Turrets",   rpmMult: 1.0 },
  2: { name: "High-RPM",        rpmMult: 1.5 },
  3: { name: "Overclocked",     rpmMult: 2.0 },
};

const SHIELD_TIERS = {
  1: { name: "Standard",   mult: 1.0, regenRate: 0.02 },
  2: { name: "Reinforced", mult: 1.5, regenRate: 0.04 },
  3: { name: "Milspec",    mult: 2.0, regenRate: 0.07 },
};
const SHIELD_TIER_PRICES = { 2: 20000, 3: 80000 };

// === ENGINE UPGRADES ===
const ENGINE_UPGRADE_TIERS = {
  1: { name: "Stock Engines",    speedMult: 1.00, boostDurMult: 1.00, boostCDMult: 1.00, dodgeBonus: 0.00 },
  2: { name: "Tuned Engines",    speedMult: 1.20, boostDurMult: 1.30, boostCDMult: 0.75, dodgeBonus: 0.05 },
  3: { name: "Overclocked",      speedMult: 1.50, boostDurMult: 1.60, boostCDMult: 0.50, dodgeBonus: 0.12 },
};
const ENGINE_UPGRADE_PRICES = { 2: 25000, 3: 100000 };

const ALLY_SHIP_DEFS = {
  Sprite:    { price: 0,       weaponSize: 1, hp: 60,   shields: 70,   armorType: "light",      image: "Galactic_Horizons_Sprite.png",        color: "#88ff88", w: 52,  h: 32, slotSize: "small" },
  Raptor:    { price: 5000,    weaponSize: 2, hp: 120,  shields: 130,  armorType: "light",      image: "Galactic_Horizons_AllyRaptor.png",       color: "#aaffaa", w: 52,  h: 32, slotSize: "small" },
  Rouge:     { price: 15000,   weaponSize: 3, hp: 300,  shields: 320,  armorType: "medium",     image: "Galactic_Horizons_Rougue.png",       color: "#aaffaa", w: 72,  h: 44, slotSize: "medium" },
  Wasp:      { price: 40000,   weaponSize: 4, hp: 500,  shields: 560,  armorType: "medium",     image: "Galactic_Horizons_Wasp.png",        color: "#aaffaa", w: 80,  h: 48, slotSize: "medium" },
  Supernova: { price: 60000,   weaponSize: 5, hp: 600,  shields: 680,  armorType: "heavy",      image: "Galactic_Horizons_Supernova.png", color: "#44ffcc", w: 92,  h: 56, slotSize: "medium" },
  Medic:     { price: 50000,   weaponSize: 0, hp: 450,  shields: 500,  armorType: "medium",     image: "Medic.png",        color: "#44ffee", w: 80,  h: 48, isHealer:true, slotSize: "medium" },
  // ── Heavy allies ──
  AllyTempest: { price: 280000, weaponSize: 5, hp: 2000, shields: 2200, armorType: "subcapital", image: "Tempest.png", color: "#00ffcc", w: 110, h: 60, doubleShot: true, pdc: 2, pdcSize: 5, slotSize: "heavy" },
  AllyBulwark: { price: 220000, weaponSize: 0, hp: 1750, shields: 1200, armorType: "subcapital", image: "Bulwark.png",    color: "#4488ff", w: 110, h: 60, pdc: 6, pdcSize: 4, isHeavyAlly: true, slotSize: "heavy" },
  // ── Capital ally ──
  AllyNemesis: { price: 800000, weaponSize: 8, hp: 1500, shields: 1800, armorType: "capital",    image: "Nemesis.png",       color: "#ffff44", w: 130, h: 68, doubleShot: true, bespoke: true, weaponType: "ballistic_cannon", pdc: 3, pdcSize: 3, slotSize: "capital" },
  // Secret ship allies — spawned by Retribution Ultimate Power
  CometAlly:    { price: 999999, weaponSize: 5, hp: 100,  shields: 90,   armorType: "light",   image: "Comet.png",        color: "#ff2200", w: 52,  h: 32, slotSize: "small" },
  VenganceAlly: { price: 999999, weaponSize: 8, hp: 200,  shields: 400,  armorType: "medium",  image: "Galactic_Horizons_Vengeance.png",        color: "#ff0044", w: 72,  h: 44, slotSize: "medium" },
};
const ALLY_SHIP_ORDER = ["Sprite","Raptor","Rouge","Wasp","Supernova","Medic","AllyTempest","AllyBulwark","AllyNemesis"];
// Slot size hierarchy: a slot of rank N can accept any ally of rank <= N
const ALLY_SLOT_RANK  = { small: 0, medium: 1, heavy: 2, capital: 3 };
const ALLY_SLOT_LABEL = { small: "Small", medium: "Medium", heavy: "Heavy", capital: "Capital" };
const ALLY_SLOT_COLOR = { small: "#888", medium: "#0af", heavy: "#ff8800", capital: "#ffaa00" };

// === SHIP DESCRIPTIONS ===
const SHIP_DESCRIPTIONS = {
  Starlight:  "Entry-level light fighter. Fast and responsive but fragile. Perfect for learning. Can become faster and dodgier for a short time.",
  Falcon:     "A nimble interceptor with better armament. Great speed, low survivability. Has a mode where it shortly phases out of dimensions, becoming invulnerable.",
  Rouge:      "Versatile medium gunship with a PDC mount and solid missiles. A reliable all-rounder. Can overclock its guns a lot for a short time.",
  Marauder:   "Rugged medium freighter turned fighter. Slower but tougher than the Rouge. Can become tougher for a short period of time.",
  Wasp:       "Heavy fighter with exceptional speed and an S4 PDC. Best early capital-killer. Can call in an extra ally.",
  Supernova:  "Heavy gunship with massive missile capacity and triple PDC array. Great fire support. Can fabricate missiles on the spot, or replace shot during a period of time.",
  Bulwark:    "Pure PDC platform — no main guns, but 10 turrets that shred anything incoming. Can overclock its turrets.",
  Tempest:    "Subcapital assault ship with twin S5 ballistic cannons and heavy PDC coverage. Can repair itself and allies for a short duration",
  Nemesis:    "Capital warship with twin S8 ballistic cannons. Devastating against large targets. Can go into overdrive to increase speed and tankyness.",
  Prometheus: "Heavy capital corvette with excellent shields, torpedo loadout, and six turret banks. It can replace missiles shot during a certain time period.",
  Leviathan:  "Super-capital carrier. Slow, but fields 8 ally slots. Built to command an army, it can make its allies invicible for a short time.",
  Dominion:   "The ultimate warship. Its railgun penetrates entire formations in a single shot. Nothing can stand in its way.",
  Comet:      "A ghost ship found drifting at the edge of the system. Unnaturally agile — and lucky. Seems like an elite would use this.",
  Retribution:"The Retribution was born from one pilot's refusal to die. A heavy ship that defies its class with blistering speed. Its S10 cannon fires in bursts that tear through capital armor. 'Ultimate Power' summons its fallen rivals to fight beside it.",
  Vengeance:  "A ship born from revenge. Bespoke high-velocity cannon hits like a capital ship. 'Revenge' mode pushes it beyond its limits — at a cost.",
};

// Ships that DO NOT get shield faces or directional armor (too small / no point)
const NO_SHIELD_FACES = new Set(["Starlight","Falcon","Comet","Vengeance","Retribution","Raptor","Rouge","Sprite","ShadowComet","ShadowVengeance"]);

const SHIPS = {
  // --- LIGHT ---
  Starlight:  { price: 0,         hp: 90,    shields: 120,  armor: 100, missiles: 2,  speed: 2.8,  weaponType: "laser_repeater",    weaponSize: 1,  bespoke: false, doubleShot: true, pdc: 0,  pdcSize: 0,                         image: "Starlight.png",        color: "#88aaff", size: 1,  missileType: 1, armorType: "light",      allySlots: ["small","small","small","small"] },
  Falcon:     { price: 20000,     hp: 70,    shields: 100,  armor: 100, missiles: 3,  speed: 3.8,  weaponType: "laser_repeater",    weaponSize: 2,  bespoke: false, pdc: 0,  pdcSize: 0,                         image: "Galactic_Horizons_Falcon.png",          color: "#ffbb00", size: 1,  missileType: 1, armorType: "light",      allySlots: ["small","small","small","small"] },
  // --- MEDIUM ---
  Rouge:      { price: 55000,     hp: 300,   shields: 450,  armor: 100, missiles: 12, speed: 1.7,  weaponType: "laser_repeater",    weaponSize: 3,  bespoke: false, pdc: 1,  pdcSize: 0,                         image: "Galactic_Horizons_Rougue.png",          color: "#ff8844", size: 2,  missileType: 2, armorType: "medium",     allySlots: ["small","small","medium","medium"] },
  Marauder:   { price: 70000,     hp: 380,   shields: 400,  armor: 100, missiles: 6,  speed: 1.5,  weaponType: "laser_repeater",    weaponSize: 3,  bespoke: false, pdc: 1,  pdcSize: 2,                         image: "Galactic_Horizons_Marauder.png",       color: "#ff9966", size: 2,  missileType: 2, armorType: "medium",     allySlots: ["small","small","medium","medium"] },
  // --- HEAVY ---
  Wasp:       { price: 140000,    hp: 500,   shields: 560,  armor: 100, missiles: 12, speed: 3.2,  weaponType: "laser_repeater",    weaponSize: 4,  bespoke: false, pdc: 1,  pdcSize: 4,                         image: "Galactic_Horizons_Wasp.png",           color: "#0099ff", size: 3,  missileType: 2, armorType: "medium",     allySlots: ["small","medium","medium","medium"] },
  Supernova:  { price: 160000,    hp: 1000,  shields: 900,  armor: 100, missiles: 52, speed: 1.0,  weaponType: "laser_repeater",    weaponSize: 5,  bespoke: false, doubleShot: true, pdc: 3,  pdcSize: 3,     image: "Galactic_Horizons_Supernova.png",    color: "#44ff88", size: 4,  missileType: 1, armorType: "heavy",      allySlots: ["small","medium","medium","medium","heavy"] },
  // --- SUBCAPITAL ---
  Bulwark:    { price: 350000,     hp: 1750,  shields: 1200, armor: 100, missiles: 16, speed: 0.75, weaponType: "none",              weaponSize: 0,  bespoke: true,  pdc: 10, pdcSize: 4,                         image: "Bulwark.png",       color: "#4488ff", size: 6,  missileType: 3, armorType: "subcapital", allySlots: ["small","small","medium","medium","heavy","heavy","heavy"] },
  Tempest:    { price: 380000,    hp: 2000,  shields: 2200, armor: 100, missiles: 32, speed: 0.70, weaponType: "laser_repeater",    weaponSize: 5,  bespoke: false, doubleShot: true, pdc: 4, pdcSizes: [5,5,4,4], image: "Tempest.png", color: "#00ffcc", size: 7,  missileType: 1, armorType: "subcapital", allySlots: ["small","small","medium","medium","medium","heavy","heavy","heavy"] },
  // --- CAPITAL ---
  Nemesis:    { price: 280000,    hp: 2000,  shields: 2500, armor: 100, missiles: 24, speed: 0.75, weaponType: "ballistic_cannon",  weaponSize: 8,  bespoke: true,  doubleShot: true, pdc: 6, pdcSize: 3,         image: "Nemesis.png",          color: "#ffff44", size: 6,  missileType: 3, armorType: "capital",    allySlots: ["small","medium","medium","heavy","heavy","heavy","heavy"],
    bespokeAlt: "vortex_cannon",   bespokeAltName: "Vortex Cannon" },
  Prometheus: { price: 500000,    hp: 5000,  shields: 4000, armor: 100, missiles: 30, speed: 0.6,  weaponType: "ballistic_gatling", weaponSize: 7,  bespoke: true,  pdc: 6,  pdcSize: 4,                         image: "Prometheus.png",       color: "#ff44ff", size: 7,  missileType: 3, armorType: "capital",    allySlots: ["small","small","medium","medium","heavy","heavy","heavy","heavy","heavy"],
    bespokeAlt: "scatter_gatling", bespokeAltName: "Scatter Gatling" },
  // --- SUPER CAPITAL ---
  Leviathan:  { price: 750000,    hp: 7500,  shields: 7000, armor: 100, missiles: 24, speed: 0.5,  weaponType: "none",              weaponSize: 0,  bespoke: false, pdc: 8, pdcSizes: [7,5,5,5,4,4,4,4], image: "Leviathan.png",  color: "#88ff00", size: 8,  missileType: 3, armorType: "capital",    allySlots: ["small","small","small","medium","medium","medium","heavy","heavy","heavy","heavy","capital","capital","capital"] },
  Dominion:   { price: 1200000,   hp: 10000, shields: 8000, armor: 100, missiles: 32, speed: 0.45, weaponType: "ballistic_railgun", weaponSize: 10, bespoke: true,  pdc: 8,  pdcSizes: [6,6,5,5,4,4,3,3],        image: "Dominion.png",            color: "#cc88ff", size: 10, missileType: 3, armorType: "capital",    allySlots: ["small","small","medium","medium","medium","heavy","heavy","heavy","heavy","capital","capital"],
    bespokeAlt: "gravity_beam",    bespokeAltName: "Gravity Beam" },
  // --- SECRET ---
  Comet:      { price: null,      hp: 100,   shields: 90,   armor: 100, missiles: 30,  speed: 4.0,  weaponType: "ballistic_cannon",  weaponSize: 5,  bespoke: true,  doubleShot: false, pdc: 0,  pdcSize: 0,     image: "Comet.png",           color: "#ff2200", size: 1,  missileType: 2, armorType: "light",      secret: true, allySlots: ["small","small","medium","medium"],
    bespokeAlt: "nova_burst", bespokeAltName: "Nova Burst" },
  Vengeance:  { price: null,      hp: 200,   shields: 400,  armor: 100, missiles: 20,  speed: 3.8,  weaponType: "vengeance_cannon",  weaponSize: 8,  bespoke: true,  doubleShot: false, burstFire: true, burstCount: 2, pdc: 1, pdcSize: 4,     image: "Galactic_Horizons_Vengeance.png",           color: "#ff0044", size: 2,  missileType: 2, armorType: "medium",     secret: true, allySlots: ["small","medium","medium","heavy","heavy"],
    bespokeAlt: "shadow_round",  bespokeAltName: "Shadow Round" },
  // ── SECRET: Retribution — 3-shot burst (base: 2→3 escalating) ──
  Retribution:{ price: null,      hp: 600,   shields: 500,  armor: 100, missiles: 20,  speed: 3.0,  weaponType: "ballistic_cannon",  weaponSize: 10, bespoke: true,  doubleShot: false, burstFire: true, burstCount: 2, pdc: 3, pdcSize: 5, image: "Retribution.png", color: "#ff4400", size: 3,  missileType: 3, armorType: "heavy",      secret: true, allySlots: ["small","medium","heavy","heavy","heavy","capital"],
    bespokeAlt: "siege_breaker", bespokeAltName: "Siege Breaker" },
};

const ENEMIES = {
  Raptor:      { hp: 120,   shields: 130,   armor: 200, speed: 3.8,  score: 100,   fireRate: 70, weaponType: "laser_repeater",    weaponSize: 2,  armorType: "light",      image: "Galactic_Horizons_Raptor_Enemy.png",         color: "#ff4444" },
  Rouge:       { hp: 500,   shields: 520,   armor: 200, speed: 2.0,  score: 350,   fireRate: 55, weaponType: "laser_repeater",    weaponSize: 3,  armorType: "medium",     image: "Galactic_Horizons_Rougue_Enemy.png",         color: "#ff8844" },
  Corsair:     { hp: 800,   shields: 750,   armor: 200, speed: 1.5,  score: 600,   fireRate: 50, weaponType: "laser_repeater",    weaponSize: 5,  armorType: "heavy",      image: "Corsair.png",         color: "#ff44ff" },
  Bulwark:     { hp: 3700,  shields: 4500,  armor: 200, speed: 0.35, score: 3000,  fireRate: 28, weaponType: "laser_repeater",    weaponSize: 4,  armorType: "subcapital", image: "EnemyBulwark.png",    color: "#4466ff" },
  Prometheus:  { hp: 8000,  shields: 7000,  armor: 200, speed: 0.25, score: 6000,  fireRate: 32, weaponType: "ballistic_cannon",  weaponSize: 6,  armorType: "capital",    image: "EnemyPrometheus.png", color: "#dd44ff" },
  Dominion:    { hp: 18000, shields: 14000, armor: 200, speed: 0.15, score: 10000, fireRate: 22, weaponType: "ballistic_railgun", weaponSize: 10, armorType: "capital",    image: "EnemyDominion.png",   color: "#ff0000" },
  Dreadnaught: { hp: 80000, shields: 60000, armor: 200, speed: 0.08, score: 50000, fireRate: 35, weaponType: "laser_cannon",      weaponSize: 8,  armorType: "capital",    image: "Dreadnaught1.png",    color: "#ff6600",
    animFrames: ["Dreadnaught1.png","Dreadnaught2.png","Dreadnaught3.png"], animPattern: [0,1,2,1], animSpeed: 20 },
  Healer:      { hp: 3500, shields: 3000,  armor: 200, speed: 0.28, score: 2500,  fireRate: 45, weaponType: "laser_cannon",      weaponSize: 4,  armorType: "subcapital", image: "EnemyMedic.png",      color: "#44ffaa" },
  Sprite:      { hp: 60,    shields: 70,    armor: 200, speed: 2.0,  score: 120,   fireRate: 60, weaponType: "laser_repeater",    weaponSize: 1,  armorType: "light",      image: "Harvester_Drone.png",          color: "#ef4a06" },
  ShadowComet: { hp: 1400,  shields: 1000,  armor: 300, speed: 4.5,  score: 0,     fireRate: 16, weaponType: "ballistic_cannon",  weaponSize: 8,  armorType: "light",      image: "EldritchComet1.png",  color: "#ff0044",
    animFrames: ["EldritchComet1.png","EldritchComet2.png","EldritchComet3.png"], animPattern: [0,1,0,2], animSpeed: 20 },
};

// ShadowVengeance animation data — boss is spawned in game.js, not ENEMIES
const SHADOW_VENGEANCE_ANIM = {
  image: "EldritchVengeance1.png",
  animFrames: ["EldritchVengeance1.png","EldritchVengeance2.png","EldritchVengeance3.png"],
  animPattern: [0,1,2,1],
  animSpeed: 20,
};

ENEMIES.Raptor.turrets = [
  { rx: 34, ry: 21, weaponType: "laser_repeater", weaponSize: 2, fireRate: 140 },
  { rx: 34, ry: 21, weaponType: "laser_repeater", weaponSize: 2, fireRate: 140 },
  { rx: 34, ry: 21, weaponType: "laser_repeater", weaponSize: 2, fireRate: 140 },
];
ENEMIES.Raptor.size = 2;

ENEMIES.Rouge.turrets = [
  { rx: 34, ry: 14, weaponType: "laser_repeater", weaponSize: 3, fireRate: 24 },
  { rx: 34, ry: 28, weaponType: "laser_repeater", weaponSize: 3, fireRate: 24 },
];
ENEMIES.Rouge.size = 4;

ENEMIES.Corsair.turrets = [
  { rx: 34, ry: 21, weaponType: "laser_cannon",   weaponSize: 4, fireRate: 28 },
  { rx: 20, ry: 10, weaponType: "laser_repeater",  weaponSize: 4, fireRate: 33 },
  { rx: 20, ry: 32, weaponType: "laser_repeater",  weaponSize: 4, fireRate: 33 },
];
ENEMIES.Corsair.size = 7;

ENEMIES.Bulwark.turrets = [
  { rx: 10, ry:  8, weaponType: "laser_cannon", weaponSize: 4, fireRate: 18 },
  { rx: 10, ry: 26, weaponType: "laser_cannon", weaponSize: 4, fireRate: 18 },
  { rx: 10, ry: 44, weaponType: "laser_cannon", weaponSize: 4, fireRate: 18 },
  { rx: 40, ry:  6, weaponType: "laser_cannon", weaponSize: 4, fireRate: 12 },
  { rx: 40, ry: 26, weaponType: "laser_cannon", weaponSize: 4, fireRate: 12 },
  { rx: 40, ry: 44, weaponType: "laser_cannon", weaponSize: 4, fireRate: 12 },
];
ENEMIES.Bulwark.size = 6;

ENEMIES.Prometheus.turrets = [
  { rx: 20,  ry: 10, weaponType: "ballistic_cannon", weaponSize: 6, fireRate: 22 },
  { rx: 20,  ry: 42, weaponType: "ballistic_cannon", weaponSize: 6, fireRate: 22 },
  { rx: 60,  ry:  8, weaponType: "laser_cannon",     weaponSize: 4, fireRate: 16 },
  { rx: 60,  ry: 44, weaponType: "laser_cannon",     weaponSize: 4, fireRate: 16 },
  { rx: 100, ry: 10, weaponType: "laser_cannon",     weaponSize: 4, fireRate: 14 },
  { rx: 100, ry: 42, weaponType: "laser_cannon",     weaponSize: 4, fireRate: 14 },
  { rx: 60,  ry:  8, weaponType: "laser_cannon",     weaponSize: 4, fireRate: 16 },
  { rx: 60,  ry: 44, weaponType: "laser_cannon",     weaponSize: 4, fireRate: 16 },
  { rx: 100, ry: 10, weaponType: "laser_cannon",     weaponSize: 4, fireRate: 14 },
  { rx: 100, ry: 42, weaponType: "laser_cannon",     weaponSize: 4, fireRate: 14 },
  { rx: 130, ry: 26, weaponType: "ballistic_cannon", weaponSize: 6, fireRate: 28 },
];
ENEMIES.Prometheus.size = 7;

ENEMIES.Dominion.turrets = (function () {
  const positions = [[20,10],[40,10],[60,10],[80,10],[100,10],[20,40],[40,40],[60,40],[80,40],[100,40],[60,60]];
  const configs = [
    { weaponType: "ballistic_cannon", weaponSize: 7 },
    { weaponType: "ballistic_cannon", weaponSize: 5 },
    { weaponType: "ballistic_cannon", weaponSize: 5 },
    { weaponType: "ballistic_cannon", weaponSize: 5 },
    { weaponType: "laser_cannon",     weaponSize: 5 },
    { weaponType: "laser_cannon",     weaponSize: 3 },
    { weaponType: "laser_cannon",     weaponSize: 3 },
    { weaponType: "laser_repeater",   weaponSize: 3 },
    { weaponType: "laser_repeater",   weaponSize: 3 },
    { weaponType: "laser_repeater",   weaponSize: 3 },
    { weaponType: "laser_repeater",   weaponSize: 3 },
    { weaponType: "ballistic_railgun",   weaponSize: 3 },
    { weaponType: "ballistic_railgun",   weaponSize: 3 },
  ];
  return positions.map((p, i) => ({
    rx: p[0], ry: p[1],
    weaponType: configs[i].weaponType,
    weaponSize: configs[i].weaponSize,
    fireRate: i < 5 ? 16 : 10
  }));
})();
ENEMIES.Dominion.size = 8;
ENEMIES.Dominion.beamCooldownFrames = 480;
ENEMIES.Dominion.beamDamage = 1200;

ENEMIES.Dreadnaught.turrets = (function () {
  const positions = [
    [15,15],[15,50],[15,85],[15,120],
    [45,8], [45,60],[45,115],
    [75,8], [75,60],[75,115],
    [105,8],[105,60],[105,115],
    [135,15],[135,50],[135,85],[135,120],
    [165,25],[165,70],
    [30,5], [30,130],
    [90,5], [90,130],
    [150,5],[150,130],
  ];
  const configs = [
    {weaponType:"laser_cannon",     weaponSize:8},
    {weaponType:"laser_cannon",     weaponSize:8},
    {weaponType:"laser_cannon",     weaponSize:8},
    {weaponType:"laser_cannon",     weaponSize:8},
    {weaponType:"ballistic_cannon", weaponSize:8},
    {weaponType:"ballistic_cannon", weaponSize:8},
    {weaponType:"ballistic_cannon", weaponSize:8},
    {weaponType:"ballistic_cannon", weaponSize:8},
    {weaponType:"laser_cannon",     weaponSize:6},
    {weaponType:"laser_cannon",     weaponSize:6},
    {weaponType:"laser_repeater",   weaponSize:5},
    {weaponType:"laser_repeater",   weaponSize:5},
    {weaponType:"laser_repeater",   weaponSize:5},
    {weaponType:"laser_repeater",   weaponSize:5},
    {weaponType:"ballistic_cannon", weaponSize:7},
    {weaponType:"ballistic_cannon", weaponSize:7},
    {weaponType:"laser_cannon",     weaponSize:7},
    {weaponType:"laser_cannon",     weaponSize:7},
    {weaponType:"ballistic_railgun",weaponSize:4},
    {weaponType:"ballistic_railgun",weaponSize:4},
    {weaponType:"laser_repeater",   weaponSize:4},
    {weaponType:"laser_repeater",   weaponSize:4},
    {weaponType:"ballistic_gatling",weaponSize:5},
    {weaponType:"ballistic_gatling",weaponSize:5},
    {weaponType:"laser_repeater",   weaponSize:6},
    {weaponType:"laser_repeater",   weaponSize:6},
  ];
  return positions.map((p,i)=>({
    rx:p[0], ry:p[1],
    weaponType:configs[i].weaponType,
    weaponSize:configs[i].weaponSize,
    fireRate:i<8?18:i<16?12:8,
  }));
})();
ENEMIES.Dreadnaught.size = 16;
ENEMIES.Dreadnaught.beamCooldownFrames = 720;
ENEMIES.Dreadnaught.beamWarningFrames  = 180;
ENEMIES.Dreadnaught.beamDamage         = 999999;
ENEMIES.Dreadnaught.beamCount          = 3;
ENEMIES.Dreadnaught.beamSpread         = 0.28;

ENEMIES.ShadowVengeance = {
  hp: 1500, shields: 800, armor: 300, speed: 5.0, score: 0,
  fireRate: 22, weaponType: "vengeance_cannon", weaponSize: 8,
  armorType: "medium", image: "Galactic_Horizons_Vengeance.png", color: "#cc0033",
};
ENEMIES.ShadowVengeance.size = 2;
ENEMIES.ShadowVengeance.turrets = [];
ENEMIES.ShadowVengeance.dodgeChance = 0.45;
ENEMIES.ShadowVengeance.isShadowVengance = true;
ENEMIES.ShadowVengeance.revengeChance = 0.0; // fills during fight

// Shadow Comet stats (fully upgraded Comet equivalent)
ENEMIES.ShadowComet.size = 1;
ENEMIES.ShadowComet.turrets = [];
ENEMIES.ShadowComet.dodgeChance = 0.55; // very hard to hit
ENEMIES.ShadowComet.isShadowComet = true;
ENEMIES.Healer.turrets = [
  { rx: 30, ry:  8, weaponType: "laser_cannon", weaponSize: 4, fireRate: 22 },
  { rx: 30, ry: 44, weaponType: "laser_cannon", weaponSize: 4, fireRate: 22 },
  { rx:  8, ry: 26, weaponType: "laser_repeater", weaponSize: 3, fireRate: 18 },
];
ENEMIES.Healer.size = 6;
ENEMIES.Healer.isHealer = true;
ENEMIES.Healer.healRadius = 280;
ENEMIES.Healer.healPerFrame = 8;


// Capital ships eligible for deploy mechanic
const CAPITAL_SHIPS = new Set(["Bulwark","Tempest","Nemesis","Prometheus","Leviathan","Dominion","Retribution"]);

// Max deployable ship size per capital (size<=N allowed, plus secrets regardless of size)
const CAPITAL_DEPLOY_LIMITS = {
  Nemesis:    { maxSize: 1 },
  Prometheus: { maxSize: 3 },
  Dominion:   { maxSize: 3 },
  Leviathan:  { maxSize: 4 },
  Retribution:{ maxSize: 1, onlyComet: true }, // Retribution can only deploy Comet
};

const MISSILE_TYPES = {
  1: { name: "Type 1 (Fast Strike)", speed: 8, damage: 400,  color: "#ff8800" },
  2: { name: "Type 2 (Standard)",    speed: 6, damage: 600,  color: "#ffaa44" },
  3: { name: "Type 3 (Warhead)",     speed: 4, damage: 1000, color: "#ff4444" },
};

const WAVES = [
  { reinforceDelay:4500, reinforceEnemies:["Raptor"], enemies: ["Raptor","Raptor","Raptor"],                                                                                          reward: 1000   },
  { reinforceDelay:4200, reinforceEnemies:["Raptor","Raptor"], enemies: ["Raptor","Raptor","Raptor","Raptor"],                                                                                 reward: 1500   },
  { reinforceDelay:3900, reinforceEnemies:["Raptor"], enemies: ["Raptor","Raptor","Raptor","Rouge"],                                                                                  reward: 2500   },
  { reinforceDelay:3900, reinforceEnemies:["Raptor","Raptor"], enemies: ["Rouge","Rouge","Raptor","Raptor"],                                                                                   reward: 3500   },
  { reinforceDelay:3600, reinforceEnemies:["Rouge"], enemies: ["Rouge","Rouge","Rouge","Raptor"],                                                                                    reward: 5000   },
  { reinforceDelay:3600, reinforceEnemies:["Rouge","Raptor"], enemies: ["Rouge","Rouge","Rouge","Raptor","Raptor","Raptor"],                                                                   reward: 7000   },
  { reinforceDelay:3300, reinforceEnemies:["Raptor","Raptor"], enemies: ["Corsair","Rouge","Raptor","Raptor"],                                                                                 reward: 9000   },
  { reinforceDelay:3300, reinforceEnemies:["Rouge","Raptor"], enemies: ["Corsair","Corsair","Rouge","Rouge","Raptor"],                                                                        reward: 12000  },
  { reinforceDelay:2700, reinforceEnemies:["Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor"], enemies: ["Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor"], reward: 16000 },
  { reinforceDelay:3000, reinforceEnemies:["Corsair","Raptor"], enemies: ["Bulwark","Corsair","Rouge","Raptor"],                                                                                reward: 22000  },
  { reinforceDelay:3000, reinforceEnemies:["Corsair","Corsair"], enemies: ["Bulwark","Corsair","Corsair","Rouge","Rouge"],                                                                       reward: 28000  },
  // Wave 12: Shadow Comet boss fight
  { shadowCometWave: true, reinforceDelay:0, reinforceEnemies:[], enemies: [], reward: 35000 },
  { reinforceDelay:2700, reinforceEnemies:["Bulwark","Corsair"], enemies: ["Bulwark","Bulwark","Corsair","Corsair","Corsair","Rouge","Rouge"],                                                    reward: 44000  },
  { reinforceDelay:2400, reinforceEnemies:["Bulwark","Corsair","Corsair"], enemies: ["Bulwark","Bulwark","Bulwark","Corsair","Corsair","Rouge","Rouge","Raptor","Healer"],                                           reward: 55000  },
  { reinforceDelay:2400, reinforceEnemies:["Corsair","Corsair","Raptor"], enemies: ["Prometheus","Healer","Corsair","Corsair","Rouge","Rouge","Raptor","Raptor"],                                                   reward: 70000  },
  { reinforceDelay:2250, reinforceEnemies:["Bulwark","Corsair","Rouge"], enemies: ["Prometheus","Healer","Bulwark","Corsair","Corsair","Rouge","Raptor","Raptor"],                                                 reward: 85000  },
  { reinforceDelay:2100, reinforceEnemies:["Corsair","Corsair","Corsair"], enemies: ["Dominion","Corsair","Corsair","Corsair","Rouge","Rouge"],                                                             reward: 100000 },
  { reinforceDelay:2100, reinforceEnemies:["Bulwark","Bulwark","Corsair"], enemies: ["Dominion","Bulwark","Bulwark","Corsair","Rouge","Rouge","Rouge"],                                                     reward: 130000 },
  { reinforceDelay:1950, reinforceEnemies:["Bulwark","Corsair","Corsair"], enemies: ["Prometheus","Dominion","Bulwark","Corsair","Corsair","Corsair","Corsair"],                                            reward: 160000 },
  // Wave 20: The Armada — largest non-boss fleet before the endgame
  { reinforceDelay:1800, reinforceEnemies:["Dominion","Bulwark","Bulwark"], enemies: ["Prometheus","Dominion","Healer","Healer","Bulwark","Bulwark","Corsair","Corsair","Corsair"], reward: 350000 },
  // ── WAVES 21-30: ARENA EVOLUTION ──────────────────────────────────────────────────────────────
  // Wave 21: Corsair Onslaught — massive swarm, 30 Corsairs + 12 Rouges + 8 Raptors with heavy reinforcements
  { reinforceDelay:2700, reinforceEnemies:["Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Rouge","Rouge","Rouge","Rouge","Raptor","Raptor","Raptor","Raptor"], enemies: ["Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Corsair","Rouge","Rouge","Rouge","Rouge","Rouge","Rouge","Rouge","Rouge","Rouge","Rouge","Rouge","Rouge","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor"], reward: 600000 },
  // Wave 22: Shadow Vengeance boss fight
  { shadowVenganceWave: true, reinforceDelay:0, reinforceEnemies:[], enemies: [], reward: 800000 },
  // Wave 23: Healer Fortress — 3 Healers with heavy escort + small ships screening them
  { reinforceDelay:2100, reinforceEnemies:["Healer","Corsair","Corsair","Rouge","Rouge"], enemies: ["Healer","Healer","Healer","Bulwark","Bulwark","Corsair","Corsair","Corsair","Rouge","Rouge","Rouge","Rouge","Raptor","Raptor","Raptor","Raptor"], reward: 500000 },
  // Wave 24: Capital Fleet
  { reinforceDelay:1950, reinforceEnemies:["Dominion","Bulwark","Corsair"], enemies: ["Prometheus","Prometheus","Dominion","Healer","Bulwark","Bulwark","Corsair","Corsair"], reward: 650000 },
  // Wave 25: The Gauntlet — capitals + small ships everywhere
  { reinforceDelay:1800, reinforceEnemies:["Prometheus","Dominion","Healer","Bulwark","Corsair","Corsair","Rouge","Rouge"], enemies: ["Prometheus","Dominion","Healer","Healer","Bulwark","Bulwark","Corsair","Corsair","Corsair","Corsair","Rouge","Rouge","Rouge","Rouge","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor"], reward: 800000 },
  // Wave 26: Twin Dominions — their fleets screen with small ships
  { reinforceDelay:1800, reinforceEnemies:["Dominion","Bulwark","Corsair","Corsair","Rouge","Raptor","Raptor"], enemies: ["Dominion","Dominion","Healer","Healer","Bulwark","Bulwark","Corsair","Corsair","Corsair","Corsair","Rouge","Rouge","Rouge","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor"], reward: 950000 },
  // Wave 27: The Harbinger — capitals + massive small ship escort
  { reinforceDelay:1650, reinforceEnemies:["Prometheus","Dominion","Healer","Bulwark","Corsair","Corsair","Rouge","Raptor","Raptor"], enemies: ["Prometheus","Prometheus","Prometheus","Dominion","Dominion","Healer","Healer","Healer","Bulwark","Bulwark","Corsair","Corsair","Corsair","Corsair","Rouge","Rouge","Rouge","Rouge","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor"], reward: 1100000 },
  // Wave 28: Raptor Ambush + Capitals — fast small ships mixed with heavies
  { reinforceDelay:1500, reinforceEnemies:["Dominion","Dominion","Healer","Bulwark","Bulwark"], enemies: ["Prometheus","Dominion","Dominion","Healer","Healer","Bulwark","Bulwark","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor"], reward: 1300000 },
  // Wave 29: Dreadnaught's Vanguard — final test before the boss
  { reinforceDelay:1500, reinforceEnemies:["Dominion","Dominion","Prometheus","Healer","Healer","Corsair","Corsair","Corsair","Rouge","Rouge","Raptor","Raptor"], enemies: ["Prometheus","Prometheus","Dominion","Dominion","Healer","Healer","Healer","Bulwark","Bulwark","Bulwark","Corsair","Corsair","Corsair","Corsair","Rouge","Rouge","Rouge","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor","Raptor"], reward: 1500000 },
  // Wave 30: DREADNAUGHT FINAL BOSS — reinforcements triggered at 50% HP, not timer
  { dreadnaughtFinalWave: true, reinforceDelay:0, reinforceEnemies:["Prometheus","Prometheus","Dominion","Healer","Bulwark","Bulwark","Corsair","Corsair","Corsair","Rouge","Rouge","Raptor","Raptor","Raptor","Raptor"], enemies: ["Dreadnaught"], reward: 3000000 },
];


const SHIP_SPECIALS = {
  Starlight:  { name:"Evasive Maneuver", cooldown:600,  duration:300, desc:"+50% dodge and speed boost for 5s." },
  Falcon:     { name:"Ghost Protocol",   cooldown:480,  duration:120, desc:"2 seconds of full invulnerability." },
  Rouge:      { name:"Suppression Burst",cooldown:600,  duration:180, desc:"All weapons fire at 3× RPM for 3s." },
  Marauder:   { name:"Damage Control",   cooldown:720,  duration:240, desc:"50% damage reduction for 4s." },
  Wasp:       { name:"Wingman",          cooldown:900,  duration:600, desc:"Summons your best ally as a temporary wingman for 10s." },
  Supernova:  { name:"Resupply Mode",    cooldown:600,  duration:360, desc:"Fire missiles free for 6s — or hold fire to restock some." },
  Bulwark:    { name:"Overshoot",        cooldown:720,  duration:300, desc:"All PDC turrets fire at double RPM for 5s." },
  Tempest:    { name:"Combat Medic",     cooldown:900,  duration:300, desc:"Repair pulse — heals you and all allies over 5s." },
  Nemesis:    { name:"Overclock",        cooldown:720,  duration:300, desc:"2× speed and −50% damage taken for 5s." },
  Prometheus: { name:"Torpedo Salvo",    cooldown:1800, duration:300, desc:"Fires 1/4 of missiles in sequence over 5s. No ammo cost." },
  Leviathan:  { name:"Fleet Vanguard",   cooldown:1800, duration:240, desc:"All allies: invincible + 2× RPM + 50% damage for 4s." },
  Dominion:   { name:"Overcharge",       cooldown:1200, duration:1,   desc:"Next railgun: instant, 3× damage, full pen. 20s cooldown." },
  Comet:      { name:"Ghost Mode",       cooldown:480,  duration:300, desc:"3× RPM, guns auto-aim, 100% dodge for 5s." },
  Retribution:{ name:"Ultimate Power", cooldown:1800, duration:600, desc:"Summon fully-upgraded Comet+Vengeance allies for 10s. +50% speed, base 50% dodge, 95% boosted dodge." },
  Vengeance:  { name:"Revenge",          cooldown:300,  duration:-1,  desc:"90% dodge, 2× dmg & speed. Costs 5hp/s. Toggle off to deactivate." },
};

// ── MISSILE KINDS ────────────────────────────────────────────
const MISSILE_KINDS = {
  standard: { name:"Standard",  slots:1,   aoe:0,    lockOn:true,  friendly:false, corrosion:false,
    desc:"Reliable homing missile." },
  emp:      { name:"EMP",       slots:1,   aoe:150,  lockOn:false, friendly:false, corrosion:false,
    desc:"AOE strips shields & stuns. No lock-on." },
  cluster:  { name:"Cluster",   slots:1,   aoe:0,    lockOn:true,  friendly:false, corrosion:false,
    desc:"Splits into 4 submunitions on impact." },
  nuke:     { name:"Nuke",      slots:5,   aoe:680,  lockOn:false, friendly:true,  corrosion:true, damageMult:5.0,
    desc:"MASSIVE AOE. Damages allies. 10s corrosion." },
  micro:    { name:"Micro",     slots:0.5, aoe:0,    lockOn:true,  friendly:false, corrosion:false, damageMult:0.5,
    desc:"Half a slot. Half damage. Two per slot." },
};

const MISSILE_TYPE_MULT = { 1:0.7, 2:1.0, 3:1.5 };

// ── ARCHETYPE WEIGHTS per enemy type ────────────────────────
const ARCHETYPE_POOL = {
  Raptor:  ["skirmisher","bruiser","adaptive","flanker","interceptor","suppressor"],
  Rouge:   ["skirmisher","bruiser","adaptive","interceptor","suppressor"],
  Corsair: ["bruiser","adaptive","flanker","interceptor"],
  Sprite:  ["skirmisher","adaptive"],
};
const ARCHETYPE_LABEL = {
  skirmisher:"SK", bruiser:"BR", adaptive:"AD",
  interceptor:"IC", flanker:"FL", suppressor:"SU",
};
const ARCHETYPE_COLOR = {
  skirmisher:"#88ccff", bruiser:"#ff6644", adaptive:"#cc88ff",
  interceptor:"#ff4488", flanker:"#ffcc44", suppressor:"#44ffcc",
};

function generateInfiniteWave(waveNum) {
  // Wave 22: Shadow Vengeance
  if (waveNum === 22) { return { shadowVenganceWave: true, enemies: [], reward: 800000 }; }
  // Shadow Comet every 10 waves after 12 (except 22)
  if (waveNum >= 12 && waveNum % 10 === 2) {
    return { shadowCometWave: true, enemies: [], reward: waveNum * 2000 };
  }
  const pool =
  waveNum < 5  ? ["Raptor"] :
  waveNum < 8  ? ["Raptor","Rouge"] :
  waveNum < 12 ? ["Raptor","Rouge","Corsair"] :
  waveNum < 18 ? ["Rouge","Corsair","Bulwark"] :
  waveNum < 25 ? ["Corsair","Bulwark","Prometheus","Dominion"] :
  ["Bulwark","Prometheus","Dominion"];
  const count = Math.floor(waveNum / 4 + 2) * 2;
  const enemies = [];
  for (let i = 0; i < count; i++) enemies.push(pool[Math.floor(Math.random() * pool.length)]);
  if (waveNum % 8  === 0) enemies.push("Bulwark");
  if (waveNum % 15 === 0) enemies.push("Dominion");
  if (waveNum % 25 === 0) enemies.push("Dreadnaught");
  return { enemies, reward: waveNum * 1500 };
}

// How many times has Shadow Comet been beaten (for infinite mode scaling)
// This is tracked in game.js via shadowCometKills
function getShadowCometStats(killCount) {
  const scaleMult = Math.pow(1.5, killCount);
  const base = ENEMIES.ShadowComet;
  return {
    ...base,
    hp:     Math.round(base.hp     * scaleMult),
    shields:Math.round(base.shields* scaleMult),
    speed:  Math.min(12, base.speed * scaleMult), // cap speed so it doesn't get insane
    damage: scaleMult, // multiplier applied to weapon damage in game.js
  };
}


// ============================================================
// THRUSTER EFFECTS
// ============================================================
const THRUSTER_SHAPES = {
  classic: { name: "Classic Streak",    desc: "Standard engine trail" },
  cone:    { name: "Wide Cone",         desc: "Broad plume exhaust" },
  ring:    { name: "Ring Pulse",        desc: "Expanding rings" },
  twin:    { name: "Twin Jets",         desc: "Two parallel streams" },
  spiral:  { name: "Spiral",           desc: "Rotating helix trail" },
  burst:   { name: "Particle Burst",   desc: "Scattered sparks" },
  blade:   { name: "Blade Trail",      desc: "Sharp energy slashes" },
  ghost:   { name: "Ghost Fade",       desc: "Ghostly afterimage" },
};
const THRUSTER_DEFAULT_COLOR = "#8084ff"; // all ships default
const THRUSTER_SHAPE_DEFAULTS = {
  Starlight:"classic", Falcon:"classic", Rouge:"classic", Marauder:"classic",
  Wasp:"classic", Supernova:"classic", Comet:"classic", Vengeance:"classic",
  Retribution:"classic", Bulwark:"classic", Tempest:"classic",
  Nemesis:"classic", Prometheus:"classic", Leviathan:"classic", Dominion:"classic",
};

// ============================================================
// SHIP MASTERY
// ============================================================
const MASTERY_MAX_LEVEL = 100;
const MASTERY_TOKEN_LEVELS = [10,20,30,40,50,60,70,80,90,100]; // 10 tokens total
const MASTERY_XP_PER_LEVEL = 200; // XP needed per level (flat)
function masteryXpToLevel(xp) { return Math.min(MASTERY_MAX_LEVEL, Math.floor(xp / MASTERY_XP_PER_LEVEL)); }
function masteryXpForNextLevel(xp) {
  const lvl = masteryXpToLevel(xp);
  if (lvl >= MASTERY_MAX_LEVEL) return 0;
  return (lvl + 1) * MASTERY_XP_PER_LEVEL - xp;
}
const MASTERY_TOKEN_UPGRADES = {
  weaponDamage: { name: "Weapon Damage",  desc: "+5% weapon damage per token", color: "#ff8800", maxTokens: 10, pctPerToken: 0.05 },
  fireRate:     { name: "Fire Rate",      desc: "+3% fire rate per token",      color: "#ff4400", maxTokens: 10, pctPerToken: 0.03 },
  maxHp:        { name: "Hull HP",        desc: "+8% max HP per token",         color: "#00ff88", maxTokens: 10, pctPerToken: 0.08 },
  maxShields:   { name: "Max Shields",    desc: "+8% max shields per token",    color: "#0af",    maxTokens: 10, pctPerToken: 0.08 },
  speed:        { name: "Speed",          desc: "+4% speed per token",          color: "#ffff44", maxTokens: 10, pctPerToken: 0.04 },
  dodgeChance:  { name: "Dodge Chance",   desc: "+2% dodge per token",          color: "#cc88ff", maxTokens: 10, pctPerToken: 0.02 },
};

// ============================================================
// PERSONAL RECORDS
// ============================================================
const RECORDS_SCHEMA = {
  maxWave:       { label: "Max Wave (Inf Mode)",        fmt: v => `Wave ${v}` },
  totalKills:    { label: "Total Enemies Killed",       fmt: v => v.toLocaleString() },
  shotsFired:    { label: "Total Shots Fired",          fmt: v => v.toLocaleString() },
  shotsHit:      { label: "Total Shots Hit",            fmt: v => v.toLocaleString() },
  shotsMissed:   { label: "Total Shots Missed",         fmt: v => v.toLocaleString() },
  accuracy:      { label: "Career Accuracy",            fmt: v => v.toFixed(1) + "%" },
  bossesKilled:  { label: "Bosses Defeated",            fmt: v => v.toLocaleString() },
  deaths:        { label: "Times Died",                 fmt: v => v.toLocaleString() },
  alliesFallen:  { label: "Allies Lost",                fmt: v => v.toLocaleString() },
  wardenCost:    { label: "Cost to Wardens",            fmt: v => "$" + v.toLocaleString() },
};

// Warden cost values (credits) per unit destroyed/used
const WARDEN_COSTS = {
  // Enemy ships: use their score value * 3
  bulletBallistic: 8,   // per ballistic shot fired
  bulletMissile:   250, // per missile fired
  allyDeath: null,      // = ally ship price (from ALLY_SHIP_DEFS.price)
  playerDeath: null,    // = ship price (from SHIPS[name].price || 0)
};

// ============================================================
// CHALLENGE SYSTEM
// ============================================================
const CHALLENGE_REWARD_TYPES = {
  credits:        { label: "Credits",        color: "#ffcc00" },
  weapon:         { label: "Special Weapon", color: "#ff8800" },
  ship:           { label: "Ship Unlock",    color: "#00ffcc" },
  title:          { label: "Title",          color: "#cc88ff" },
  thrusterColor:  { label: "Thruster Color", color: "#8084ff" },
  thrusterShape:  { label: "Thruster Shape", color: "#88aaff" },
};

// All fixed (permanent) challenges
const FIXED_CHALLENGES = [
  // ── SHADOW BOSS CHALLENGES (migrated from auto-reward) ──────────────────
  { id:"sc_defeat",      group:"shadow", tier:"gold",
    title:"Ghost Protocol",        desc:"Defeat the Shadow Comet",
    condition:{ type:"shadowBoss", boss:"ShadowComet", hitless:false },
    reward:{ type:"ship", value:"Comet" },
    hint:"The Shadow Comet appears mid-campaign. Survive long enough." },
  { id:"sc_perfect",     group:"shadow", tier:"gold",
    title:"Phantom Ace",           desc:"Defeat Shadow Comet without taking a hit",
    condition:{ type:"shadowBoss", boss:"ShadowComet", hitless:true },
    reward:{ type:"ship", value:"Vengeance" },
    hint:"Zero hits during the Shadow Comet fight." },
  { id:"sv_defeat",      group:"shadow", tier:"gold",
    title:"Vengeance Seeker",      desc:"Defeat the Shadow Vengeance",
    condition:{ type:"shadowBoss", boss:"ShadowVengance", hitless:false },
    reward:{ type:"ship", value:"Vengeance" },
    hint:"The Shadow Vengeance lurks at wave 22." },
  { id:"sv_perfect",     group:"shadow", tier:"gold",
    title:"Retribution",           desc:"Defeat Shadow Vengeance hitless with Vengeance fully upgraded",
    condition:{ type:"shadowBoss", boss:"ShadowVengance", hitless:true, requireFullUpgrade:"Vengeance" },
    reward:{ type:"ship", value:"Retribution" },
    hint:"Fully upgrade Vengeance, then defeat its shadow without getting hit." },

  // ── BESPOKE ALT WEAPONS ─────────────────────────────────────────────────
  { id:"nova_burst_unlock",    group:"weapon", tier:"silver",
    title:"Supernova Echo",        desc:"Get 500 kills while flying Comet",
    condition:{ type:"shipKills", ship:"Comet", kills:500 },
    reward:{ type:"weapon", value:"nova_burst" },
    hint:"Comet's alternate bespoke weapon — 3-shot light fan." },
  { id:"shadow_round_unlock",  group:"weapon", tier:"silver",
    title:"Shadow Marked",         desc:"Get 300 kills while flying Vengeance",
    condition:{ type:"shipKills", ship:"Vengeance", kills:300 },
    reward:{ type:"weapon", value:"shadow_round" },
    hint:"Vengeance's shadow variant — phase-through rounds." },
  { id:"siege_breaker_unlock", group:"weapon", tier:"silver",
    title:"Escalating Force",      desc:"Clear wave 25 in infinite mode on Retribution",
    condition:{ type:"waveReach", wave:25, ship:"Retribution" },
    reward:{ type:"weapon", value:"siege_breaker" },
    hint:"Retribution's alternate burst — escalating 3-shot." },
  { id:"vortex_cannon_unlock", group:"weapon", tier:"gold",
    title:"Event Horizon",         desc:"Reach wave 20 without losing Nemesis",
    condition:{ type:"surviveWaves", waves:20, ship:"Nemesis", noShipDeath:true },
    reward:{ type:"weapon", value:"vortex_cannon" },
    hint:"Nemesis's vortex — slow AOE shell." },
  { id:"scatter_gatling_unlock",group:"weapon", tier:"gold",
    title:"The Scatterer",         desc:"Kill 200 enemies in a single infinite session on Prometheus",
    condition:{ type:"sessionKills", kills:200, ship:"Prometheus" },
    reward:{ type:"weapon", value:"scatter_gatling" },
    hint:"Prometheus's shotgun-gatling hybrid." },
  { id:"gravity_beam_unlock",  group:"weapon", tier:"gold",
    title:"Singularity",           desc:"Achieve 500 distortion stun kills career-wide",
    condition:{ type:"careerStat", stat:"distortionStunKills", value:500 },
    reward:{ type:"weapon", value:"gravity_beam" },
    hint:"Dominion's gravity beam — pulls enemies to impact." },

  // ── SPECIAL WEAPONS ─────────────────────────────────────────────────────
  { id:"autocannon_s3",       group:"weapon", tier:"bronze",
    title:"Sustained Fire",        desc:"Fire 10,000 ballistic shots career-wide",
    condition:{ type:"careerStat", stat:"ballisticShotsFired", value:10000 },
    reward:{ type:"weapon", value:"autocannon_s3" },
    hint:"Autocannon size 3 — between gatling and cannon." },
  { id:"autocannon_s6",       group:"weapon", tier:"silver",
    title:"Iron Curtain",          desc:"Kill 1000 enemies with ballistic weapons",
    condition:{ type:"careerStat", stat:"ballisticKills", value:1000 },
    reward:{ type:"weapon", value:"autocannon_s6" },
    hint:"Autocannon size 6 — heavy autocannon." },
  { id:"lc_ballistic_s4",     group:"weapon", tier:"silver",
    title:"Coated Rounds",         desc:"Destroy 20 shield faces in one session",
    condition:{ type:"sessionStat", stat:"shieldFacesDestroyed", value:20 },
    reward:{ type:"weapon", value:"lc_ballistic_s4" },
    hint:"Laser-coated ballistic — eats shields and hull together." },
  { id:"critical_railgun_s5", group:"weapon", tier:"silver",
    title:"Critical Mass",         desc:"Land 10 railgun hits in a single wave",
    condition:{ type:"waveStat", stat:"railgunHits", value:10 },
    reward:{ type:"weapon", value:"critical_railgun_s5" },
    hint:"Critical railgun — 15% crit for 3× damage." },
  { id:"critical_railgun_s8", group:"weapon", tier:"gold",
    title:"Omnidirectional Crit",  desc:"Land 5 railgun critical hits in one wave",
    condition:{ type:"waveStat", stat:"railgunCrits", value:5 },
    reward:{ type:"weapon", value:"critical_railgun_s8" },
    hint:"Heavy critical railgun size 8." },
  { id:"corrosion_beam_s4",   group:"weapon", tier:"silver",
    title:"Acid Protocol",         desc:"Kill 50 enemies while they have corrosion",
    condition:{ type:"careerStat", stat:"corrosionKills", value:50 },
    reward:{ type:"weapon", value:"corrosion_beam_s4" },
    hint:"Corrosion beam — DoT that ignores armor." },
  { id:"phase_repeater_s4",   group:"weapon", tier:"silver",
    title:"Phase Shift",           desc:"Clear a wave without letting shields regenerate on any enemy",
    condition:{ type:"waveStat", stat:"noEnemyShieldRegen", value:1 },
    reward:{ type:"weapon", value:"phase_repeater_s4" },
    hint:"Phase repeater — bypasses shields, half hull." },
  { id:"chain_arc_s4",        group:"weapon", tier:"bronze",
    title:"Chain Reaction",        desc:"Hit 3 enemies with a single shot 20 times",
    condition:{ type:"careerStat", stat:"chainHits3", value:20 },
    reward:{ type:"weapon", value:"chain_arc_s4" },
    hint:"Chain arc — jumps to nearby enemies." },
  { id:"chain_arc_s7",        group:"weapon", tier:"silver",
    title:"Thunderstorm",          desc:"Hit 3 enemies with a single shot 100 times",
    condition:{ type:"careerStat", stat:"chainHits3", value:100 },
    reward:{ type:"weapon", value:"chain_arc_s7" },
    hint:"Heavy chain arc." },
  { id:"void_cannon_s5",      group:"weapon", tier:"gold",
    title:"Controlled Chaos",      desc:"Kill 10 enemies with void cannon AOE in one wave",
    condition:{ type:"waveStat", stat:"voidAOEKills", value:10 },
    reward:{ type:"weapon", value:"void_cannon_s5" },
    hint:"Void cannon — destroys your shields but massive AOE." },
  { id:"overload_bolt_s4",    group:"weapon", tier:"silver",
    title:"System Shock",          desc:"Stagger 100 enemies career-wide",
    condition:{ type:"careerStat", stat:"staggerKills", value:100 },
    reward:{ type:"weapon", value:"overload_bolt_s4" },
    hint:"Overload bolt — staggers every target hit." },
  { id:"distortion_pulse_s4", group:"weapon", tier:"bronze",
    title:"Quantum Burst",         desc:"Get 30 distortion bypasses in one session",
    condition:{ type:"sessionStat", stat:"distortionBypasses", value:30 },
    reward:{ type:"weapon", value:"distortion_pulse_s4" },
    hint:"Distortion pulse — 25% chance to bypass shields." },

  // ── TITLES ───────────────────────────────────────────────────────────────
  { id:"title_veteran",       group:"title", tier:"bronze",
    title:"Warden Veteran",        desc:"Survive to wave 20 in story mode",
    condition:{ type:"waveReach", wave:20 },
    reward:{ type:"title", value:"Veteran" }, hint:"" },
  { id:"title_ace",           group:"title", tier:"silver",
    title:"Warden Ace",            desc:"Hit 1000 shots with 80%+ accuracy in a session",
    condition:{ type:"sessionStat", stat:"accuracySession1000shots", value:0.80 },
    reward:{ type:"title", value:"Ace" }, hint:"" },
  { id:"title_ghost",         group:"title", tier:"gold",
    title:"Ghost",                 desc:"Clear 10 waves hitless career-wide",
    condition:{ type:"careerStat", stat:"hitlessWaves", value:10 },
    reward:{ type:"title", value:"Ghost" }, hint:"" },
  { id:"title_dreadnought",   group:"title", tier:"gold",
    title:"Dreadnought",           desc:"Kill the Dreadnaught boss",
    condition:{ type:"careerStat", stat:"dreadnaughtKills", value:1 },
    reward:{ type:"title", value:"Dreadnought" }, hint:"" },
  { id:"title_architect",     group:"title", tier:"silver",
    title:"Fleet Architect",       desc:"Deploy a full-slot ally loadout and win a wave",
    condition:{ type:"waveStat", stat:"fullAllySlotsWin", value:1 },
    reward:{ type:"title", value:"Fleet Architect" }, hint:"" },
  { id:"title_ghost_pilot",   group:"title", tier:"gold",
    title:"Ghost Pilot",           desc:"Defeat Shadow Comet AND Shadow Vengeance hitless",
    condition:{ type:"multi", ids:["sc_perfect","sv_perfect"] },
    reward:{ type:"title", value:"Ghost Pilot" }, hint:"Requires both perfect boss runs." },
  { id:"title_warden_legend", group:"title", tier:"gold",
    title:"Warden Legend",         desc:"Reach wave 50 in infinite mode",
    condition:{ type:"waveReach", wave:50, infinite:true },
    reward:{ type:"title", value:"Warden Legend" }, hint:"" },

  // ── THRUSTER SHAPES (challenge unlocks) ─────────────────────────────────
  { id:"thrust_ring",         group:"thruster", tier:"bronze",
    title:"Ring Propulsion",       desc:"Boost for 10,000 frames total career",
    condition:{ type:"careerStat", stat:"boostFrames", value:10000 },
    reward:{ type:"thrusterShape", value:"ring" }, hint:"" },
  { id:"thrust_twin",         group:"thruster", tier:"bronze",
    title:"Dual Burn",             desc:"Kill 500 enemies using boost-firing",
    condition:{ type:"careerStat", stat:"boostKills", value:500 },
    reward:{ type:"thrusterShape", value:"twin" }, hint:"" },
  { id:"thrust_spiral",       group:"thruster", tier:"silver",
    title:"Helix Drive",           desc:"Reach max ship mastery level on any ship",
    condition:{ type:"masteryLevel", level:100 },
    reward:{ type:"thrusterShape", value:"spiral" }, hint:"" },
  { id:"thrust_burst",        group:"thruster", tier:"silver",
    title:"Particle Storm",        desc:"Fire 50,000 shots total career",
    condition:{ type:"careerStat", stat:"shotsFired", value:50000 },
    reward:{ type:"thrusterShape", value:"burst" }, hint:"" },
  { id:"thrust_blade",        group:"thruster", tier:"gold",
    title:"Blade Runner",          desc:"Complete a perfect wave 20+ hitless",
    condition:{ type:"careerStat", stat:"hitlessWaves20plus", value:1 },
    reward:{ type:"thrusterShape", value:"blade" }, hint:"" },
  { id:"thrust_ghost",        group:"thruster", tier:"gold",
    title:"Ghost Protocol II",     desc:"Defeat both Shadow bosses hitless",
    condition:{ type:"multi", ids:["sc_perfect","sv_perfect"] },
    reward:{ type:"thrusterShape", value:"ghost" }, hint:"" },
  { id:"thrust_cone",         group:"thruster", tier:"bronze",
    title:"Afterburner",           desc:"Reach wave 10 in any mode",
    condition:{ type:"waveReach", wave:10 },
    reward:{ type:"thrusterShape", value:"cone" }, hint:"" },

  // ── THRUSTER COLORS ──────────────────────────────────────────────────────
  { id:"color_crimson",       group:"thruster", tier:"bronze",
    title:"Crimson Burn",          desc:"Die 10 times (learning the hard way)",
    condition:{ type:"careerStat", stat:"deaths", value:10 },
    reward:{ type:"thrusterColor", value:"#ff2200" }, hint:"" },
  { id:"color_gold",          group:"thruster", tier:"silver",
    title:"Gold Standard",         desc:"Earn $1,000,000 credits total career",
    condition:{ type:"careerStat", stat:"totalCreditsEarned", value:1000000 },
    reward:{ type:"thrusterColor", value:"#ffcc00" }, hint:"" },
  { id:"color_teal",          group:"thruster", tier:"bronze",
    title:"Cool Burn",             desc:"Win 5 waves without using missiles",
    condition:{ type:"careerStat", stat:"winsNoMissiles", value:5 },
    reward:{ type:"thrusterColor", value:"#00ffcc" }, hint:"" },
  { id:"color_white",         group:"thruster", tier:"gold",
    title:"Clean Burn",            desc:"Clear 20 waves with 90%+ accuracy career-wide",
    condition:{ type:"careerStat", stat:"highAccuracyWaves", value:20 },
    reward:{ type:"thrusterColor", value:"#ffffff" }, hint:"" },
  { id:"color_void",          group:"thruster", tier:"gold",
    title:"Void Touched",          desc:"Kill 10 enemies with Void Cannon AOE self-blast",
    condition:{ type:"waveStat", stat:"voidAOEKills", value:10 },
    reward:{ type:"thrusterColor", value:"#8800ff" }, hint:"" },
  { id:"color_green",         group:"thruster", tier:"bronze",
    title:"Bio Signature",         desc:"Get 50 corrosion kills",
    condition:{ type:"careerStat", stat:"corrosionKills", value:50 },
    reward:{ type:"thrusterColor", value:"#44ff44" }, hint:"" },
  { id:"color_pink",          group:"thruster", tier:"silver",
    title:"Flamingo",              desc:"Unlock 5 ally ships",
    condition:{ type:"careerStat", stat:"allyShipsOwned", value:5 },
    reward:{ type:"thrusterColor", value:"#ff44cc" }, hint:"" },
];

// Daily challenge pool (seeded by date, 3 drawn per day)
const DAILY_CHALLENGE_POOL = [
  { id:"d_100kills",      title:"Daily Carnage",     desc:"Get 100 kills in any session today",            condition:{ type:"sessionKills", kills:100 },    reward:{ type:"credits", value:5000 } },
  { id:"d_nohit_wave",    title:"Untouchable",       desc:"Clear any one wave without taking hull damage",  condition:{ type:"waveStat", stat:"hullHitlessWave", value:1 }, reward:{ type:"credits", value:8000 } },
  { id:"d_railgun_5",     title:"Rail Day",          desc:"Kill 5 enemies with railgun in one wave",       condition:{ type:"waveStat", stat:"railgunHits", value:5 }, reward:{ type:"credits", value:6000 } },
  { id:"d_ally_survive",  title:"No Man Left Behind",desc:"Finish a wave with all allies alive",           condition:{ type:"waveStat", stat:"allAlliesSurvived", value:1 }, reward:{ type:"credits", value:7000 } },
  { id:"d_missile_only",  title:"Missile Monday",    desc:"Kill 20 enemies with missiles only today",      condition:{ type:"sessionStat", stat:"missileKills", value:20 }, reward:{ type:"credits", value:9000 } },
  { id:"d_boost_kill10",  title:"Boost Fighter",     desc:"Kill 10 enemies while boosting today",          condition:{ type:"sessionStat", stat:"boostKills", value:10 }, reward:{ type:"credits", value:6000 } },
  { id:"d_capital_fight", title:"Capital Clash",     desc:"Kill an enemy capital ship today",              condition:{ type:"sessionStat", stat:"capitalKills", value:1 }, reward:{ type:"credits", value:15000 } },
  { id:"d_10waves",       title:"Endurance",         desc:"Survive 10 waves in one session today",         condition:{ type:"sessionWaves", waves:10 }, reward:{ type:"credits", value:12000 } },
  { id:"d_no_missile",    title:"Iron Fist",         desc:"Clear a wave without firing any missiles",      condition:{ type:"waveStat", stat:"noMissileWave", value:1 }, reward:{ type:"credits", value:5000 } },
  { id:"d_distortion",    title:"Phase Shift",       desc:"Stun 10 enemies with distortion weapons today", condition:{ type:"sessionStat", stat:"distortionStuns", value:10 }, reward:{ type:"credits", value:7000 } },
  { id:"d_50acc",         title:"Precision Strike",  desc:"Finish a wave with 80%+ shot accuracy",        condition:{ type:"waveStat", stat:"waveAccuracy80", value:1 }, reward:{ type:"credits", value:8000 } },
  { id:"d_no_ally_death", title:"Shield Wall",       desc:"Clear 3 waves with no ally deaths today",       condition:{ type:"sessionStat", stat:"wavesNoAllyDeath", value:3 }, reward:{ type:"credits", value:10000 } },
];

// ============================================================
// FLIGHT PROFILES — hull turn rate + weapon gimbal (Arena V2 §10)
// turnSpeed is rad/frame. Derived from a target 180-degree reversal time:
//     turnSpeed = PI / (seconds * 60)
// gimbalCone is the max radians a weapon may deviate from hull facing.
// Outside the cone the weapon HOLDS FIRE — it does not clamp and shoot wide.
// ============================================================
const TURN_180_SECONDS = {
  light:        0.15,
  medium:       0.50,
  heavy:        1.20,
  subcapital:   1.55,
  capital:      2.40,
  supercapital: 3.60,
};

const _T = s => Math.PI / (s * 60);

const FLIGHT_PROFILES = {
  // class defaults
  light:        { turnSpeed: _T(TURN_180_SECONDS.light),        gimbalCone: 20 * Math.PI / 180 },
  medium:       { turnSpeed: _T(TURN_180_SECONDS.medium),       gimbalCone: 45 * Math.PI / 180 },
  heavy:        { turnSpeed: _T(TURN_180_SECONDS.heavy),        gimbalCone: 25 * Math.PI / 180 },
  subcapital:   { turnSpeed: _T(TURN_180_SECONDS.subcapital),   gimbalCone: 30 * Math.PI / 180 },
  capital:      { turnSpeed: _T(TURN_180_SECONDS.capital),      gimbalCone: 35 * Math.PI / 180 },
  supercapital: { turnSpeed: _T(TURN_180_SECONDS.supercapital), gimbalCone: 35 * Math.PI / 180 },
};

// Per-ship overrides. Specials trade ALL gimbal for hull agility:
// their gun line IS their shield facing, permanently.
const FLIGHT_OVERRIDES = {
  Nemesis:     { gimbalCone: 60 * Math.PI / 180 },
  Leviathan:   { gimbalCone: 60 * Math.PI / 180, turnSpeed: _T(TURN_180_SECONDS.supercapital) },
  Dominion:    {                                  turnSpeed: _T(TURN_180_SECONDS.supercapital) },
  Comet:       { turnSpeed: _T(0.10), gimbalCone: 0 },
  Vengeance:   { turnSpeed: _T(0.22), gimbalCone: 0 },
  Retribution: { turnSpeed: _T(0.50), gimbalCone: 0 },
};

// SHIPS has no "supercapital" armorType, so size >= 8 promotes capital -> supercapital.
function getShipClass(shipName) {
  const d = (typeof SHIPS !== "undefined" && SHIPS[shipName]) || null;
  if (!d) return "medium";
  let cls = d.armorType || "medium";
  if (cls === "capital" && (d.size || 0) >= 8) cls = "supercapital";
  return cls;
}
function getFlightProfile(shipName) {
  const d = (typeof SHIPS !== "undefined" && SHIPS[shipName]) || null;
  if (!d) return { ...FLIGHT_PROFILES.medium };
  const base = FLIGHT_PROFILES[getShipClass(shipName)] || FLIGHT_PROFILES.medium;
  return { ...base, ...(FLIGHT_OVERRIDES[shipName] || {}) };
}

// ============================================================
// HANDLING PROFILES (Step 3) - how a hull gets up to speed and how long it glides
// ============================================================
// Top speed stays in SHIPS.speed (engine tier and mastery scale it). Handling is the
// rest of the feel: acceleration, friction, boost punch. Turn rate and gimbal live in
// FLIGHT_PROFILES above.
//
// Every logic frame (60Hz):   v = (v + accelFrac * vmax) * friction,   then v is capped at vmax.
// Without the cap that is      v_n = r * vmax * (1 - friction^n),     r = accelFrac * friction / (1 - friction)
// Profiles are authored as two times, so nobody has to think in friction numbers:
//   coastSec  seconds for speed to fall to 10% once input stops:   friction = 0.1 ^ (1 / (60 * coastSec))
//   topSec    seconds to reach top speed from a standstill (n = 60 * topSec frames, r * (1 - friction^n) = 1):
//             r = 1 / (1 - friction^n),   accelFrac = r * (1 - friction) / friction
// MEDIUM is the original game (friction 0.86, accelFrac 0.20 = 0.19 s to top speed, 0.25 s coast) and is
// kept as literal numbers so medium hulls move exactly like before Step 3.
// Roles and controlMode are data hooks for the combat rework: a "pilot" hull is flown
// directly; a later "turret" mode could let capitals hold position and aim batteries.
const _hFric  = coastSec => Math.pow(0.1, 1 / (60 * coastSec));
const _hAccel = (topSec, f) => { const r = 1 / (1 - Math.pow(f, 60 * topSec)); return r * (1 - f) / f; };
const BOOST_LEGACY = { boostSpeedMult: 2.0, boostAccelMult: 2.5, boostTurnMult: 1.4 };
function _H(topSec, coastSec, extra) {
  const friction = _hFric(coastSec);
  return { friction, accelFrac: _hAccel(topSec, friction), ...BOOST_LEGACY, controlMode: "pilot", ...(extra || {}) };
}
const HANDLING_PROFILES = {
  light:        { role: "interceptor", ..._H(0.08, 0.18) },
  medium:       { role: "fighter", friction: 0.86, accelFrac: 0.20, ...BOOST_LEGACY, controlMode: "pilot" },
  heavy:        { role: "gunship",    ..._H(0.40, 0.50) },
  subcapital:   { role: "frigate",    ..._H(0.55, 0.70) },
  capital:      { role: "cruiser",    ..._H(0.75, 0.95) },
  supercapital: { role: "battleship", ..._H(1.00, 1.30) },
};
// Per-ship overrides. The three special hulls are the fastest in the game: near-instant
// thrust, a longer glide, and a harder boost. They keep their class turn rate overrides.
const HANDLING_OVERRIDES = {
  Comet:       _H(0.05, 0.30, { role: "interceptor", boostSpeedMult: 2.4, boostAccelMult: 3.0, boostTurnMult: 1.6 }),
  Vengeance:   _H(0.07, 0.28, { role: "striker",     boostSpeedMult: 2.3, boostAccelMult: 2.8, boostTurnMult: 1.5 }),
  Retribution: _H(0.12, 0.30, { role: "assault",     boostSpeedMult: 2.2, boostAccelMult: 2.7, boostTurnMult: 1.5 }),
};
function getHandling(shipName) {
  const base = HANDLING_PROFILES[getShipClass(shipName)] || HANDLING_PROFILES.medium;
  return { ...base, ...(HANDLING_OVERRIDES[shipName] || {}) };
}
// Readable numbers for a profile (debug overlay, tests, tuning).
function describeHandling(h) {
  const r = h.accelFrac * h.friction / (1 - h.friction);
  const topFrames = r > 1 ? Math.log(1 - 1 / r) / Math.log(h.friction) : Infinity;
  return { overshoot: r, topSec: topFrames / 60, coastSec: Math.log(0.1) / Math.log(h.friction) / 60 };
}

// ============================================================
// INPUT: ACTIONS, DEFAULT BINDINGS, TUNING (Step 3)
// ============================================================
// Every device produces the same actions (input.js). kind "hold" is read as a state,
// "press" fires once per press. buffer = frames a press is remembered when the action is not ready yet.
// Aim is analog (mouse position, right stick, touch) so it is not a bindable action.
// There is no dodge button: dodge is a passive chance to avoid a hit.
const INPUT_ACTIONS = {
  moveUp:       { label: "Move up",           kind: "hold" },
  moveDown:     { label: "Move down",         kind: "hold" },
  moveLeft:     { label: "Move left",         kind: "hold" },
  moveRight:    { label: "Move right",        kind: "hold" },
  fire:         { label: "Fire",              kind: "hold" },
  missile:      { label: "Fire missile",      kind: "hold" },
  boost:        { label: "Boost",             kind: "hold",  buffer: 12 },
  reload:       { label: "Reload",            kind: "press" },
  special:      { label: "Special ability",   kind: "press", buffer: 12 },
  ping:         { label: "Ping target",       kind: "press" },
  formation:    { label: "Cycle formation",   kind: "press" },
  cycleMissile: { label: "Cycle missile",     kind: "press" },
  deploy:       { label: "Deploy / recall",   kind: "press" },
  pause:        { label: "Pause",             kind: "press" },
  dash:         { label: "Dash (Story)",      kind: "press", buffer: 6 },
  boostToggle:  { label: "Boost toggle (Story)", kind: "press" },
  alt:          { label: "Alt fire (Story)",  kind: "hold" },
  parry:        { label: "Parry (Story)",     kind: "press", buffer: 6 },
  swapMode:     { label: "Weapon wheel (Story): tap = last gun, hold = wheel", kind: "hold" },
  ball:         { label: "Throw ball, any gun (Story)", kind: "press" },
  hook:         { label: "Hook, any gun (Story)", kind: "press" },
  device:       { label: "Beacon device, any gun (Story)", kind: "press" },
  mark:         { label: "Mark / detonate, any gun (Story)", kind: "press" },
  recall:       { label: "Blade: recall or throw, any gun (Story)", kind: "press" },
  snap:         { label: "Snap rail shot, any gun (Story)", kind: "press" },
  lastGun:      { label: "Last gun (Story)", kind: "press" },
  mend:         { label: "Mend: hold to burn momentum for hull (Story)", kind: "hold" },
  surge:        { label: "Surge: reload, vent, dash charge (Story)", kind: "press" },
  duo:          { label: "With Badger: Crossfire (Story)", kind: "press" },
  lamp:         { label: "Headlight, in the dark (Story)", kind: "press" },
  mode1:        { label: "Gun mode 1 (Story)", kind: "press" },
  mode2:        { label: "Gun mode 2 (Story)", kind: "press" },
  mode3:        { label: "Gun mode 3 (Story)", kind: "press" },
  mode4:        { label: "Gun mode 4 (Story)", kind: "press" },
  mode5:        { label: "Gun mode 5 (Story)", kind: "press" },
  mode6:        { label: "Gun mode 6 (Story)", kind: "press" },
};
// Keyboard uses KeyboardEvent.code, gamepad uses the names in GAMEPAD_BUTTONS (standard mapping:
// Xbox, PlayStation and Switch pads all report the same layout). Players' changes are stored in
// gameSettings.bindings with the same shape and only for the actions they changed.
const DEFAULT_BINDINGS = {
  keyboard: {
    moveUp: ["KeyW", "ArrowUp"], moveDown: ["KeyS", "ArrowDown"], moveLeft: ["KeyA", "ArrowLeft"], moveRight: ["KeyD", "ArrowRight"],
    fire: ["Space"], missile: ["KeyF"], boost: ["ShiftLeft", "ShiftRight"],
    reload: ["KeyV"], special: ["KeyQ"], ping: ["KeyR"], formation: ["KeyE"], cycleMissile: ["KeyT"], deploy: ["KeyG"],
    pause: ["Escape", "KeyP"], dash: ["ShiftLeft", "ShiftRight"], boostToggle: ["KeyC"],
    duo: ["KeyX"], lamp: ["KeyL"], alt: ["KeyN"], parry: ["KeyE"], swapMode: ["KeyQ"], ball: ["KeyF", "KeyB"], hook: ["KeyR"], device: ["KeyG"], mark: ["KeyV"], recall: ["KeyT"], snap: ["KeyY"], lastGun: [], mend: ["KeyH"], surge: ["KeyZ"], mode1: ["Digit1"], mode2: ["Digit2"], mode3: ["Digit3"], mode4: ["Digit4"], mode5: ["Digit5"], mode6: ["Digit6"],
  },
  gamepad: {
    moveUp: ["DUp"], moveDown: ["DDown"], moveLeft: ["DLeft"], moveRight: ["DRight"],
    fire: ["RT"], missile: ["LT"], boost: ["A"],
    reload: ["B"], special: ["X"], ping: ["Y"], formation: ["RB"], cycleMissile: ["LB"], deploy: ["Back"],
    pause: ["Start"], dash: ["B"], boostToggle: ["L3"],
    duo: ["Back"], lamp: ["Back"], alt: ["LT"], parry: ["RB"], swapMode: ["Y"], ball: ["A"], hook: ["LB"], device: ["DUp"], mark: ["DRight"], recall: ["DLeft"], snap: ["DDown"], lastGun: [], mend: ["X"], surge: ["R3"], mode1: [], mode2: [], mode3: [], mode4: [], mode5: [], mode6: [],
  },
};
// Index = Gamepad API standard-mapping button index. The sticks move (axes 0,1) and aim (axes 2,3).
const GAMEPAD_BUTTONS = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "L3", "R3", "DUp", "DDown", "DLeft", "DRight", "Home"];
const RESERVED_KEYS = ["F3", "F5", "F11", "F12", "Tab"];   // cannot be bound
const INPUT_TUNING = {
  padDeadzone: 0.20,        // default, player can change it in Settings
  padAimThreshold: 0.20,    // aim stick deflection (after the deadzone) that takes over aim from the mouse
  padAimDistance: 800,      // how far ahead of the ship the aim point sits (same as the phone stick)
  navStickThreshold: 0.6,   // left stick push that counts as a menu direction
  navFirstRepeatMs: 380, navRepeatMs: 130,
  navFocusWindowMs: 20000,  // menus auto-focus a button for this long after the last controller input
};

// Shortest signed angle from a to b, in (-PI, PI].
function angleDelta(a, b) {
  let d = b - a;
  while (d >  Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// ============================================================
// ARENA V2 §4.2 — asymmetric shield face profiles
// Same total shields, different distribution. Fortress goes on hulls that
// CANNOT dodge (see §1.1): they eat hits fore and aft while rotating.
// ============================================================
const SHIELD_PROFILES = {
  balanced: { front: 0.25,  back: 0.25,  left: 0.25,  right: 0.25  },
  prow:     { front: 0.40,  back: 0.15,  left: 0.225, right: 0.225 },
  evasive:  { front: 0.20,  back: 0.20,  left: 0.30,  right: 0.30  },
  fortress: { front: 0.30,  back: 0.30,  left: 0.20,  right: 0.20  },
};
const SHIP_SHIELD_PROFILE = {
  Marauder: "balanced", Wasp: "evasive",
  Supernova: "prow", Tempest: "prow", Nemesis: "prow", Prometheus: "prow",
  Bulwark: "fortress", Leviathan: "fortress", Dominion: "fortress",
};
function getShieldProfile(name){
  return SHIELD_PROFILES[SHIP_SHIELD_PROFILE[name] || "balanced"] || SHIELD_PROFILES.balanced;
}

// ============================================================
// ARENA V2 §6 — enemy affixes
// Aura is a STEADY outline (telegraph is a pulse) - never confuse the two.
// ============================================================
const AFFIXES = {
  shielded: { name:"Shielded", color:"#00aaff", desc:"Double shields, half regen" },
  volatile: { name:"Volatile", color:"#ff4400", desc:"Detonates on death" },
  swift:    { name:"Swift",    color:"#ffcc44", desc:"Faster, frailer" },
  warded:   { name:"Warded",   color:"#cc88ff", desc:"Frontal damage resistance" },
  linked:   { name:"Linked",   color:"#44ffcc", desc:"Shares damage with other Linked" },
};
const AFFIX_ORDER = ["shielded","volatile","swift","warded","linked"];
const AFFIX_BASE_CHANCE = 0.15;   // from wave 5
const AFFIX_PER_WAVE    = 0.01;
const AFFIX_MAX_CHANCE  = 0.30;
const AFFIX_START_WAVE  = 5;
const VOLATILE_RADIUS   = 120;
const VOLATILE_HP_FRAC  = 0.40;
const AFFIX_STRIP_FRAMES = 180;   // distortion strips an affix for 3s

// ============================================================
// ARENA V2 §2 — heat
// heatPerShot derived from fireInterval so every gun redlines at the SAME TIME
// (240 frames of held trigger), not the same shot count.
// ============================================================
const HEAT_REDLINE_FRAMES = 480;  // 8.0s of continuous fire to reach 100
const HEAT_REDLINE_START  = 70;   // bonus band begins
const HEAT_COOL_PER_FRAME = 100/120;   // full cool in 2.0s (was 3.0s)
const HEAT_COOL_DELAY     = 18;        // 0.3s after last shot (was 0.5s)
const HEAT_LOCKOUT_FRAMES = 75;        // 1.25s (was 2.0s)
const HEAT_REPAIR_FRAMES  = 240;       // 4.0s (was 5.0s)
const HEAT_BROKEN_DMG     = 0.40; // never zero: a dead gun removes agency
// Pilot on ballistic only. Add categories here once the feel is right.
const HEAT_CATEGORIES = ["ballistic","lc_ballistic"];
const HEAT_REDLINE_BONUS = {
  ballistic:    { dmg: 1.25 },
  lc_ballistic: { dmg: 1.25 },
  laser:        { pen: 1 },
  distortion:   { disable: 1.5 },
  corrosion:    { dot: 1.4 },
  phase:        { rof: 1.2 },
  void:         { dmg: 1.15, heat: 1.15 },
};
function heatPerShot(wStats){
  if(!wStats || !wStats.fireInterval) return 0;
  return 100 / (HEAT_REDLINE_FRAMES / wStats.fireInterval);
}
function weaponUsesHeat(wStats){
  return !!(wStats && HEAT_CATEGORIES.includes(wStats.category));
}

// ARENA V2 §5 — active reload (ballistic only)
const RELOAD_GRACE_FRAMES   = 60;   // 1.0s to SEE the prompt before taps register
const RELOAD_BAR_FRAMES     = 110;  // slower sweep: 1.8s each way
const RELOAD_PERFECT_START  = 56;
const RELOAD_PERFECT_END    = 74;   // 18f window (was 8) - hittable on a bouncing bar
const RELOAD_GOOD_START     = 34;
const RELOAD_GOOD_END       = 92;
const RELOAD_FULL_FRAMES    = 330;  // 3 full bounces before it auto-completes
const RELOAD_GOOD_FRAMES    = 20;
const RELOAD_PERFECT_BUFF   = 1.20;
const RELOAD_BUFF_FRAMES    = 180;
function magSizeFor(wStats){
  if(!wStats || !wStats.fireInterval) return 0;
  return Math.max(2, Math.round(HEAT_REDLINE_FRAMES / wStats.fireInterval));
}

// ── Retribution: Vendetta rounds ──────────────────────────────
// "Born from one pilot's refusal to die." Its rounds hit harder the closer the
// pilot is to death - a double-edged identity to match Vengeance's lifesteal.
const VENDETTA_MAX_BONUS = 0.60;   // +60% at 0 hp
const VENDETTA_FLOOR     = 0.90;   // hp fraction where the bonus starts
// ── Dodge blink ───────────────────────────────────────────────
const DODGE_IFRAMES      = 60;     // 1.0s invulnerable after a successful dodge
const DODGE_BLINK_MIN    = 55;     // px
const DODGE_BLINK_MAX    = 95;
const DODGE_BLINK_TRIES  = 24;

// ============================================================
// ARENA V2 §7 — cards, conditions
// ============================================================
const CARD_START_WAVE   = 5;    // nothing before this: learn the ship first
const CARD_EVERY        = 3;    // standard card cadence
const CARD_SPECIAL_EVERY= 10;   // condition-gated card
const CARD_OPTIONS      = 3;    // +1 per Supply Dock level
const CARD_SKIP_BONUS   = 0.15; // "keep what I have" pays 15% extra credits
const WAVE_TRANSITION_FAST = 90;   // was 300 - five seconds of dead air

// Conditions alternate risk direction so no single strategy always wins.
const CARD_CONDITIONS = [
  { id:"fast",      label:"Clear the wave in under 25 seconds",        pool:"ship_light"  },
  { id:"reinforce", label:"Let reinforcements arrive, then clear them", pool:"ship_heavy" },
  { id:"flawless",  label:"Finish with no shield face at zero",         pool:"defense"    },
  { id:"affix",     label:"Destroy 3 affixed enemies",                  pool:"weapon"     },
  { id:"redline",   label:"End the wave at 70+ heat",                   pool:"mod"        },
  { id:"nocover",   label:"Take no damage while behind debris",         pool:"damage"     },
];

// Cards never grant flat stats: an option picked too rarely is not a card.
const CARD_POOLS = {
  ship_light: [
    { id:"ship_Falcon",    name:"Falcon",     desc:"Swap hull. Fastest turn, thinnest armour.", kind:"ship", value:"Falcon" },
    { id:"ship_Rouge",     name:"Rouge",      desc:"Swap hull. Balanced brawler.",              kind:"ship", value:"Rouge" },
    { id:"ship_Wasp",      name:"Wasp",       desc:"Swap hull. Evasive shield profile.",        kind:"ship", value:"Wasp" },
  ],
  ship_heavy: [
    { id:"ship_Bulwark",   name:"Bulwark",    desc:"Swap hull. Fortress shields, 10 PDC.",      kind:"ship", value:"Bulwark" },
    { id:"ship_Supernova", name:"Supernova",  desc:"Swap hull. Prow shields, heavy guns.",      kind:"ship", value:"Supernova" },
    { id:"ship_Nemesis",   name:"Nemesis",    desc:"Swap hull. Capital with wide gimbals.",     kind:"ship", value:"Nemesis" },
  ],
  weapon: [
    { id:"w_gatling",  name:"Ballistic Gatling", desc:"High RPM. Redlines fast, +25% at redline.", kind:"weapon", value:"ballistic_gatling" },
    { id:"w_railgun",  name:"Ballistic Railgun", desc:"Hitscan. Charge and release.",              kind:"weapon", value:"ballistic_railgun" },
    { id:"w_chain",    name:"Chain Arc",         desc:"Arcs between targets.",                     kind:"weapon", value:"chain_arc" },
    { id:"w_distort",  name:"Distortion",        desc:"Disables. Strips enemy affixes.",           kind:"weapon", value:"distortion" },
    { id:"w_void",     name:"Void Cannon",       desc:"Slow, enormous damage.",                    kind:"weapon", value:"void_cannon" },
  ],
  defense: [
    { id:"d_shield",  name:"Shield Recalibration", desc:"All shield faces refill and regen locks clear.", kind:"heal", value:"shields" },
    { id:"d_repair",  name:"Hull Repair",          desc:"Restore 40% hull.",                              kind:"heal", value:"hull" },
    { id:"d_coolant", name:"Coolant Flush",        desc:"Heat builds 30% slower for the rest of the run.",kind:"mod",  value:"coolant" },
  ],
  damage: [
    { id:"m_overcharge", name:"Overcharge",   desc:"Redline band starts at 55 instead of 70.",  kind:"mod", value:"redline_low" },
    { id:"m_ap",         name:"AP Rounds",    desc:"+1 penetration on every shot.",             kind:"mod", value:"pen" },
    { id:"m_extmag",     name:"Extended Mags",desc:"+50% magazine size.",                        kind:"mod", value:"mag" },
  ],
  mod: [
    { id:"m_pdc",     name:"PDC Uplink",   desc:"+2 point-defence mounts.",                   kind:"mod", value:"pdc" },
    { id:"m_salvage", name:"Salvage Rig",  desc:"Wrecks drop twice as often.",                kind:"mod", value:"salvage" },
    { id:"m_vamp",    name:"Siphon Rounds",desc:"2% lifesteal on hull damage.",               kind:"mod", value:"siphon" },
  ],
};
const CARD_STANDARD_POOLS = ["weapon","defense","damage","mod"];

// ============================================================
// ARENA V2 §8 — base. Information and options, never power.
// ============================================================
const BASE_BUILDINGS = {
  radar:   { name:"Radar Array",    max:3, cost:[15000,45000,120000],  desc:"Reveals the composition of upcoming waves." },
  comms:   { name:"Comms Relay",    max:3, cost:[20000,60000,150000],  desc:"Shows affixes and their drops; adds a card reroll." },
  supply:  { name:"Supply Dock",    max:5, cost:[25000,60000,140000,300000,600000], desc:"+1 option on every card screen." },
  hangar:  { name:"Hangar",         max:4, cost:[30000,80000,180000,400000],        desc:"+1 starting loadout choice per run." },
  quarters:{ name:"Pilot Quarters", max:3, cost:[18000,50000,130000],  desc:"Allies revive faster and keep kill credit." },
};
const CARRYOVER_FRAC = 0.05;
const CARRYOVER_CAP  = 175000;   // ~half a Bulwark (350k) after a strong run
const CARRYOVER_MIN_WAVE = 5;

// ============================================================
// CHUNK 4 — Descent core
// ============================================================
const CARD_CAP            = 8;     // taking a 9th forces a discard
const CARD_RARITY_WEIGHTS = { common: 68, rare: 26, epic: 6 };
const CARD_RARITY_SCALE   = { common: 1.0, rare: 1.6, epic: 2.4 };
const CARD_PITY_LIMIT     = 4;     // 4 screens with no rare+ forces one
const WEAPON_INV_CAP      = 4;

// Wave perturbation: fixed WAVES kept their identity but were identical every
// run. Perturb count and swap a sibling so no two runs match.
const WAVE_COUNT_JITTER   = [-1, 2];
const WAVE_SUB_CHANCE     = 0.25;

// Infinite mode scales card power, never grants raw stats.
const INF_CARD_SCALE_PER_10 = 0.06;   // +6% card effect per 10 waves, capped
const INF_CARD_SCALE_CAP    = 2.2;

// ── Distortion meter ──────────────────────────────────────────
const DISTORT_MAX          = 100;
const DISTORT_DRAIN        = 12/60;   // per frame
const DISTORT_RESIST_FRAMES= 360;
const DISTORT_RESIST_MULT  = 0.40;
const DISTORT_CHARGE = { distortion: 6, distortion_pulse: 9, gravity_beam: 45 };
function distortStunFor(size){
  if(size >= 6) return 120;
  if(size >= 3) return 180;
  return 240;
}

// ── Archetypes ────────────────────────────────────────────────
const ARCHETYPES = {
  redline:    { name:"Redline",    color:"#ffaa22", desc:"Live in the heat band" },
  aspect:     { name:"Aspect",     color:"#3399ff", desc:"The right face eats the hit" },
  wolfpack:   { name:"Wolfpack",   color:"#44ffcc", desc:"You are a flagship" },
  salvage:    { name:"Salvage",    color:"#aa8855", desc:"The battlefield is a weapon" },
  disruption: { name:"Disruption", color:"#cc88ff", desc:"Turn their strength into loot" },
  vendetta:   { name:"Vendetta",   color:"#ff4455", desc:"Power bought with hull" },
};

// Every card must be worth taking with an EMPTY build.
// kind: mod | weapon | ship | heal    role: enabler | payoff | standalone
const CARD_LIBRARY = [
  // ── REDLINE ──
  { id:"r_lance",   arch:"redline", role:"enabler",    rarity:"common", name:"Thermal Lance",    desc:"+15% damage always. Heat builds 40% faster.",              mod:"thermal_lance" },
  { id:"r_vent",    arch:"redline", role:"enabler",    rarity:"common", name:"Vent Bypass",      desc:"Heat never falls below 50. Reach the band sooner.",        mod:"vent_bypass" },
  { id:"r_bore",    arch:"redline", role:"standalone", rarity:"common", name:"Ceramic Bore",     desc:"+1 penetration. +2 more while at redline.",                mod:"ceramic_bore" },
  { id:"r_runaway", arch:"redline", role:"payoff",     rarity:"rare",   name:"Runaway Reaction", desc:"At redline, every 5th shot fires twice.",                  mod:"runaway" },
  { id:"r_melt",    arch:"redline", role:"payoff",     rarity:"rare",   name:"Meltdown Core",    desc:"Overheating detonates for 300 in 140px instead of locking out.", mod:"meltdown" },
  { id:"r_coolant", arch:"redline", role:"standalone", rarity:"common", name:"Coolant Flush",    desc:"Heat decays twice as fast once you stop firing.",          mod:"coolant" },
  // ── ASPECT ──
  { id:"a_plate",   arch:"aspect", role:"enabler",    rarity:"common", name:"Prow Plating",      desc:"Front face +50% capacity, rear face -20%.",                mod:"prow_plating" },
  { id:"a_rotor",   arch:"aspect", role:"enabler",    rarity:"common", name:"Gyro Rotor",        desc:"+35% turn rate. Facing is a decision you can act on.",     mod:"gyro" },
  { id:"a_deflect", arch:"aspect", role:"payoff",     rarity:"rare",   name:"Deflection Field",  desc:"Hits on a face above 50% reflect 25% damage back.",        mod:"deflect" },
  { id:"a_cascade", arch:"aspect", role:"payoff",     rarity:"rare",   name:"Cascade Regen",     desc:"A full face feeds its neighbours at 30% rate.",            mod:"cascade" },
  { id:"a_hard",    arch:"aspect", role:"standalone", rarity:"common", name:"Hardened Arcs",     desc:"Face regen lock lasts 40 frames instead of 90.",           mod:"hardened" },
  // ── WOLFPACK ──
  { id:"w_wing",    arch:"wolfpack", role:"enabler",    rarity:"common", name:"Wing Commander",  desc:"+1 ally slot for the run.",                                mod:"wing" },
  { id:"w_drill",   arch:"wolfpack", role:"enabler",    rarity:"common", name:"Drilled Crews",   desc:"Allies fire 25% faster and hold formation tighter.",       mod:"drilled" },
  { id:"w_focus",   arch:"wolfpack", role:"payoff",     rarity:"rare",   name:"Focus Fire",      desc:"Your pinged target takes +12% per living ally.",           mod:"focusfire" },
  { id:"w_screen",  arch:"wolfpack", role:"payoff",     rarity:"rare",   name:"Screening Line",  desc:"Each living ally reduces damage to you by 6%, cap 30%.",   mod:"screen" },
  { id:"w_salv",    arch:"wolfpack", role:"standalone", rarity:"common", name:"Field Repairs",   desc:"Allies revive 50% faster between waves.",                   mod:"fieldrepair" },
  // ── SALVAGE ──
  { id:"s_break",   arch:"salvage", role:"enabler",    rarity:"common", name:"Breaker Charges",  desc:"Wrecks drop twice as often. Wreck HP -25%.",               mod:"breaker" },
  { id:"s_feed",   arch:"salvage", role:"payoff",     rarity:"common", name:"Scrap Feed",        desc:"Destroying a wreck restores 4% hull.",                      mod:"scrapfeed" },
  { id:"s_curtain", arch:"salvage", role:"payoff",     rarity:"rare",   name:"Iron Curtain",     desc:"Each wreck within 200px cuts incoming damage 15%, cap 45%.", mod:"ironcurtain" },
  { id:"s_sweep",   arch:"salvage", role:"standalone", rarity:"rare",   name:"Kinetic Sweep",    desc:"Shots passing over a wreck gain +30% damage.",              mod:"sweep" },
  { id:"s_dense",   arch:"salvage", role:"enabler",    rarity:"common", name:"Dense Debris",     desc:"Debris field cap raised by half.",                          mod:"dense" },
  // ── DISRUPTION ──
  { id:"d_amp",     arch:"disruption", role:"enabler",    rarity:"common", name:"Phase Amplifier", desc:"Distortion charge per hit +50%.",                        mod:"distamp" },
  { id:"d_thresh",  arch:"disruption", role:"enabler",    rarity:"common", name:"Low Threshold",   desc:"Enemies distort at 70 meter instead of 100.",             mod:"distthresh" },
  { id:"d_pry",     arch:"disruption", role:"payoff",     rarity:"rare",   name:"Pry Bar",        desc:"Distorted enemies take +25% more (stacks with the base 25%).", mod:"prybar" },
  { id:"d_chain",   arch:"disruption", role:"payoff",     rarity:"rare",   name:"Chain Suppression", desc:"Distorting an enemy adds 40 meter to others within 180px.", mod:"chainsupp" },
  { id:"d_strip",   arch:"disruption", role:"standalone", rarity:"common", name:"Affix Siphon",   desc:"Stripping an affix grants 250 credits and 2% hull.",       mod:"siphon" },
  // ── VENDETTA ──
  { id:"v_spite",   arch:"vendetta", role:"payoff",     rarity:"common", name:"Spite Rounds",    desc:"+1% damage per 2% hull missing.",                          mod:"spite" },
  { id:"v_bleed",   arch:"vendetta", role:"enabler",    rarity:"common", name:"Open Coolant",    desc:"Lose 8% max hull. +25% fire rate for the run.",            mod:"opencoolant" },
  { id:"v_last",    arch:"vendetta", role:"payoff",     rarity:"rare",   name:"Last Breath",     desc:"Below 25% hull, gain 40% dodge.",                          mod:"lastbreath" },
  { id:"v_siphon",  arch:"vendetta", role:"standalone", rarity:"common", name:"Siphon Rounds",   desc:"2% lifesteal on hull damage.",                             mod:"vsiphon" },
  { id:"v_martyr",  arch:"vendetta", role:"payoff",     rarity:"rare",   name:"Martyr Protocol", desc:"Killing while below 40% hull restores 6% hull.",           mod:"martyr" },
];

// Fusions: locked until you hold a card from BOTH archetypes.
const CARD_FUSIONS = [
  { id:"f_critmass", name:"Critical Mass",  req:["redline","aspect"],     desc:"Overheat detonation refills every shield face.",              mod:"critmass" },
  { id:"f_bonefield",name:"Bonefield",      req:["salvage","disruption"], desc:"Distorted enemies always leave a wreck on death.",            mod:"bonefield" },
  { id:"f_pyre",     name:"Funeral Pyre",   req:["redline","vendetta"],   desc:"Below 40% hull, heat decays 3x slower and redline damage doubles.", mod:"pyre" },
  { id:"f_picket",   name:"Picket Line",    req:["wolfpack","salvage"],   desc:"Allies take cover behind wrecks for 30% damage reduction.",   mod:"picket" },
  { id:"f_broadside",name:"Broadside",      req:["aspect","wolfpack"],    desc:"Allies mirror your facing and share your strongest face.",    mod:"broadside" },
  { id:"f_vulture",  name:"Vulture",        req:["vendetta","salvage"],   desc:"Wrecks heal three times as much below 50% hull.",             mod:"vulture" },
  { id:"f_static",   name:"Static Field",   req:["disruption","redline"], desc:"At redline, distortion charges everything within 160px.",     mod:"staticfield" },
];
const FUSION_OFFER_CHANCE = 0.15;
