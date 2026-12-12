// The creatures of the Ashen Wilds. Each enemy is an original design for this
// game: name, looks (a `kind` render.js draws), health, and a list of moves.
// A move is an intent the player can read before it lands: attack, block,
// strengthen, or a weakening hex. combat.js picks one each turn.

export const ENEMIES = {
  rat: {
    id: 'rat', name: 'Cinder Rat', kind: 'rat',
    hpMin: 14, hpMax: 19,
    moves: [
      { kind: 'attack', amount: 5, weight: 3 },
      { kind: 'attack', amount: 7, weight: 1 },
      { kind: 'block', amount: 6, weight: 1 },
    ],
    flavour: 'It nests in cold hearths and bites the hand that feeds it.',
  },
  wisp: {
    id: 'wisp', name: 'Ash Wisp', kind: 'wisp',
    hpMin: 12, hpMax: 16,
    moves: [
      { kind: 'attack', amount: 4, weight: 2 },
      { kind: 'debuff', amount: 1, weight: 2, label: 'Weak' },
      { kind: 'block', amount: 8, weight: 1 },
    ],
    flavour: 'A sigh of smoke that learned to hate.',
  },
  imp: {
    id: 'imp', name: 'Soot Imp', kind: 'imp',
    hpMin: 18, hpMax: 24,
    moves: [
      { kind: 'attack', amount: 3, hits: 2, weight: 3 },
      { kind: 'attack', amount: 6, weight: 1 },
      { kind: 'buff', amount: 2, weight: 1 },
    ],
    flavour: 'It laughs twice: once before it strikes, once after.',
  },
  hound: {
    id: 'hound', name: 'Ember Hound', kind: 'hound',
    hpMin: 26, hpMax: 32,
    moves: [
      { kind: 'attack', amount: 8, weight: 2 },
      { kind: 'attack', amount: 11, weight: 1 },
      { kind: 'block', amount: 9, weight: 1 },
    ],
    flavour: 'Its bark is a coal popping in the dark.',
  },
  golem: {
    id: 'golem', name: 'Crag Golem', kind: 'golem', elite: true,
    hpMin: 42, hpMax: 48,
    moves: [
      { kind: 'attack', amount: 12, weight: 2 },
      { kind: 'block', amount: 12, weight: 1 },
      { kind: 'attack', amount: 7, hits: 2, weight: 1 },
    ],
    flavour: 'A hearthstone that stood up and walked away.',
  },
  king: {
    id: 'king', name: 'The Ashen King', kind: 'king', boss: true,
    hpMin: 68, hpMax: 68,
    moves: [
      { kind: 'attack', amount: 10, weight: 2 },
      { kind: 'attack', amount: 14, weight: 1 },
      { kind: 'debuff', amount: 2, weight: 1, label: 'Weak' },
      { kind: 'block', amount: 14, weight: 1 },
    ],
    flavour: 'He ruled the last fire, and he means to keep it.',
  },
};

// Which enemies can appear in an ordinary battle, by floor depth.
export const BATTLE_POOLS = [
  ['rat'],
  ['rat', 'wisp'],
  ['rat', 'wisp', 'imp'],
  ['wisp', 'imp', 'hound'],
  ['imp', 'hound'],
  ['hound', 'imp'],
];

export function makeEnemy(rng, id) {
  const def = ENEMIES[id];
  const hp = def.hpMin + Math.floor(rng() * (def.hpMax - def.hpMin + 1));
  return {
    id, name: def.name, kind: def.kind, maxHp: hp, hp,
    block: 0, strength: 0, burn: 0, weak: 0,
    intent: null, elite: !!def.elite, boss: !!def.boss,
    alive: true,
  };
}

// Pick this enemy's next intent, never repeating the same move twice in a row
// when there is a choice. Returns a plain intent object.
export function chooseIntent(rng, enemy, lastMoveKind) {
  const def = ENEMIES[enemy.id];
  const moves = def.moves.filter((m) => m.kind !== lastMoveKind || def.moves.length === 1);
  let total = 0;
  for (const m of moves) total += m.weight;
  let roll = rng() * total;
  let chosen = moves[0];
  for (const m of moves) {
    roll -= m.weight;
    if (roll <= 0) { chosen = m; break; }
  }
  const intent = { kind: chosen.kind, amount: chosen.amount || 0 };
  if (chosen.hits) intent.hits = chosen.hits;
  if (chosen.label) intent.label = chosen.label;
  return intent;
}

// Human-readable intent line, drawn above the enemy: "ATTACK 8", "BLOCK 9", ...
export function intentLabel(intent) {
  if (!intent) return '';
  if (intent.kind === 'attack') {
    return intent.hits ? `ATTACK ${intent.amount}x${intent.hits}` : `ATTACK ${intent.amount}`;
  }
  if (intent.kind === 'block') return `BLOCK ${intent.amount}`;
  if (intent.kind === 'buff') return `STRENGTH +${intent.amount}`;
  if (intent.kind === 'debuff') return `${(intent.label || 'WEAK').toUpperCase()} ${intent.amount}`;
  return intent.kind.toUpperCase();
}
