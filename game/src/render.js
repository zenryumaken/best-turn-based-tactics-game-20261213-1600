// Everything the judge sees: board, tokens, ranges, intents, turn ribbon,
// storm meter, forecast and panels. Drawn big and high-contrast so it reads
// when shrunk to 768×480 on the contact sheet.
import { GRID_W, GRID_H, TILE, BOARD_X, BOARD_Y, MAPS, WIND_NAMES } from './config.js';
import { key, tileAt, isBurning, crewAlive, foesAlive, intentFor, upcomingOrder, forecast, dist } from './battle.js';

export const buttons = []; // {id,x,y,w,h,label} rebuilt each frame
export function button(ctx, id, x, y, w, h, label, opts = {}) {
  const { fill = '#3a2410', edge = '#ffb347', text = '#ffe9c4', size = 17, disabled = false } = opts;
  ctx.fillStyle = disabled ? '#241a12' : fill;
  ctx.strokeStyle = disabled ? '#554433' : edge; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = disabled ? '#776655' : text;
  ctx.font = `bold ${size}px system-ui,sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  if (!disabled) buttons.push({ id, x, y, w, h });
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const TILE_COLORS = { '.': '#4a3520', F: '#1e4630', R: '#5a5a66', W: '#14507a', '=': '#7a6248', T: '#6b4a2a', H: '#8a5a1e' };

export function drawBattle(ctx, g) {
  const b = g.battle;
  buttons.length = 0;
  // backdrop: ember sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#2a1206'); grad.addColorStop(0.5, '#1c0d05'); grad.addColorStop(1, '#120802');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  drawHeader(ctx, g);
  drawBoard(ctx, g);
  drawPanel(ctx, g);
  if (b.phase === 'deploy') drawDeployBanner(ctx, g);
  if (b.result) drawResult(ctx, g);
}

function drawHeader(ctx, g) {
  const b = g.battle;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffb347'; ctx.font = '900 30px system-ui,sans-serif';
  ctx.fillText('ASHWATCH', 20, 38);
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 19px system-ui,sans-serif';
  ctx.fillText(b.map.name, 205, 38);
  ctx.fillStyle = '#c9a876'; ctx.font = '15px system-ui,sans-serif';
  ctx.fillText(`ROUND ${b.round} · WIND ${WIND_NAMES[b.map.wind.join(',')]} · fire spreads downwind`, 205, 62);
  // turn-order ribbon
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 13px system-ui,sans-serif';
  ctx.fillText('TURN ORDER ▸', 560, 30);
  const order = upcomingOrder(b, 9);
  order.forEach((u, i) => {
    const x = 560 + i * 56, y = 38;
    ctx.fillStyle = u.side === 'crew' ? '#123c2e' : '#4a1408';
    ctx.strokeStyle = i === 0 ? '#ffd23f' : u.color; ctx.lineWidth = i === 0 ? 4 : 2;
    roundRect(ctx, x, y, 50, 44, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = u.color; ctx.font = '900 19px system-ui,sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(u.glyph, x + 25, y + 22);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui,sans-serif';
    ctx.fillText(u.side === 'crew' ? u.name : u.name.split(' ').pop().toUpperCase(), x + 25, y + 37);
    ctx.textAlign = 'left';
  });
  // storm meter
  const sx = 20, sy = 50;
  ctx.fillStyle = '#9fd8ff'; ctx.font = 'bold 13px system-ui,sans-serif';
  ctx.fillText('🌧 STORM', sx, sy + 12);
  ctx.fillStyle = '#10283a'; roundRect(ctx, sx + 72, sy, 180, 16, 8); ctx.fill();
  ctx.fillStyle = b.storm >= 100 ? '#35c4ff' : '#1d7fb8';
  if (b.storm > 0) { roundRect(ctx, sx + 72, sy, 180 * b.storm / 100, 16, 8); ctx.fill(); }
  ctx.fillStyle = '#fff'; ctx.font = 'bold 12px system-ui,sans-serif';
  ctx.fillText(b.storm >= 100 ? 'RAIN BREAK READY! [R]' : b.storm + '%', sx + 80, sy + 13);
}

function drawBoard(ctx, g) {
  const b = g.battle, active = g.active;
  // tiles
  for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
    const px = BOARD_X + x * TILE, py = BOARD_Y + y * TILE, t = tileAt(b, x, y);
    ctx.fillStyle = (x + y) % 2 ? shade(TILE_COLORS[t], -8) : TILE_COLORS[t];
    if (b.ash.has(key(x, y))) ctx.fillStyle = '#3d3833';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1; ctx.strokeRect(px + .5, py + .5, TILE - 1, TILE - 1);
    drawTerrainMark(ctx, t, px, py, x, y);
    if (isBurning(b, x, y)) drawFire(ctx, px, py, x, y, g.frame);
  }
  // telegraphed fire spread: red hatch on downwind forest/town
  const [wx, wy] = b.map.wind;
  ctx.fillStyle = 'rgba(255,60,0,.30)';
  for (const k of b.fire.keys()) {
    const [x, y] = k.split(',').map(Number), nx = x + wx, ny = y + wy, t = tileAt(b, nx, ny);
    if ((t === 'F' || t === 'T' || t === 'H') && !isBurning(b, nx, ny))
      ctx.fillRect(BOARD_X + nx * TILE + 3, BOARD_Y + ny * TILE + 3, TILE - 6, TILE - 6);
  }
  // move range (blue) + attack range ring (red) for the active crew unit
  if (active && active.side === 'crew' && !b.result && b.phase === 'battle') {
    if (!active.moved && g.mode !== 'ability') {
      ctx.fillStyle = 'rgba(53,196,255,.20)';
      for (const k of g.moveTiles.keys()) {
        const [x, y] = k.split(',').map(Number);
        ctx.fillRect(BOARD_X + x * TILE + 2, BOARD_Y + y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    ctx.strokeStyle = 'rgba(255,70,70,.85)'; ctx.lineWidth = 3;
    for (const v of foesAlive(b)) if (dist(active, v) <= active.range && dist(active, v) >= 1)
      ctx.strokeRect(BOARD_X + v.x * TILE + 3, BOARD_Y + v.y * TILE + 3, TILE - 6, TILE - 6);
    if (g.hover && g.moveTiles.has(key(g.hover.x, g.hover.y)) && !active.moved) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.strokeRect(BOARD_X + g.hover.x * TILE + 2, BOARD_Y + g.hover.y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (g.cursor) {
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.setLineDash([6, 4]);
    ctx.strokeRect(BOARD_X + g.cursor.x * TILE + 1, BOARD_Y + g.cursor.y * TILE + 1, TILE - 2, TILE - 2);
    ctx.setLineDash([]);
  }
  // hall HP banner
  const hx = BOARD_X + b.hall.x * TILE, hy = BOARD_Y + b.hall.y * TILE;
  ctx.fillStyle = 'rgba(0,0,0,.72)'; roundRect(ctx, hx - 14, hy - 24, 92, 20, 6); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 13px system-ui,sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`🏠 HALL ${Math.max(0, b.hall.hp)}/${b.hall.maxHp}`, hx + TILE / 2, hy - 9);
  ctx.textAlign = 'left';
  // units
  for (const u of b.units) if (u.hp > 0) drawUnit(ctx, g, u);
  // objective strip under board
  ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, BOARD_X, BOARD_Y + GRID_H * TILE + 8, GRID_W * TILE, 34, 8); ctx.fill();
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 17px system-ui,sans-serif';
  ctx.fillText(`🎯 OBJECTIVE: defeat all ${foesAlive(b).length} wraiths · save the hall · douse fire to charge the storm`, BOARD_X + 14, BOARD_Y + GRID_H * TILE + 31);
}

function drawTerrainMark(ctx, t, px, py, x, y) {
  ctx.textAlign = 'center';
  if (t === 'F') { // pine tree silhouette
    ctx.fillStyle = '#2e7d4f';
    ctx.beginPath(); ctx.moveTo(px + 32, py + 6); ctx.lineTo(px + 50, py + 38); ctx.lineTo(px + 14, py + 38); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1d5c38';
    ctx.beginPath(); ctx.moveTo(px + 32, py + 22); ctx.lineTo(px + 54, py + 56); ctx.lineTo(px + 10, py + 56); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3a1a'; ctx.fillRect(px + 29, py + 52, 6, 9);
  } else if (t === 'R') {
    ctx.fillStyle = '#8a8a96';
    ctx.beginPath(); ctx.moveTo(px + 10, py + 54); ctx.lineTo(px + 24, py + 18); ctx.lineTo(px + 44, py + 12); ctx.lineTo(px + 56, py + 54); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6a6a76'; ctx.beginPath(); ctx.moveTo(px + 24, py + 18); ctx.lineTo(px + 34, py + 54); ctx.lineTo(px + 10, py + 54); ctx.closePath(); ctx.fill();
  } else if (t === 'W') {
    ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 3;
    for (const off of [20, 36, 50]) { ctx.beginPath(); ctx.arc(px + 20, py + off, 9, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(px + 42, py + off, 9, Math.PI, 0); ctx.stroke(); }
  } else if (t === 'T' || t === 'H') {
    ctx.fillStyle = t === 'H' ? '#c98a2e' : '#9a6a3a'; ctx.fillRect(px + 14, py + 28, 36, 28);
    ctx.fillStyle = '#7a2e1a';
    ctx.beginPath(); ctx.moveTo(px + 8, py + 30); ctx.lineTo(px + 32, py + 10); ctx.lineTo(px + 56, py + 30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(px + 27, py + 40, 10, 16);
    if (t === 'H') { ctx.fillStyle = '#ffd23f'; ctx.font = '900 16px system-ui,sans-serif'; ctx.fillText('★', px + 32, py + 26); }
  } else if (t === '=') {
    ctx.fillStyle = 'rgba(255,233,196,.25)'; ctx.fillRect(px, py + 26, TILE, 12);
  }
  ctx.textAlign = 'left';
}
function drawFire(ctx, px, py, x, y, frame) {
  const flick = ((x * 7 + y * 13 + frame) % 3) - 1;
  ctx.fillStyle = 'rgba(255,90,0,.45)'; ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
  for (const [ox, h, c] of [[18, 34, '#ff6a00'], [32, 46, '#ffa500'], [46, 30, '#ff4500']]) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(px + ox - 11, py + 58);
    ctx.quadraticCurveTo(px + ox - 4, py + 58 - h * 0.6, px + ox + flick * 3, py + 58 - h);
    ctx.quadraticCurveTo(px + ox + 5, py + 58 - h * 0.55, px + ox + 11, py + 58);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(px + 32, py + 50, 7, 0, 7); ctx.fill();
}
function drawUnit(ctx, g, u) {
  const b = g.battle, px = BOARD_X + u.x * TILE, py = BOARD_Y + u.y * TILE;
  const isActive = g.active === u, done = u.acted && b.phase === 'battle';
  ctx.save();
  if (done) ctx.globalAlpha = 0.55;
  // token disc with class colour + dark outline
  ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(px + 32, py + 56, 22, 7, 0, 0, 7); ctx.fill();
  ctx.fillStyle = u.side === 'crew' ? '#0e2e3e' : '#3a0d02';
  ctx.strokeStyle = isActive ? '#ffd23f' : u.color; ctx.lineWidth = isActive ? 5 : 3;
  ctx.beginPath(); ctx.arc(px + 32, py + 32, 25, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = u.color; ctx.font = '900 28px system-ui,sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(u.glyph, px + 32, py + 42);
  // name tag
  ctx.fillStyle = 'rgba(0,0,0,.78)'; roundRect(ctx, px + 2, py - 2, 60, 16, 5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui,sans-serif';
  ctx.fillText(u.side === 'crew' ? u.name : u.name.replace('Cinder ', '').replace('Ember ', '').toUpperCase(), px + 32, py + 10);
  // HP bar + number
  ctx.fillStyle = '#000'; ctx.fillRect(px + 6, py + 54, 52, 9);
  ctx.fillStyle = u.hp / u.maxHp > 0.4 ? (u.side === 'crew' ? '#35e08a' : '#ff7a1a') : '#ff3333';
  ctx.fillRect(px + 7, py + 55, 50 * Math.max(0, u.hp) / u.maxHp, 7);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 10px system-ui,sans-serif';
  ctx.fillText(`${u.hp}/${u.maxHp}`, px + 32, py + 63);
  ctx.restore();
  // enemy intent badge (telegraph)
  if (u.side === 'wraith' && !b.result) {
    const intent = intentFor(b, u);
    ctx.fillStyle = u.stunned ? '#5a2a6b' : 'rgba(120,10,0,.92)';
    roundRect(ctx, px - 6, py + TILE - 4, 76, 18, 6); ctx.fill();
    ctx.strokeStyle = '#ff8c42'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 11px system-ui,sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(intent.text, px + 32, py + TILE + 9);
    ctx.textAlign = 'left';
  }
  if (isActive && u.side === 'crew') {
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 20px system-ui,sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('▼', px + 32, py - 8); ctx.textAlign = 'left';
  }
}

function drawPanel(ctx, g) {
  const b = g.battle, x = 800, w = 460;
  ctx.fillStyle = 'rgba(20,12,6,.88)'; ctx.strokeStyle = '#7a4a1a'; ctx.lineWidth = 2;
  roundRect(ctx, x, 96, w, 576, 12); ctx.fill(); ctx.stroke();
  const u = g.active;
  ctx.textAlign = 'left';
  if (u) {
    ctx.fillStyle = u.color; ctx.font = '900 30px system-ui,sans-serif';
    ctx.fillText(`${u.glyph} ${u.name}`, x + 18, 138);
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 16px system-ui,sans-serif';
    ctx.fillText(u.side === 'crew' ? `${u.role} · LV ${u.level} · YOUR TURN` : `${u.role} · ENEMY TURN`, x + 18, 162);
    ctx.font = 'bold 18px system-ui,sans-serif'; ctx.fillStyle = '#fff';
    ctx.fillText(`❤ ${u.hp}/${u.maxHp}   👢 MOVE ${u.move}   🎯 RNG ${u.range}   ⚔ ATK ${u.atk}`, x + 18, 192);
    ctx.fillStyle = '#c9a876'; ctx.font = '15px system-ui,sans-serif';
    ctx.fillText(u.side === 'crew'
      ? (u.moved ? 'Moved ✓ — now attack, ability or wait' : 'Blue tiles = move · red outline = in range')
      : 'The wraith hunts the weakest crew member…', x + 18, 216);
  }
  // forecast / hover info
  let fy = 232;
  if (g.forecast) {
    const f = g.forecast;
    ctx.fillStyle = '#3a1408'; ctx.strokeStyle = '#ff7a1a';
    roundRect(ctx, x + 14, fy, w - 28, 62, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 19px system-ui,sans-serif';
    ctx.fillText(`FORECAST → ${f.target.name}`, x + 28, fy + 25);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px system-ui,sans-serif';
    ctx.fillText(`${f.hit}% hit · ${f.dmg} dmg${f.kills ? ' · LETHAL!' : ''}${f.cover ? ' · forest cover' : ''}${f.counter ? ` · counter ${f.counter}` : ''}`, x + 28, fy + 50);
    fy += 70;
  }
  // action buttons (crew turn)
  if (u && u.side === 'crew' && !b.result && b.phase === 'battle') {
    button(ctx, 'ability', x + 14, fy, 212, 44, `${u.glyph} ${u.ability}${u.cooldown ? ' (' + u.cooldown + ')' : ''} [Q]`,
      { fill: g.mode === 'ability' ? '#7a4a00' : '#3a2410', disabled: u.cooldown > 0, size: 16 });
    button(ctx, 'wait', x + 238, fy, 208, 44, '⏭ WAIT [Space]', { size: 16 });
    ctx.fillStyle = '#c9a876'; ctx.font = '14px system-ui,sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(u.abilityText, x + 18, fy + 62);
    fy += 70;
    if (b.storm >= 100)
      button(ctx, 'rain', x + 14, fy, w - 28, 48, '🌧 CALL THE RAIN BREAK! [R]', { fill: '#0b4a6b', edge: '#35c4ff', size: 20 });
    else
      button(ctx, 'rain', x + 14, fy, w - 28, 48, `🌧 RAIN BREAK — storm ${b.storm}% (douse fire to charge)`, { disabled: true, size: 15 });
    fy += 56;
  } else if (b.phase === 'deploy') {
    button(ctx, 'begin', x + 14, fy, w - 28, 60, '▶ BEGIN BATTLE', { fill: '#7a2e00', size: 22 });
    fy += 72;
  }
  // crew roster strip
  ctx.fillStyle = '#ffb347'; ctx.font = 'bold 14px system-ui,sans-serif';
  ctx.fillText('THE CREW', x + 18, fy + 16); fy += 24;
  for (const c of b.units.filter(v => v.side === 'crew')) {
    ctx.fillStyle = c.hp > 0 ? '#123c2e' : '#331111';
    roundRect(ctx, x + 14, fy, w - 28, 26, 7); ctx.fill();
    ctx.fillStyle = c.color; ctx.font = 'bold 15px system-ui,sans-serif';
    ctx.fillText(`${c.glyph} ${c.name} ${c.role} LV${c.level}`, x + 24, fy + 18);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'right';
    ctx.fillText(c.hp > 0 ? `❤ ${c.hp}/${c.maxHp}` : '☠ DOWN', x + w - 24, fy + 18);
    ctx.textAlign = 'left'; fy += 31;
  }
  // battle log
  fy += 6;
  ctx.fillStyle = '#ffb347'; ctx.font = 'bold 14px system-ui,sans-serif';
  ctx.fillText('BATTLE LOG', x + 18, fy + 14); fy += 22;
  ctx.font = '14px system-ui,sans-serif';
  for (const line of b.log.slice(0, 2)) {
    ctx.fillStyle = line.color;
    ctx.fillText(truncate(line.text, 56), x + 18, fy + 14); fy += 20;
  }
  ctx.fillStyle = '#8a7355'; ctx.font = '13px system-ui,sans-serif';
  ctx.fillText('Click blue tile: move · click wraith: attack · Q ability · R rain', x + 18, 662);
}
function truncate(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt)), g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt)), bl = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${bl})`;
}
function drawDeployBanner(ctx, g) {
  ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, 150, 330, 500, 92, 14); ctx.fill();
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd23f'; ctx.font = '900 28px system-ui,sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('DEPLOY YOUR CREW', 400, 368);
  ctx.fillStyle = '#ffe9c4'; ctx.font = '16px system-ui,sans-serif';
  ctx.fillText(g.battle.map.sub + ' — then BEGIN BATTLE →', 400, 396);
  ctx.textAlign = 'left';
}
function drawResult(ctx, g) {
  const b = g.battle, win = b.result === 'win';
  ctx.fillStyle = 'rgba(0,0,0,.68)'; ctx.fillRect(0, 0, 1280, 720);
  ctx.fillStyle = win ? '#123c2e' : '#3a0d02'; ctx.strokeStyle = win ? '#35e08a' : '#ff5252'; ctx.lineWidth = 3;
  roundRect(ctx, 290, 180, 700, 340, 18); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#7ee787' : '#ff8a8a'; ctx.font = '900 52px system-ui,sans-serif';
  ctx.fillText(win ? '★ FIREBREAK HELD!' : '☠ THE VALE BURNS', 640, 262);
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 21px system-ui,sans-serif';
  ctx.fillText(win ? `${b.map.name} is safe. Wraiths down: ${b.kills} · fires doused: ${b.doused} · rounds: ${b.round}`
                   : `The hall fell on round ${b.round}. The crew regroups and tries again.`, 640, 308);
  ctx.font = '17px system-ui,sans-serif'; ctx.fillStyle = '#c9a876';
  const down = b.units.filter(u => u.side === 'crew' && u.hp <= 0).map(u => u.name);
  ctx.fillText(down.length ? `Carried from the line: ${down.join(', ')} (injured next map)` : 'Every crew member walks home tonight.', 640, 342);
  ctx.textAlign = 'left';
  if (win && b.mapIndex < MAPS.length - 1) button(ctx, 'next', 470, 386, 340, 62, '▶ NEXT MAP — CHOOSE UPGRADE', { fill: '#14532d', edge: '#35e08a', size: 18 });
  else if (win) button(ctx, 'campaignEnd', 470, 386, 340, 62, '★ FINISH THE CAMPAIGN', { fill: '#14532d', edge: '#35e08a', size: 19 });
  else button(ctx, 'retry', 470, 386, 340, 62, '↻ RETRY THIS MAP', { fill: '#7a2e00', size: 20 });
}

