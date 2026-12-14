// ASHWATCH bootstrap: campaign state, screens, input (mouse + keyboard),
// enemy-turn sequencing, and the ?shot= / ?autotest= staging hooks.
// Rules live in battle.js; drawing lives in render.js.
import { CREW, MAPS, UPGRADES, GRID_W, GRID_H, TILE, BOARD_X, BOARD_Y } from './config.js';
import { makeRng } from './random.js';
import * as B from './battle.js';
import { drawBattle, drawTitle, drawUpgrade, drawCampaignEnd, buttons } from './render.js';
import { sfx, unlockAudio } from './audio.js';
import { stageShot, runAutotest } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

export const g = {
  screen: 'title', battle: null, active: null, mode: 'move', hover: null,
  cursor: { x: 0, y: 4 }, moveTiles: new Map(), forecast: null, frame: 0,
  crewBase: CREW, upgradeChoices: [], instant: false, enemyTimer: null,
  campaign: freshCampaign(),
};
function freshCampaign() {
  return { mapIndex: 0, stormRate: 1, totalKills: 0, totalDoused: 0, totalRain: 0,
    roster: CREW.map(c => ({ hp: c.hp, maxHp: c.hp, level: 1, xp: 0,
      moveBonus: 0, rangeBonus: 0, atkBonus: 0, injured: false })) };
}

export function startMap(index) {
  g.campaign.mapIndex = index;
  const rng = makeRng(seed * 1000 + index * 77 + 13);
  g.battle = B.createBattle(index, g.campaign.roster, rng, g.campaign.stormRate);
  g.screen = 'battle'; g.mode = 'move'; g.forecast = null;
  refreshActive();
}
export function beginBattle() {
  const b = g.battle;
  if (b.phase !== 'deploy') return;
  b.phase = 'battle';
  // opening fires: wraiths have already torched the pines near them
  for (const v of B.foesAlive(b)) B.ignite(b, v.x - 1, v.y, null);
  B.startRound(b);
  refreshActive();
  maybeEnemyTurn();
}
function refreshActive() {
  const b = g.battle;
  g.active = b && b.phase === 'battle' ? B.activeUnit(b) : null;
  g.moveTiles = g.active && g.active.side === 'crew' && !g.active.moved
    ? B.moveRange(b, g.active).tiles : new Map();
  if (g.active) g.cursor = { x: g.active.x, y: g.active.y };
  updateForecast();
  document.getElementById('status').textContent = b
    ? `${b.map.name} round ${b.round}` + (g.active ? `, ${g.active.name} to act` : '') : '';
}
function updateForecast() {
  g.forecast = null;
  const b = g.battle, u = g.active;
  if (!b || !u || u.side !== 'crew' || !g.hover) return;
  const v = B.unitAt(b, g.hover.x, g.hover.y);
  if (v && v.side === 'wraith' && B.dist(u, v) <= u.range && B.dist(u, v) >= 1)
    g.forecast = { ...B.forecast(b, u, v), target: v };
}
function afterAction() {
  const b = g.battle;
  if (b.result) { b.result === 'win' ? sfx.win() : sfx.lose(); refreshActive(); return; }
  refreshActive();
  maybeEnemyTurn();
}
function maybeEnemyTurn() {
  const b = g.battle;
  if (!b || b.result || b.phase !== 'battle') return;
  const u = B.activeUnit(b);
  if (u && u.side === 'wraith') {
    if (g.instant) { stepEnemy(); return; }
    clearTimeout(g.enemyTimer);
    g.enemyTimer = setTimeout(stepEnemy, 700);
  }
}
function stepEnemy() {
  const b = g.battle, u = B.activeUnit(b);
  if (!u || u.side !== 'wraith' || b.result) { refreshActive(); return; }
  B.wraithTurn(b, u);
  sfx.hit();
  B.finishActivation(b, u);
  afterAction();
}

