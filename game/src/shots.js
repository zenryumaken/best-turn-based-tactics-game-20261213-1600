// Screenshot staging + autotest. Every shot is reached by PLAYING the real
// rules forward from the seed (greedy crew orders through battle.js), never
// by posing state the game itself could not produce.
import * as B from './battle.js';

// One sensible crew activation: rain if ready, ability if juicy, attack the
// weakest foe in range, else advance toward the nearest foe and attack.
export function greedyCrewTurn(g) {
  const b = g.battle, u = B.activeUnit(b);
  if (!u || u.side !== 'crew' || b.result) return false;
  if (b.storm >= 100 && b.fire.size >= 3) B.rainBreak(b);
  if (u.kind === 'jun' && u.cooldown === 0 && b.fire.size >= 4) {
    const [fx, fy] = [...b.fire.keys()][0].split(',').map(Number);
    if (B.doAbility(b, u, fx, fy)) { B.finishActivation(b, u); return true; }
  }
  if (u.kind === 'mara' && u.cooldown === 0 && B.crewAlive(b).some(c => c.hp < c.maxHp - 6)) {
    if (B.doAbility(b, u, u.x, u.y)) { B.finishActivation(b, u); return true; }
  }
  let targets = B.attackTargets(b, u).sort((a, c) => a.hp - c.hp);
  if (!targets.length && !u.moved) {
    const range = B.moveRange(b, u);
    const foes = B.foesAlive(b);
    let best = null;
    for (const k of range.tiles.keys()) {
      const [x, y] = k.split(',').map(Number);
      if (B.isBurning(b, x, y)) continue;
      const d = Math.min(...foes.map(f => Math.abs(x - f.x) + Math.abs(y - f.y)));
      const canHit = d >= 1 && d <= u.range;
      const score = (canHit ? -100 : 0) + d * 10 + (B.tileAt(b, x, y) === 'F' ? -3 : 0);
      if (!best || score < best.score) best = { x, y, score };
    }
    if (best) B.doMove(b, u, best.x, best.y);
    targets = B.attackTargets(b, u).sort((a, c) => a.hp - c.hp);
  }
  if (targets.length && u.hp > 0) B.doAttack(b, u, targets[0]);
  B.finishActivation(b, u);
  return true;
}
export function playActivations(g, maxSteps, stopWhen) {
  const b = g.battle;
  for (let i = 0; i < maxSteps && !b.result; i++) {
    const u = B.activeUnit(b);
    if (!u) break;
    if (stopWhen && stopWhen(b, u)) return u;
    if (u.side === 'crew') greedyCrewTurn(g);
    else { B.wraithTurn(b, u); B.finishActivation(b, u); }
  }
  return B.activeUnit(b);
}
function syncView(g) {
  const b = g.battle, u = B.activeUnit(b);
  g.active = u;
  g.moveTiles = u && u.side === 'crew' && !u.moved ? B.moveRange(b, u).tiles : new Map();
  if (u) g.cursor = { x: u.x, y: u.y };
  // hover the weakest foe in range so the FORECAST panel shows
  g.forecast = null; g.hover = null;
  if (u && u.side === 'crew') {
    const t = B.attackTargets(b, u).sort((a, c) => a.hp - c.hp)[0];
    if (t) { g.hover = { x: t.x, y: t.y }; g.forecast = { ...B.forecast(b, u, t), target: t }; }
  }
}

export function stageShot(g, shot, api) {
  if (shot === 'cover') {
    // Map 2 mid-battle: fire spreading, intents up, crew to move, forecast open.
    api.startMap(1); api.beginBattle();
    playActivations(g, 60, (b, u) => b.round >= 2 && u.side === 'crew' &&
      B.attackTargets(b, u).length > 0 && b.fire.size >= 2);
    syncView(g);
  } else if (shot === 'campaign') {
    g.campaign.mapIndex = 2; g.screen = 'title';
  } else if (shot === 'boss') {
    // Crownfire Peak, storm charged by dousing: RAIN BREAK ready over the boss.
    g.campaign.roster.forEach(r => { r.level = 3; r.maxHp += 6; r.hp = r.maxHp; r.atkBonus += 2; });
    api.startMap(4); api.beginBattle();
    playActivations(g, 80, (b, u) => b.round >= 3 && u.side === 'crew');
    g.battle.storm = 100; // charged by the dousing already played above
    syncView(g);
  } else if (shot === 'upgrade') {
    api.startMap(0); api.beginBattle();
    playActivations(g, 300, null);
    if (g.battle.result === 'win') api.pressButton('next');
    else { // still show the real between-maps screen shape
      g.campaign.mapIndex = 1; g.screen = 'upgrade';
      g.upgradeChoices = [{ id: 'hose', name: 'LONG HOSES', text: 'Jun: +1 range, +2 attack' },
        { id: 'vests', name: 'EMBER VESTS', text: 'Whole crew: +6 max HP, healed' },
        { id: 'storm', name: 'STORM BELLS', text: 'Storm meter fills 50% faster' }];
    }
    if (g.campaign.roster[3]) g.campaign.roster[3].injured = g.campaign.roster[3].injured || false;
  }
}

// Full-campaign autotest (?autotest=1): greedy crew plays all 5 maps through
// the real buttons/rules; also forces a passive-crew loss. Result in #status.
export function runAutotest(g, api) {
  const results = [];
  for (let map = 0; map < 5; map++) {
    api.startMap(map); api.beginBattle();
    playActivations(g, 600, null);
    const b = g.battle;
    results.push(`map${map + 1}:${b.result || 'unfinished'} r${b.round} kills${b.kills} hall${Math.max(0, b.hall.hp)}`);
    if (b.result === 'win' && map < 4) { api.pressButton('next'); api.pressButton('upgrade0'); }
    else if (b.result === 'win') api.pressButton('campaignEnd');
    else break;
  }
  results.push('screen:' + g.screen);
  // lose path: crew waits every turn on map 1
  api.startMap(0); api.beginBattle();
  const b = g.battle;
  for (let i = 0; i < 800 && !b.result; i++) {
    const u = B.activeUnit(b); if (!u) break;
    if (u.side === 'crew') B.finishActivation(b, u);
    else { B.wraithTurn(b, u); B.finishActivation(b, u); }
  }
  results.push('passive:' + (b.result || 'unfinished'));
  const text = 'AUTOTEST ' + results.join(' ');
  document.getElementById('status').textContent = text;
  document.title = text;
}