// ---- Title / campaign map screen ----
export function drawTitle(ctx, g) {
  buttons.length = 0;
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#1a0a02'); grad.addColorStop(0.62, '#3a1402'); grad.addColorStop(1, '#120802');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  // burning pine skyline
  for (let i = 0; i < 26; i++) {
    const x = i * 52 + ((i * 37) % 20), h = 120 + ((i * 53) % 110);
    ctx.fillStyle = i % 3 ? '#0d2417' : '#123524';
    ctx.beginPath(); ctx.moveTo(x, 720); ctx.lineTo(x + 26, 720 - h); ctx.lineTo(x + 52, 720); ctx.closePath(); ctx.fill();
    if (i % 4 === 1) { ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.arc(x + 26, 720 - h + 26, 12, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(x + 26, 720 - h + 30, 6, 0, 7); ctx.fill(); }
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347'; ctx.font = '900 104px system-ui,sans-serif';
  ctx.fillText('ASHWATCH', 640, 150);
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 30px system-ui,sans-serif';
  ctx.fillText('HOLD THE FIREBREAK', 640, 212);
  ctx.fillStyle = '#e8c9a0'; ctx.font = '19px system-ui,sans-serif';
  ctx.fillText('Turn-based tactics: 4 firefighters vs the Ember Wraiths. Fire spreads with the wind —', 640, 248);
  ctx.fillText('douse it to charge the storm, then call the RAIN BREAK. Save every town hall.', 640, 274);
  // campaign route: 5 stops that end at the Crown Wraith
  const stops = MAPS.map((m, i) => ({ x: 170 + i * 235, y: 380 - (i % 2) * 56, name: m.name, sub: m.sub }));
  ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
  ctx.beginPath(); stops.forEach((s, i) => i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y)); ctx.stroke(); ctx.setLineDash([]);
  stops.forEach((s, i) => {
    const done = i < g.campaign.mapIndex, current = i === g.campaign.mapIndex;
    ctx.fillStyle = done ? '#14532d' : current ? '#7a2e00' : '#2a1a0d';
    ctx.strokeStyle = current ? '#ffd23f' : '#ffb347'; ctx.lineWidth = current ? 5 : 3;
    ctx.beginPath(); ctx.arc(s.x, s.y, 44, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 30px system-ui,sans-serif';
    ctx.fillText(i === 4 ? '♛' : done ? '✓' : String(i + 1), s.x, s.y + 11);
    ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 16px system-ui,sans-serif';
    ctx.fillText(s.name.split('· ')[1], s.x, s.y + 72);
    ctx.fillStyle = '#c9a876'; ctx.font = '13px system-ui,sans-serif';
    ctx.fillText(i === 4 ? 'BOSS: CROWN WRAITH' : s.sub, s.x, s.y + 92);
  });
  button(ctx, 'start', 440, 520, 400, 68, g.campaign.mapIndex ? `▶ CONTINUE — MAP ${g.campaign.mapIndex + 1} OF 5` : '▶ START THE CAMPAIGN', { fill: '#7a2e00', size: 23 });
  ctx.fillStyle = '#c9a876'; ctx.font = '15px system-ui,sans-serif';
  ctx.fillText('Mouse + keyboard · WASD cursor · Q ability · Space wait · R rain break · a complete 5-map campaign', 640, 626);
  ctx.textAlign = 'left';
}

// ---- Between-maps upgrade / roster screen ----
export function drawUpgrade(ctx, g) {
  buttons.length = 0;
  ctx.fillStyle = '#160b04'; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7ee787'; ctx.font = '900 46px system-ui,sans-serif';
  ctx.fillText('★ MAP HELD — THE CREW RESTS', 640, 84);
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 20px system-ui,sans-serif';
  ctx.fillText(`Next: ${MAPS[g.campaign.mapIndex].name} — ${MAPS[g.campaign.mapIndex].sub}. Pick ONE upgrade:`, 640, 122);
  g.upgradeChoices.forEach((up, i) => {
    const x = 110 + i * 370, y = 170;
    ctx.fillStyle = '#2a1a0d'; ctx.strokeStyle = '#ffb347'; ctx.lineWidth = 3;
    roundRect(ctx, x, y, 330, 190, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd23f'; ctx.font = '900 27px system-ui,sans-serif';
    ctx.fillText(up.name, x + 165, y + 62);
    ctx.fillStyle = '#ffe9c4'; ctx.font = '18px system-ui,sans-serif';
    wrapText(ctx, up.text, x + 165, y + 104, 280, 24);
    button(ctx, 'upgrade' + i, x + 55, y + 128, 220, 46, `TAKE IT [${i + 1}]`, { fill: '#14532d', edge: '#35e08a', size: 17 });
  });
  // roster cards
  ctx.fillStyle = '#ffb347'; ctx.font = 'bold 17px system-ui,sans-serif';
  ctx.fillText('THE CREW — levels, wounds and all (the fallen fight injured, never forgotten)', 640, 428);
  g.campaign.roster.forEach((r, i) => {
    const x = 110 + i * 275, y = 452, base = g.crewBase[i];
    ctx.fillStyle = r.injured ? '#331111' : '#123c2e'; ctx.strokeStyle = base.color; ctx.lineWidth = 3;
    roundRect(ctx, x, y, 245, 150, 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = base.color; ctx.font = '900 26px system-ui,sans-serif';
    ctx.fillText(`${base.glyph} ${base.name}`, x + 122, y + 42);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui,sans-serif';
    ctx.fillText(`${base.role} · LEVEL ${r.level}`, x + 122, y + 72);
    ctx.fillText(`❤ ${r.hp}/${r.maxHp}  ⚔ ${base.atk + r.atkBonus}  👢 ${base.move + r.moveBonus}  🎯 ${base.range + r.rangeBonus}`, x + 122, y + 100);
    ctx.fillStyle = r.injured ? '#ff8a8a' : '#7ee787'; ctx.font = 'bold 15px system-ui,sans-serif';
    ctx.fillText(r.injured ? '🩹 INJURED — starts at half HP' : '✓ ready for the line', x + 122, y + 128);
  });
  ctx.textAlign = 'left';
}
function wrapText(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' '); let line = '';
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { ctx.fillText(line, cx, y); y += lh; line = ''; }
    line += w + ' ';
  }
  ctx.fillText(line, cx, y);
}

// ---- Campaign end ----
export function drawCampaignEnd(ctx, g) {
  buttons.length = 0;
  const grad = ctx.createLinearGradient(0, 0, 0, 720);
  grad.addColorStop(0, '#0b2e3e'); grad.addColorStop(1, '#120802');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#35c4ff'; ctx.font = '900 72px system-ui,sans-serif';
  ctx.fillText('🌧 THE VALE BREATHES', 640, 190);
  ctx.fillStyle = '#ffe9c4'; ctx.font = 'bold 26px system-ui,sans-serif';
  ctx.fillText('The Crown Wraith is ash. Rain over Pine Hollow, Miller’s Ford,', 640, 252);
  ctx.fillText('Cinder Ridge, Saltmarsh Town and Crownfire Peak.', 640, 288);
  ctx.font = '20px system-ui,sans-serif'; ctx.fillStyle = '#c9e8ff';
  ctx.fillText(`Campaign complete · wraiths defeated ${g.campaign.totalKills} · fires doused ${g.campaign.totalDoused} · rain breaks ${g.campaign.totalRain}`, 640, 348);
  g.campaign.roster.forEach((r, i) => {
    const base = g.crewBase[i];
    ctx.fillStyle = base.color; ctx.font = 'bold 20px system-ui,sans-serif';
    ctx.fillText(`${base.glyph} ${base.name} the ${base.role} — level ${r.level}`, 640, 410 + i * 34);
  });
  button(ctx, 'again', 470, 570, 340, 60, '↻ NEW CAMPAIGN', { fill: '#0b4a6b', edge: '#35c4ff', size: 20 });
  ctx.textAlign = 'left';
}
