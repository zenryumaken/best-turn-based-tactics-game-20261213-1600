// Battle rules (no DOM): initiative turns, movement, attacks, abilities,
// spreading fire, the storm meter and the RAIN BREAK. Deterministic: all
// chance rolls come from the seeded rng handed in at creation.
import { CREW, WRAITHS, MAPS, GRID_W, GRID_H } from './config.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;

export function createBattle(mapIndex, roster, rng, stormRate = 1) {
  const map = MAPS[mapIndex];
  const terrain = map.rows.map(r => r.split(''));
  const units = [];
  roster.forEach((r, i) => {
    const base = CREW[i];
    units.push({ uid: 'c' + i, side: 'crew', kind: base.id, name: base.name, role: base.role,
      glyph: base.glyph, color: base.color, dark: base.dark, ability: base.ability,
      abilityText: base.abilityText, x: map.crew[i][0], y: map.crew[i][1],
      hp: Math.min(r.hp, r.maxHp), maxHp: r.maxHp, move: base.move + r.moveBonus,
      range: base.range + r.rangeBonus, atk: base.atk + r.atkBonus, spd: base.spd,
      level: r.level, xp: r.xp, acted: false, moved: false, stunned: false, cooldown: 0 });
  });
  map.foes.forEach(([kind, x, y], i) => {
    const b = WRAITHS[kind];
    units.push({ uid: 'e' + i, side: 'wraith', kind, name: b.name, role: 'Wraith',
      glyph: b.glyph, color: b.color, dark: '#4a0d00', ability: 'IGNITE', abilityText: 'Sets tiles ablaze',
      x, y, hp: b.hp, maxHp: b.hp, move: b.move, range: b.range, atk: b.atk, spd: b.spd,
      level: 1, xp: 0, acted: false, moved: false, stunned: false, cooldown: 0 });
  });
  const hall = findHall(terrain);
  return { mapIndex, map, terrain, units, rng, stormRate,
    fire: new Map(), ash: new Set(), round: 1, storm: 25, rainUsed: 0,
    hall: { ...hall, hp: map.hallHp, maxHp: map.hallHp },
    order: [], turnIdx: 0, phase: 'deploy', result: null, log: [], kills: 0, doused: 0 };
}
function findHall(terrain) {
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++)
    if (terrain[y][x] === 'H') return { x, y };
  return { x: 10, y: 4 };
}
export const alive = u => u.hp > 0;
export const crewAlive = b => b.units.filter(u => u.side === 'crew' && alive(u));
export const foesAlive = b => b.units.filter(u => u.side === 'wraith' && alive(u));
export const unitAt = (b, x, y) => b.units.find(u => alive(u) && u.x === x && u.y === y);
export const tileAt = (b, x, y) => inGrid(x, y) ? b.terrain[y][x] : 'R';
export const isBurning = (b, x, y) => b.fire.has(key(x, y));

function log(b, text, color = '#e8dcc8') { b.log.unshift({ text, color }); b.log = b.log.slice(0, 7); }

export function startRound(b) {
  b.order = b.units.filter(alive).slice()
    .sort((a, c) => c.spd - a.spd || (a.side === c.side ? a.uid.localeCompare(c.uid) : a.side === 'crew' ? -1 : 1))
    .map(u => u.uid);
  b.turnIdx = 0;
  for (const u of b.units) { u.acted = false; u.moved = false; if (u.cooldown > 0) u.cooldown--; }
  log(b, `— ROUND ${b.round}: wind blows, fire spreads ${'→'} —`, '#ffb347');
}
export function activeUnit(b) {
  while (b.turnIdx < b.order.length) {
    const u = b.units.find(v => v.uid === b.order[b.turnIdx]);
    if (u && alive(u) && !u.acted) return u;
    b.turnIdx++;
  }
  return null;
}
export function upcomingOrder(b, n = 9) {
  const out = [];
  for (let i = b.turnIdx; i < b.order.length && out.length < n; i++) {
    const u = b.units.find(v => v.uid === b.order[i]);
    if (u && alive(u)) out.push(u);
  }
  return out;
}

