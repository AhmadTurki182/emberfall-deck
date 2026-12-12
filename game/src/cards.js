// The card pool of Emberfall Deck. Every card is an original design for this
// game: a spark, an ember, a guard of ash. A card definition only describes the
// card; combat.js applies its effect, render.js draws it.

export const CARD_TYPES = {
  ATTACK: 'attack',
  SKILL: 'skill',
  POWER: 'power',
};

export const RARITY = {
  STARTER: 'starter',
  COMMON: 'common',
  UNCOMMON: 'uncommon',
  RARE: 'rare',
};

// id -> definition. `up` holds the upgraded numbers. `burn`, `weak` and
// `strength` are status amounts the card applies; `draw` and `heal` are
// self-explanatory; `hits` is how many times the damage lands.
export const CARDS = {
  spark: {
    id: 'spark', name: 'Spark Strike', cost: 1, type: CARD_TYPES.ATTACK,
    rarity: RARITY.STARTER, damage: 6, up: { damage: 9 },
    text: 'Deal 6 damage.',
    flavour: 'A flicker, aimed true.',
  },
  guard: {
    id: 'guard', name: 'Ash Guard', cost: 1, type: CARD_TYPES.SKILL,
    rarity: RARITY.STARTER, block: 5, up: { block: 8 },
    text: 'Gain 5 Block.',
    flavour: 'Ash holds what fire cannot.',
  },
  ember: {
    id: 'ember', name: 'Ember Toss', cost: 1, type: CARD_TYPES.ATTACK,
    rarity: RARITY.STARTER, damage: 4, burn: 3, up: { damage: 6, burn: 4 },
    text: 'Deal 4 damage. Apply 3 Burn.',
    flavour: 'It keeps burning after it lands.',
  },
  kindle: {
    id: 'kindle', name: 'Kindle', cost: 0, type: CARD_TYPES.SKILL,
    rarity: RARITY.STARTER, draw: 2, up: { draw: 3 },
    text: 'Draw 2 cards.',
    flavour: 'A small breath, a bigger flame.',
  },
  coal: {
    id: 'coal', name: 'Coal Shard', cost: 0, type: CARD_TYPES.ATTACK,
    rarity: RARITY.COMMON, damage: 3, up: { damage: 5 },
    text: 'Deal 3 damage.',
    flavour: 'Sharp, black, still warm.',
  },
  burst: {
    id: 'burst', name: 'Cinder Burst', cost: 2, type: CARD_TYPES.ATTACK,
    rarity: RARITY.COMMON, damage: 10, up: { damage: 14 },
    text: 'Deal 10 damage.',
    flavour: 'The hearth coughs.',
  },
  wall: {
    id: 'wall', name: 'Hearth Wall', cost: 2, type: CARD_TYPES.SKILL,
    rarity: RARITY.COMMON, block: 9, up: { block: 12 },
    text: 'Gain 9 Block.',
    flavour: 'Stone remembers the fire.',
  },
  veil: {
    id: 'veil', name: 'Smoke Veil', cost: 1, type: CARD_TYPES.SKILL,
    rarity: RARITY.COMMON, block: 4, draw: 1, up: { block: 6, draw: 1 },
    text: 'Gain 4 Block. Draw 1 card.',
    flavour: 'Now you see me, now ash.',
  },
  wild: {
    id: 'wild', name: 'Wild Sparks', cost: 1, type: CARD_TYPES.ATTACK,
    rarity: RARITY.UNCOMMON, damage: 3, hits: 3, up: { damage: 4, hits: 3 },
    text: 'Deal 3 damage 3 times.',
    flavour: 'Sparks never fly straight.',
  },
  fan: {
    id: 'fan', name: 'Fan the Flames', cost: 1, type: CARD_TYPES.POWER,
    rarity: RARITY.UNCOMMON, strength: 2, up: { strength: 3 },
    text: 'Gain 2 Strength.',
    flavour: 'Feed it and it feeds you.',
  },
  sear: {
    id: 'sear', name: 'Searing Brand', cost: 2, type: CARD_TYPES.ATTACK,
    rarity: RARITY.UNCOMMON, damage: 7, weak: 2, up: { damage: 9, weak: 3 },
    text: 'Deal 7 damage. Apply 2 Weak.',
    flavour: 'Marked. It will not forget.',
  },
  mend: {
    id: 'mend', name: 'Warm Mend', cost: 1, type: CARD_TYPES.SKILL,
    rarity: RARITY.UNCOMMON, heal: 5, up: { heal: 8 },
    text: 'Heal 5 HP.',
    flavour: 'Embers close a wound.',
  },
  inferno: {
    id: 'inferno', name: 'Inferno Bloom', cost: 3, type: CARD_TYPES.ATTACK,
    rarity: RARITY.RARE, damage: 16, burn: 5, up: { damage: 22, burn: 7 },
    text: 'Deal 16 damage. Apply 5 Burn.',
    flavour: 'The whole hearth, at once.',
  },
  bulwark: {
    id: 'bulwark', name: 'Ember Bulwark', cost: 2, type: CARD_TYPES.POWER,
    rarity: RARITY.RARE, block: 12, up: { block: 16 },
    text: 'Gain 12 Block. Keep it: Block does not fade at end of turn.',
    flavour: 'A wall that outlasts the night.',
  },
};

export function cardDef(id) {
  return CARDS[id];
}

// A fresh card instance as it lives in a deck: an id plus whether it is upgraded.
export function makeCard(id, upgraded = false) {
  return { id, upgraded };
}

export function cardName(card) {
  const def = CARDS[card.id];
  return card.upgraded ? `${def.name}+` : def.name;
}

export function cardCost(card) {
  return CARDS[card.id].cost;
}

// The number shown on a card, with its upgrade applied.
export function cardValue(card, field) {
  const def = CARDS[card.id];
  if (card.upgraded && def.up && def.up[field] !== undefined) return def.up[field];
  return def[field];
}

export function cardText(card) {
  const def = CARDS[card.id];
  let text = def.text;
  if (!card.upgraded) return text;
  if (def.up) {
    if (def.up.damage !== undefined) text = text.replace(String(def.damage), String(def.up.damage));
    if (def.up.block !== undefined) text = text.replace(String(def.block), String(def.up.block));
    if (def.up.draw !== undefined) text = text.replace(String(def.draw), String(def.up.draw));
    if (def.up.heal !== undefined) text = text.replace(String(def.heal), String(def.up.heal));
    if (def.up.burn !== undefined) text = text.replace(String(def.burn), String(def.up.burn));
    if (def.up.weak !== undefined) text = text.replace(String(def.weak), String(def.up.weak));
    if (def.up.strength !== undefined) text = text.replace(String(def.strength), String(def.up.strength));
  }
  return text;
}

export const STARTER_DECK_IDS = [
  'spark', 'spark', 'spark', 'spark', 'spark',
  'guard', 'guard', 'guard', 'guard',
  'ember', 'kindle', 'coal',
];

// Cards offered as a battle reward, weighted by rarity.
export const REWARD_POOL = [
  'coal', 'burst', 'wall', 'veil',
  'wild', 'fan', 'sear', 'mend',
  'inferno', 'bulwark',
];
