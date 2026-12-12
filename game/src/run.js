// The run map of Emberfall Deck: a road of rooms across the Ashen Wilds.
// Eight floors; each floor holds 2 or 3 rooms, and every room links forward to
// one or two rooms on the next floor. The last floor is the boss. Clearing a
// room moves the ember forward; beating the boss ends the run in victory.

import { makeRng, pickOne, rollInt } from './rng.js';

export const ROOM = {
  BATTLE: 'battle',
  ELITE: 'elite',
  REST: 'rest',
  TREASURE: 'treasure',
  BOSS: 'boss',
};

export const FLOOR_COUNT = 8;

export function roomLabel(type) {
  if (type === ROOM.BATTLE) return 'Battle';
  if (type === ROOM.ELITE) return 'Elite';
  if (type === ROOM.REST) return 'Rest';
  if (type === ROOM.TREASURE) return 'Treasure';
  if (type === ROOM.BOSS) return 'Boss';
  return type;
}

// Build the map for a run. `seed` fixes the whole road, so a screenshot setup
// and the autoplay test can rebuild the same map.
export function buildMap(seed) {
  const rng = makeRng(seed);
  const floors = [];
  for (let f = 0; f < FLOOR_COUNT; f++) {
    const nodes = [];
    if (f === 0) {
      nodes.push({ type: ROOM.BATTLE });
    } else if (f === FLOOR_COUNT - 1) {
      nodes.push({ type: ROOM.BOSS });
    } else {
      const count = f === 1 ? 2 : rollInt(rng, 2, 3);
      for (let i = 0; i < count; i++) {
        let type = ROOM.BATTLE;
        const roll = rng();
        if (f >= 4 && roll < 0.18) type = ROOM.ELITE;
        else if (roll < 0.36) type = ROOM.REST;
        else if (roll < 0.52) type = ROOM.TREASURE;
        nodes.push({ type });
      }
      // A floor never holds two elites or two rests side by side.
      for (let i = 1; i < nodes.length; i++) {
        if (nodes[i].type === nodes[i - 1].type && nodes[i].type !== ROOM.BATTLE) {
          nodes[i].type = ROOM.BATTLE;
        }
      }
    }
    for (let i = 0; i < nodes.length; i++) {
      nodes[i].floor = f;
      nodes[i].index = i;
      nodes[i].links = [];
      nodes[i].cleared = false;
    }
    floors.push(nodes);
  }
  // Link every room forward: each room reaches the nearest rooms ahead, and
  // every room ahead is reachable from at least one room behind.
  for (let f = 0; f < FLOOR_COUNT - 1; f++) {
    const here = floors[f];
    const next = floors[f + 1];
    for (let i = 0; i < here.length; i++) {
      const reach = next.length === 1 ? [0] : [Math.min(i, next.length - 1)];
      if (next.length > 1 && rng() < 0.6) {
        const other = Math.min(i + 1, next.length - 1);
        if (!reach.includes(other)) reach.push(other);
      }
      here[i].links = reach;
    }
    for (let j = 0; j < next.length; j++) {
      const reached = here.some((n) => n.links.includes(j));
      if (!reached) here[here.length - 1].links.push(j);
    }
  }
  return { seed, floors };
}

// The rooms the player may enter next, from where they stand.
export function availableRooms(map, floor, index) {
  if (floor < 0) return map.floors[0].map((n) => n.index);
  const node = map.floors[floor][index];
  return node.links.slice();
}

export function pickRandomRoomType(rng) {
  return pickOne(rng, [ROOM.BATTLE, ROOM.REST, ROOM.TREASURE]);
}