// BFS movement: forest costs 2, fire costs 2, rock/water/town/hall block.
export function moveRange(b, u) {
  const cost = new Map([[key(u.x, u.y), 0]]), prev = new Map(), q = [[u.x, u.y]];
  while (q.length) {
    const [x, y] = q.shift(), c = cost.get(key(x, y));
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inGrid(nx, ny)) continue;
      const t = tileAt(b, nx, ny);
      if (t === 'R' || t === 'W' || t === 'T' || t === 'H') continue;
      const occ = unitAt(b, nx, ny);
      if (occ && occ !== u) continue;
      const step = (t === 'F' ? 2 : 1) + (isBurning(b, nx, ny) ? 1 : 0);
      const nc = c + step;
      if (nc > u.move) continue;
      if (cost.has(key(nx, ny)) && cost.get(key(nx, ny)) <= nc) continue;
      cost.set(key(nx, ny), nc); prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]);
    }
  }
  cost.delete(key(u.x, u.y));
  return { tiles: cost, prev };
}
export function pathTo(range, x, y) {
  const path = []; let k = key(x, y);
  while (k && range.prev.has(k)) { const [px, py] = k.split(',').map(Number); path.unshift([px, py]); k = range.prev.get(k); }
  return path;
}
export function attackTargets(b, u) {
  return b.units.filter(v => alive(v) && v.side !== u.side && dist(u, v) <= u.range && dist(u, v) >= 1);
}
export function forecast(b, atk, def) {
  const cover = tileAt(b, def.x, def.y) === 'F';
  const hit = cover ? 65 : 90;
  const dmg = atk.atk + (tileAt(b, atk.x, atk.y) === 'F' && atk.side === 'crew' ? 0 : 0);
  const counter = atk.side === 'crew' && alive(def) && dist(atk, def) <= def.range ? Math.max(1, Math.floor(def.atk / 2)) : 0; // wraiths lash back; crew hold the line
  return { hit, dmg, cover, counter, kills: dmg >= def.hp };
}

export function ignite(b, x, y, why) {
  if (!inGrid(x, y) || isBurning(b, x, y)) return false;
  const t = tileAt(b, x, y);
  if (t === 'W' || t === 'R' || t === '=') return false;
  b.fire.set(key(x, y), 2);
  if (why) log(b, `🔥 ${why} catches fire!`, '#ff8c42');
  return true;
}
export function douse(b, x, y, byCrew = true) {
  if (!b.fire.delete(key(x, y))) return false;
  b.doused++;
  if (byCrew) b.storm = Math.min(100, b.storm + Math.round(9 * b.stormRate));
  return true;
}

function damage(b, u, amount, source) {
  u.hp -= amount;
  log(b, `${u.name} takes ${amount} (${source}) — ${Math.max(0, u.hp)}/${u.maxHp} HP`, u.side === 'crew' ? '#ff9d9d' : '#ffd23f');
  if (u.hp <= 0) {
    log(b, u.side === 'crew' ? `☠ ${u.name} is DOWN — carried from the line!` : `✦ ${u.name} bursts into sparks!`,
      u.side === 'crew' ? '#ff5252' : '#7ee787');
    if (u.side === 'wraith') { b.kills++; b.storm = Math.min(100, b.storm + Math.round(12 * b.stormRate)); }
  }
  checkEnd(b);
}
export function checkEnd(b) {
  if (b.result) return b.result;
  if (foesAlive(b).length === 0) { b.result = 'win'; log(b, '★ ALL WRAITHS DOWN — the firebreak holds!', '#7ee787'); }
  else if (crewAlive(b).length === 0) { b.result = 'lose'; log(b, '☠ The crew is down. The Vale burns.', '#ff5252'); }
  else if (b.hall.hp <= 0) { b.result = 'lose'; log(b, '☠ The town hall has burned to the ground.', '#ff5252'); }
  return b.result;
}