// ---- player actions ----
export function clickTile(x, y) {
  const b = g.battle;
  if (!b || b.result) return;
  if (b.phase === 'deploy') { // swap a crew member onto a clicked deploy tile
    const u = B.unitAt(b, x, y);
    if (u && u.side === 'crew') g.deployPick = u;
    else if (g.deployPick && x <= 2 && !B.unitAt(b, x, y) && !'RWT H'.includes(B.tileAt(b, x, y))) {
      g.deployPick.x = x; g.deployPick.y = y; g.deployPick = null; sfx.move();
    }
    return;
  }
  const u = g.active;
  if (!u || u.side !== 'crew') return;
  const target = B.unitAt(b, x, y);
  if (g.mode === 'ability') {
    if (B.doAbility(b, u, x, y)) { g.mode = 'move'; sfx.douse(); B.finishActivation(b, u); afterAction(); }
    else g.mode = 'move';
    return;
  }
  if (target && target.side === 'wraith' && B.dist(u, target) <= u.range && B.dist(u, target) >= 1) {
    B.doAttack(b, u, target); sfx.hit(); B.finishActivation(b, u); afterAction(); return;
  }
  if (!u.moved && g.moveTiles.has(B.key(x, y))) {
    B.doMove(b, u, x, y); sfx.move();
    if (b.result || u.hp <= 0) { B.finishActivation(b, u); afterAction(); return; }
    refreshActive(); return;
  }
  if (target && target.side === 'crew' && target !== u && !target.acted) {
    // inspect another crew member (their turn still comes in initiative order)
    g.hover = { x, y };
  }
}
export function pressButton(id) {
  const b = g.battle;
  sfx.click();
  if (id === 'start') startMap(g.campaign.mapIndex);
  else if (id === 'begin') beginBattle();
  else if (id === 'wait' && g.active) { B.finishActivation(b, g.active); afterAction(); }
  else if (id === 'ability' && g.active) {
    if (g.active.kind === 'mara') { if (B.doAbility(b, g.active, g.active.x, g.active.y)) { B.finishActivation(b, g.active); afterAction(); } }
    else g.mode = g.mode === 'ability' ? 'move' : 'ability';
  }
  else if (id === 'rain' && b && B.rainBreak(b)) { sfx.rain(); afterAction(); }
  else if (id === 'next') finishMapToUpgrade();
  else if (id === 'retry') { healForRetry(); startMap(b.mapIndex); }
  else if (id === 'campaignEnd') { bankTotals(); g.screen = 'end'; }
  else if (id === 'again') { g.campaign = freshCampaign(); g.screen = 'title'; }
  else if (id.startsWith('upgrade')) applyUpgrade(g.upgradeChoices[Number(id.slice(7))]);
}
function bankTotals() {
  const b = g.battle;
  g.campaign.totalKills += b.kills; g.campaign.totalDoused += b.doused; g.campaign.totalRain += b.rainUsed;
}
function syncRosterFromBattle() {
  const b = g.battle;
  b.units.filter(u => u.side === 'crew').forEach((u, i) => {
    const r = g.campaign.roster[i];
    r.level = u.level; r.xp = u.xp; r.maxHp = u.maxHp;
    r.injured = u.hp <= 0;
    r.hp = u.hp <= 0 ? Math.ceil(u.maxHp / 2) : Math.min(u.maxHp, u.hp + 6); // rest heals
  });
}
function healForRetry() {
  g.campaign.roster.forEach((r, i) => { r.hp = r.maxHp; r.injured = false; });
}
function finishMapToUpgrade() {
  bankTotals(); syncRosterFromBattle();
  g.campaign.mapIndex = g.battle.mapIndex + 1;
  const rng = makeRng(seed * 31 + g.campaign.mapIndex * 101);
  const pool = UPGRADES.slice();
  g.upgradeChoices = [0, 1, 2].map(() => pool.splice(rng.int(pool.length), 1)[0]);
  g.screen = 'upgrade';
}
function applyUpgrade(up) {
  const R = g.campaign.roster;
  if (up.id === 'hose') { R[1].rangeBonus++; R[1].atkBonus += 2; }
  else if (up.id === 'boots') R.forEach(r => r.moveBonus++);
  else if (up.id === 'vests') R.forEach(r => { r.maxHp += 6; r.hp = r.maxHp; });
  else if (up.id === 'axes') { R[0].atkBonus += 2; R[2].atkBonus += 2; }
  else if (up.id === 'storm') g.campaign.stormRate *= 1.5;
  else if (up.id === 'flare') { R[3].atkBonus += 2; R[3].rangeBonus++; }
  startMap(g.campaign.mapIndex);
}

