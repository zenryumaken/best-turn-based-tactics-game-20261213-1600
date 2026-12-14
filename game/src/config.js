// ASHWATCH data: the crew, the wraiths, and the five maps of the Ashen Vale.
// Terrain: . ash plain  F pine forest (cover, burns)  R rock (blocks)
//          W water (blocks, hose refills)  = road  T town house  H town hall
export const GRID_W = 12, GRID_H = 9, TILE = 64;
export const BOARD_X = 20, BOARD_Y = 96;

export const CREW = [
  { id: 'mara',  name: 'MARA',  role: 'Captain', hp: 28, move: 4, range: 1, atk: 9, spd: 7,
    ability: 'RALLY', abilityText: 'Heal crew around her +5', color: '#ffd23f', dark: '#8a5a00', glyph: '★' },
  { id: 'jun',   name: 'JUN',   role: 'Hose',    hp: 20, move: 4, range: 3, atk: 7, spd: 6,
    ability: 'DELUGE', abilityText: '3×3 water: douse + 4 dmg', color: '#35c4ff', dark: '#0b5d85', glyph: '≈' },
  { id: 'petra', name: 'PETRA', role: 'Sawyer',  hp: 26, move: 5, range: 1, atk: 10, spd: 5,
    ability: 'FIREBREAK', abilityText: 'Cut a forest tile clear', color: '#7ee787', dark: '#1d6b34', glyph: '✚' },
  { id: 'ilya',  name: 'ILYA',  role: 'Scout',   hp: 19, move: 6, range: 2, atk: 6, spd: 9,
    ability: 'FLARE', abilityText: 'Stun a wraith (skips turn)', color: '#ff9de2', dark: '#8a2a6b', glyph: '✦' },
];

export const WRAITHS = {
  imp:     { name: 'Ember Imp',    hp: 11, move: 5, range: 1, atk: 4, spd: 8, color: '#ff7a1a', glyph: '♨' },
  spitter: { name: 'Cinder Spitter', hp: 13, move: 4, range: 3, atk: 5, spd: 6, color: '#ff4d6d', glyph: '☄' },
  brute:   { name: 'Ash Brute',    hp: 26, move: 3, range: 1, atk: 8, spd: 3, color: '#c0392b', glyph: '♜' },
  crown:   { name: 'CROWN WRAITH', hp: 42, move: 4, range: 2, atk: 9, spd: 7, color: '#b517ff', glyph: '♛' },
};

// wind: direction fire spreads at round end (telegraphed with an arrow).
// foes: [kind, x, y]. crew starts on the left deploy tiles.
export const MAPS = [
  { name: '1 · PINE HOLLOW', sub: 'First smoke over the pines', wind: [1, 0], hallHp: 20,
    rows: [
      '..FF....FF..',
      '.FFFF..F..T.',
      '..FF..RR.F..',
      '....F....FF.',
      '.==..FF...H.',
      '....F....FF.',
      '..FF..WW.F..',
      '.FFFF....T..',
      '..FF....FF..'],
    crew: [[0,2],[0,4],[0,6],[1,4]],
    foes: [['imp',8,2],['imp',9,5],['spitter',10,3]] },
  { name: '2 · MILLER’S FORD', sub: 'Hold the river crossing', wind: [0, 1], hallHp: 24,
    rows: [
      '..FF.WW.FF..',
      '.F...WW..T..',
      '....FWW.FF..',
      '.FF..==..F..',
      '.....==..H..',
      '.FF..==..F..',
      '....FWW.FF..',
      '.F...WW..T..',
      '..FF.WW.FF..'],
    crew: [[0,2],[0,4],[0,6],[1,4]],
    foes: [['imp',8,1],['imp',8,7],['spitter',10,2],['brute',9,4]] },
  { name: '3 · CINDER RIDGE', sub: 'Rock, pine and a rising wind', wind: [1, 1], hallHp: 26,
    rows: [
      '.FF.RR..FF..',
      'FFFF.R.F..T.',
      '.FF..R..FF..',
      '..R.FFF...F.',
      '.==...FF.H..',
      '..R.FFF...F.',
      '.FF..R..FF..',
      'FFFF.R.F..T.',
      '.FF.RR..FF..'],
    crew: [[0,2],[0,4],[0,6],[1,4]],
    foes: [['imp',7,0],['imp',8,8],['spitter',10,1],['spitter',10,7],['brute',8,4]] },
  { name: '4 · SALTMARSH TOWN', sub: 'Every roof is tinder tonight', wind: [-1, 0], hallHp: 30,
    rows: [
      '.TT..FF..TT.',
      '.TT.F..F.TT.',
      '..F....F....',
      '.FF.WW.FF.T.',
      '....WW...H..',
      '.FF.WW.FF.T.',
      '..F....F....',
      '.TT.F..F.TT.',
      '.TT..FF..TT.'],
    crew: [[4,2],[4,4],[4,6],[5,4]],
    foes: [['imp',1,0],['imp',10,0],['imp',10,8],['spitter',0,4],['brute',9,4],['spitter',11,4]] },
  { name: '5 · CROWNFIRE PEAK', sub: 'The Crown Wraith ends the Vale — or you end it', wind: [1, 0], hallHp: 34,
    rows: [
      '..FF.RR.FF..',
      '.FFFF..F.T..',
      '.F..RR..FF..',
      '..FF....F...',
      '.==..FF..H..',
      '..FF....F...',
      '.F..RR..FF..',
      '.FFFF..F.T..',
      '..FF.RR.FF..'],
    crew: [[0,2],[0,4],[0,6],[1,4]],
    foes: [['imp',7,1],['imp',7,7],['spitter',10,2],['spitter',10,6],['brute',8,4],['crown',10,4]] },
];

export const UPGRADES = [
  { id: 'hose',  name: 'LONG HOSES',   text: 'Jun: +1 range, +2 attack' },
  { id: 'boots', name: 'ASH BOOTS',    text: 'Whole crew: +1 move' },
  { id: 'vests', name: 'EMBER VESTS',  text: 'Whole crew: +6 max HP, healed' },
  { id: 'axes',  name: 'SHARP AXES',   text: 'Mara & Petra: +2 attack' },
  { id: 'storm', name: 'STORM BELLS',  text: 'Storm meter fills 50% faster' },
  { id: 'flare', name: 'BRIGHT FLARES', text: 'Ilya: +2 attack, +1 range' },
];

export const WIND_NAMES = { '1,0': 'EAST →', '-1,0': '← WEST', '0,1': 'SOUTH ↓', '0,-1': 'NORTH ↑', '1,1': 'SOUTH-EAST ↘' };