export function doMove(b, u, x, y) {
  u.x = x; u.y = y; u.moved = true;
  if (u.side === 'wraith' && tileAt(b, x, y) === 'F') ignite(b, x, y, 'The pines');
  if (isBurning(b, x, y)) damage(b, u, 3, 'standing in fire');
}
export function doAttack(b, u, target) {
  const f = forecast(b, u, target);
  u.acted = true;
  if (u.kind === 'jun') douse(b, target.x, target.y); // hose water first
  if (b.rng.chance(f.hit / 100)) {
    log(b, `${u.name} hits ${target.name} for ${f.dmg}!`, '#fff');
    damage(b, target, f.dmg, u.name);
    if (u.side === 'wraith') ignite(b, target.x, target.y, 'The ground');
    if (alive(target) && f.counter > 0 && alive(u)) damage(b, u, f.counter, target.name + ' counter');
    if (u.side === 'crew' && !alive(target)) gainXp(b, u, 2);
  } else {
    log(b, `${u.name} MISSES ${target.name} (${f.hit}%${f.cover ? ', forest cover' : ''})`, '#aaa');
    if (u.side === 'wraith') ignite(b, target.x, target.y, 'The ground');
  }
  checkEnd(b);
}
function gainXp(b, u, n) {
  u.xp += n;
  if (u.xp >= 4) { u.xp -= 4; u.level++; u.maxHp += 3; u.hp += 3; u.atk += 1;
    log(b, `⬆ ${u.name} reaches LEVEL ${u.level}! +3 HP, +1 ATK`, '#ffd23f'); }
}

// Abilities. target = {x,y} or unit. Returns true if it fired.
export function doAbility(b, u, tx, ty) {
  if (u.cooldown > 0) return false;
  if (u.kind === 'mara') { // RALLY
    let healed = 0;
    for (const c of crewAlive(b)) if (dist(u, c) <= 2 && c.hp < c.maxHp) { c.hp = Math.min(c.maxHp, c.hp + 5); healed++; }
    log(b, `★ MARA RALLIES — crew healed +5 (${healed} helped)`, '#ffd23f');
  } else if (u.kind === 'jun') { // DELUGE 3x3
    let n = 0;
    for (let y = ty - 1; y <= ty + 1; y++) for (let x = tx - 1; x <= tx + 1; x++) if (douse(b, x, y)) n++;
    for (const v of foesAlive(b)) if (Math.abs(v.x - tx) <= 1 && Math.abs(v.y - ty) <= 1) damage(b, v, 4, 'DELUGE');
    log(b, `≈ JUN'S DELUGE douses ${n} fire${n === 1 ? '' : 's'}!`, '#35c4ff');
  } else if (u.kind === 'petra') { // FIREBREAK
    if (tileAt(b, tx, ty) !== 'F' || dist(u, { x: tx, y: ty }) > 1) return false;
    b.terrain[ty][tx] = '.'; douse(b, tx, ty);
    b.storm = Math.min(100, b.storm + Math.round(6 * b.stormRate));
    log(b, '✚ PETRA cuts a FIREBREAK — fire cannot cross here', '#7ee787');
  } else if (u.kind === 'ilya') { // FLARE
    const v = unitAt(b, tx, ty);
    if (!v || v.side !== 'wraith' || dist(u, v) > 3) return false;
    v.stunned = true; damage(b, v, 2, 'FLARE');
    log(b, `✦ ILYA's FLARE stuns ${v.name} — it skips its turn!`, '#ff9de2');
  } else return false;
  u.acted = true; u.cooldown = 3;
  gainXp(b, u, 1);
  checkEnd(b);
  return true;
}

// THE signature moment: at a full storm meter the crew calls the rain.
export function rainBreak(b) {
  if (b.storm < 100 || b.result) return false;
  const fires = b.fire.size;
  b.fire.clear(); b.doused += fires; b.storm = 0; b.rainUsed++;
  for (const c of crewAlive(b)) c.hp = Math.min(c.maxHp, c.hp + 3);
  for (const v of foesAlive(b)) damage(b, v, 2, 'RAIN BREAK');
  log(b, `🌧 RAIN BREAK! ${fires} fires drowned, crew +3 HP, wraiths scalded!`, '#35c4ff');
  checkEnd(b);
  return true;
}