// ---- input ----
function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * 1280 / r.width, y: (ev.clientY - r.top) * 720 / r.height };
}
canvas.addEventListener('mousemove', ev => {
  const p = toGame(ev);
  const tx = Math.floor((p.x - BOARD_X) / TILE), ty = Math.floor((p.y - BOARD_Y) / TILE);
  g.hover = tx >= 0 && ty >= 0 && tx < GRID_W && ty < GRID_H ? { x: tx, y: ty } : null;
  updateForecast();
});
canvas.addEventListener('click', ev => { unlockAudio();
  const p = toGame(ev);
  const btn = buttons.find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (btn) { pressButton(btn.id); return; }
  const tx = Math.floor((p.x - BOARD_X) / TILE), ty = Math.floor((p.y - BOARD_Y) / TILE);
  if (g.screen === 'battle' && tx >= 0 && ty >= 0 && tx < GRID_W && ty < GRID_H) clickTile(tx, ty);
});
window.addEventListener('keydown', ev => { unlockAudio();
  const k = ev.key.toLowerCase();
  if (g.screen === 'title' && (k === 'enter' || k === ' ')) { pressButton('start'); return; }
  if (g.screen === 'upgrade' && ['1', '2', '3'].includes(k)) { pressButton('upgrade' + (Number(k) - 1)); return; }
  if (g.screen !== 'battle') return;
  const b = g.battle;
  if (b.phase === 'deploy' && k === 'enter') { beginBattle(); return; }
  if (b.result && k === 'enter') { pressButton(b.result === 'win' ? (b.mapIndex < MAPS.length - 1 ? 'next' : 'campaignEnd') : 'retry'); return; }
  if (k === 'w' || k === 'arrowup') g.cursor.y = Math.max(0, g.cursor.y - 1);
  else if (k === 's' || k === 'arrowdown') g.cursor.y = Math.min(GRID_H - 1, g.cursor.y + 1);
  else if (k === 'a' || k === 'arrowleft') g.cursor.x = Math.max(0, g.cursor.x - 1);
  else if (k === 'd' || k === 'arrowright') g.cursor.x = Math.min(GRID_W - 1, g.cursor.x + 1);
  else if (k === 'enter') { g.hover = { ...g.cursor }; clickTile(g.cursor.x, g.cursor.y); }
  else if (k === ' ') { ev.preventDefault(); pressButton('wait'); }
  else if (k === 'q') pressButton('ability');
  else if (k === 'r') pressButton('rain');
  else if (k === 'escape') g.mode = 'move';
  g.hover = { ...g.cursor }; updateForecast();
});

// ---- frame loop (fire flicker only; rules never read the clock) ----
function frame() {
  g.frame++;
  if (g.screen === 'title') drawTitle(ctx, g);
  else if (g.screen === 'battle') drawBattle(ctx, g);
  else if (g.screen === 'upgrade') drawUpgrade(ctx, g);
  else drawCampaignEnd(ctx, g);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) { g.instant = true; stageShot(g, shot, { startMap, beginBattle, clickTile, pressButton }); }
if (params.get('autotest')) { g.instant = true; runAutotest(g, { startMap, beginBattle, clickTile, pressButton }); }
window.__ashwatch = g;
frame();