// Enemy intent, telegraphed before it acts: who it will hunt and for how much.
export function intentFor(b, foe) {
  if (foe.stunned) return { text: 'STUNNED', target: null };
  const targets = crewAlive(b).slice().sort((a, c) => (a.hp - c.hp) || dist(foe, a) - dist(foe, c));
  const near = crewAlive(b).slice().sort((a, c) => dist(foe, a) - dist(foe, c))[0];
  const t = (near && dist(foe, near) <= foe.move + foe.range) ? targets[0] : near;
  if (!t) return { text: '→ HALL', target: null };
  return { text: `⚔ ${t.name} ${foe.atk}`, target: t };
}

// One wraith activation (AI): hunt the weakest reachable crew, else advance
// on the nearest crew / the hall, igniting forest as it goes.
export function wraithTurn(b, u) {
  if (u.stunned) { u.stunned = false; u.acted = true; log(b, `${u.name} is stunned and loses its turn`, '#ff9de2'); return 'stunned'; }
  if (isBurning(b, u.x, u.y)) { /* wraiths love fire: no damage */ }
  const reach = moveRange(b, u);
  const spots = [[u.x, u.y], ...[...reach.tiles.keys()].map(k => k.split(',').map(Number))];
  let best = null;
  for (const [x, y] of spots) {
    for (const c of crewAlive(b)) {
      const d = Math.abs(x - c.x) + Math.abs(y - c.y);
      if (d >= 1 && d <= u.range) {
        const score = (c.hp <= u.atk ? 1000 : 0) - c.hp * 4 - (reach.tiles.get(key(x, y)) || 0);
        if (!best || score > best.score) best = { x, y, target: c, score };
      }
    }
  }
  if (best) {
    if (best.x !== u.x || best.y !== u.y) doMove(b, u, best.x, best.y);
    if (alive(u) && alive(best.target)) doAttack(b, u, best.target);
    u.acted = true; return 'attack';
  }
  // No attack reachable: advance toward nearest crew (or hall), prefer forest.
  const goal = crewAlive(b).slice().sort((a, c) => dist(u, a) - dist(u, c))[0] || b.hall;
  let dest = [u.x, u.y], bestScore = Infinity;
  for (const [x, y] of spots) {
    const d = Math.abs(x - goal.x) + Math.abs(y - goal.y);
    const score = d * 10 - (tileAt(b, x, y) === 'F' ? 3 : 0) + (reach.tiles.get(key(x, y)) || 0);
    if (score < bestScore) { bestScore = score; dest = [x, y]; }
  }
  if (dest[0] !== u.x || dest[1] !== u.y) doMove(b, u, dest[0], dest[1]);
  if (u.kind === 'crown') { // boss ignites a cross around itself
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) ignite(b, u.x + dx, u.y + dy, 'The Crown’s fire');
    log(b, '♛ The CROWN WRAITH sets the ground ablaze!', '#b517ff');
  }
  u.acted = true;
  return 'move';
}

// Round end: fire spreads downwind, burns out to ash, hurts hall/town.
export function endRound(b) {
  const [wx, wy] = b.map.wind;
  const spreading = [...b.fire.entries()];
  for (const [k, life] of spreading) {
    const [x, y] = k.split(',').map(Number);
    const t = tileAt(b, x, y);
    if (t === 'H' || t === 'T') { b.hall.hp -= (t === 'H' ? 4 : 2); log(b, `🔥 Fire eats the ${t === 'H' ? 'TOWN HALL' : 'town'}! Hall ${Math.max(0, b.hall.hp)}/${b.hall.maxHp}`, '#ff5252'); }
    ignite(b, x + wx, y + wy, null);
    if (b.rng.chance(0.2)) ignite(b, x + wy, y + wx, null);
    if (life <= 1) { b.fire.delete(k); if (t === 'F') { b.terrain[y][x] = '.'; b.ash.add(k); } }
    else b.fire.set(k, life - 1);
  }
  for (const c of crewAlive(b)) if (isBurning(b, c.x, c.y)) damage(b, c, 3, 'wildfire');
  b.round++;
  checkEnd(b);
  if (!b.result) startRound(b);
}
export function finishActivation(b, u) {
  u.acted = true;
  if (checkEnd(b)) return;
  if (!activeUnit(b)) endRound(b);
}
