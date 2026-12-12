// Emberfall Deck — the game itself: screens, input, the run, and the two
// helpers a maker needs to test it headlessly: `?shot=` poses a real game
// state for a screenshot, and `?autoplay=1` plays the run to its end so the
// result can be checked without a hand on the mouse.

import { Combat } from './combat.js';
import { CARDS, REWARD_POOL, STARTER_DECK_IDS, cardDef, makeCard } from './cards.js';
import { BATTLE_POOLS, ENEMIES, makeEnemy } from './enemies.js';
import { ROOM, availableRooms, buildMap } from './run.js';
import { makeRng, pickOne, shuffleInto } from './rng.js';
import { Renderer, VIEW_H, VIEW_W } from './render.js';
import * as sfx from './audio.js';

const SCREENS = {
  TITLE: 'title',
  MAP: 'map',
  COMBAT: 'combat',
  REWARD: 'reward',
  REST: 'rest',
  TREASURE: 'treasure',
  VICTORY: 'victory',
  DEFEAT: 'defeat',
};

export class Game {
  constructor(canvas, params) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.params = params;
    this.seed = Number(params.get('seed') || 7);
    this.rng = makeRng(this.seed);
    this.screen = SCREENS.TITLE;
    this.map = null;
    this.floor = -1;
    this.nodeIndex = -1;
    this.hp = 64;
    this.maxHp = 64;
    this.deck = STARTER_DECK_IDS.map((id) => makeCard(id));
    this.combat = null;
    this.selectedCard = -1;
    this.rewardChoices = [];
    this.treasureCard = null;
    this.overlay = null;
    this.muted = false;
    this.autoplay = params.get('autoplay') === '1';
    this.shot = params.get('shot') || null;
    this.runStats = { floorsCleared: 0, cardsPlayed: 0, damageDealt: 0 };
    this.statusEl = document.getElementById('status');
    this.setStatus('Emberfall Deck loaded');
    this.startTime = performance.now();
  }

  setStatus(text) {
    if (this.statusEl) this.statusEl.textContent = text;
    document.title = `Emberfall Deck — ${text}`;
  }

  startRun() {
    this.rng = makeRng(this.seed);
    this.map = buildMap(this.seed);
    this.floor = -1;
    this.nodeIndex = -1;
    this.hp = 64;
    this.maxHp = 64;
    this.deck = STARTER_DECK_IDS.map((id) => makeCard(id));
    this.runStats = { floorsCleared: 0, cardsPlayed: 0, damageDealt: 0 };
    this.screen = SCREENS.MAP;
    this.setStatus('Map — choose a room');
  }

  availableRoomIndexes() {
    if (!this.map) return [];
    return availableRooms(this.map, this.floor, this.nodeIndex);
  }

  currentRoomType() {
    if (this.floor < 0 || !this.map) return ROOM.BATTLE;
    return this.map.floors[this.floor][this.nodeIndex].type;
  }

  enterRoom(floor, index) {
    const node = this.map.floors[floor][index];
    if (this.floor >= 0) this.map.floors[this.floor][this.nodeIndex].cleared = true;
    this.floor = floor;
    this.nodeIndex = index;
    this.runStats.floorsCleared++;
    if (node.type === ROOM.BATTLE || node.type === ROOM.ELITE || node.type === ROOM.BOSS) {
      this.startCombat(node.type);
    } else if (node.type === ROOM.REST) {
      this.screen = SCREENS.REST;
      this.setStatus('Rest — a quiet hearth');
    } else if (node.type === ROOM.TREASURE) {
      this.treasureCard = makeCard(pickOne(this.rng, REWARD_POOL));
      this.screen = SCREENS.TREASURE;
      this.setStatus('Treasure — a cache in the ash');
    }
  }

  enemiesFor(type) {
    const depth = Math.min(this.floor, BATTLE_POOLS.length - 1);
    if (type === ROOM.BOSS) return [makeEnemy(this.rng, 'king')];
    if (type === ROOM.ELITE) {
      return [makeEnemy(this.rng, 'golem'), makeEnemy(this.rng, 'imp')];
    }
    const pool = BATTLE_POOLS[Math.max(0, depth)];
    const count = this.floor <= 0 ? 1 : this.rng() < 0.45 ? 2 : 1;
    const ids = [];
    for (let i = 0; i < count; i++) ids.push(pickOne(this.rng, pool));
    return ids.map((id) => makeEnemy(this.rng, id));
  }

  startCombat(type) {
    const enemies = this.enemiesFor(type);
    this.combat = new Combat(this.rng, this.deck, enemies, this.floor);
    this.combat.setPlayerHp(this.hp, this.maxHp);
    this.selectedCard = -1;
    this.screen = SCREENS.COMBAT;
    this.setStatus(`Combat — floor ${this.floor + 1}`);
    sfx.sfxDraw();
  }

  combatWon() {
    this.hp = this.combat.player.hp;
    this.runStats.cardsPlayed += this.combat.stats.cardsPlayed;
    this.runStats.damageDealt += this.combat.stats.damageDealt;
    this.combat = null;
    if (this.currentRoomType() === ROOM.BOSS) {
      this.screen = SCREENS.VICTORY;
      this.setStatus('RUN WON — the ember endures');
      sfx.sfxWin();
      return;
    }
    const pool = shuffleInto(this.rng, REWARD_POOL.slice());
    this.rewardChoices = pool.slice(0, 3).map((id) => makeCard(id));
    this.screen = SCREENS.REWARD;
    this.setStatus('Reward — choose a card');
  }

  combatLost() {
    this.hp = 0;
    this.runStats.cardsPlayed += this.combat.stats.cardsPlayed;
    this.runStats.damageDealt += this.combat.stats.damageDealt;
    this.combat = null;
    this.screen = SCREENS.DEFEAT;
    this.setStatus('RUN LOST — the ember gutters');
    sfx.sfxLose();
  }

  backToMap() {
    this.screen = SCREENS.MAP;
    this.setStatus('Map — choose a room');
  }

  // ---- input -------------------------------------------------------------

  click(x, y) {
    if (this.overlay) {
      this.overlay = null;
      return;
    }
    const hit = this.renderer.hotspotAt(x, y);
    if (!hit) {
      this.selectedCard = -1;
      return;
    }
    this.act(hit.action, hit.data);
  }

  act(action, data) {
    if (action === 'start') {
      sfx.sfxClick();
      this.startRun();
    } else if (action === 'mute') {
      this.muted = sfx.toggleMute();
    } else if (action === 'restart') {
      sfx.sfxClick();
      this.startRun();
    } else if (action === 'enter-room') {
      sfx.sfxClick();
      this.enterRoom(data.floor, data.index);
    } else if (action === 'view-deck') {
      this.overlay = 'deck';
    } else if (action === 'view-discard') {
      this.overlay = 'discard';
    } else if (action === 'close-overlay') {
      this.overlay = null;
    } else if (action === 'play-card') {
      this.playCardFromHand(data.handIndex);
    } else if (action === 'target-enemy') {
      if (this.selectedCard >= 0) this.playCardFromHand(this.selectedCard, data.enemy);
    } else if (action === 'end-turn') {
      this.endTurn();
    } else if (action === 'take-reward') {
      this.deck.push(data.card);
      this.rewardChoices = [];
      sfx.sfxHeal();
      this.backToMap();
    } else if (action === 'skip-reward') {
      this.rewardChoices = [];
      this.backToMap();
    } else if (action === 'rest-heal') {
      const healed = Math.min(Math.ceil(this.maxHp * 0.3), this.maxHp - this.hp);
      this.hp += healed;
      sfx.sfxHeal();
      this.backToMap();
    } else if (action === 'rest-upgrade') {
      const upgradable = this.deck.filter((c) => !c.upgraded);
      if (upgradable.length > 0) {
        pickOne(this.rng, upgradable).upgraded = true;
        sfx.sfxHeal();
      }
      this.backToMap();
    } else if (action === 'rest-leave') {
      this.backToMap();
    } else if (action === 'take-treasure') {
      if (data.card && !this.deck.includes(data.card)) this.deck.push(data.card);
      this.hp = Math.min(this.maxHp, this.hp + 6);
      this.treasureCard = null;
      sfx.sfxHeal();
      this.backToMap();
    }
  }

  playCardFromHand(handIndex, enemy) {
    const c = this.combat;
    if (!c || c.over) return;
    const card = c.hand[handIndex];
    if (!card) return;
    const def = cardDef(card.id);
    if (def.cost > c.player.energy) return;
    if (def.type === 'attack' && c.aliveEnemies().length > 1 && !enemy) {
      this.selectedCard = handIndex;
      return;
    }
    const targetIndex = enemy ? c.enemies.indexOf(enemy) : 0;
    const before = c.aliveEnemies().length;
    const played = c.playCard(handIndex, targetIndex);
    if (!played) return;
    this.selectedCard = -1;
    if (def.type === 'attack') sfx.sfxHit();
    else if (def.block) sfx.sfxBlock();
    else sfx.sfxPlayCard();
    if (c.aliveEnemies().length < before) sfx.sfxEnemyDie();
    if (c.over) {
      if (c.won) this.combatWon();
      else this.combatLost();
    }
  }

  endTurn() {
    const c = this.combat;
    if (!c || c.over) return;
    sfx.sfxClick();
    c.endTurn();
    if (c.over) {
      if (c.won) this.combatWon();
      else this.combatLost();
    }
  }

  key(key) {
    if (this.overlay) {
      if (key === 'Escape') this.overlay = null;
      return;
    }
    if (this.screen === SCREENS.COMBAT && this.combat) {
      if (key === 'e' || key === 'E' || key === 'Enter' || key === ' ') {
        this.endTurn();
        return;
      }
      const n = Number(key);
      if (n >= 1 && n <= 9) {
        this.playCardFromHand(n - 1);
      }
    } else if (this.screen === SCREENS.TITLE && (key === 'Enter' || key === ' ')) {
      this.startRun();
    }
  }

  // ---- the frame loop ----------------------------------------------------

  frame(t) {
    const ctx = this.renderer.ctx;
    this.renderer.clearHotspots();
    this.renderer.drawBackground(t);
    if (this.screen === SCREENS.TITLE) this.renderer.drawTitle(this);
    else if (this.screen === SCREENS.MAP) this.renderer.drawMap(this);
    else if (this.screen === SCREENS.COMBAT && this.combat) this.renderer.drawCombat(this, t);
    else if (this.screen === SCREENS.REWARD) this.renderer.drawReward(this);
    else if (this.screen === SCREENS.REST) this.renderer.drawRest(this);
    else if (this.screen === SCREENS.TREASURE) this.renderer.drawTreasure(this);
    else if (this.screen === SCREENS.VICTORY) this.renderer.drawVictory(this);
    else if (this.screen === SCREENS.DEFEAT) this.renderer.drawDefeat(this);
    if (this.overlay) this.renderer.drawDeckOverlay(this);
    if (this.combat) this.combat.tick(1 / 60);
  }

  // ---- autoplay: plays the run to its end, for the headless play-test -----

  autoplayStep() {
    if (this.screen === SCREENS.TITLE) {
      this.startRun();
      return;
    }
    if (this.screen === SCREENS.MAP) {
      const avail = this.availableRoomIndexes();
      if (avail.length === 0) return;
      // Prefer battle, then treasure, then rest; elite only when healthy.
      const nodes = this.map.floors[this.floor + 1];
      const scored = avail.map((i) => {
        const type = nodes[i].type;
        let score = type === ROOM.BATTLE ? 3 : type === ROOM.TREASURE ? 2 : type === ROOM.REST ? 1 : 0;
        if (type === ROOM.ELITE && this.hp < 40) score = -1;
        if (type === ROOM.REST && this.hp > this.maxHp * 0.8) score = 0;
        return { i, score };
      });
      scored.sort((a, b) => b.score - a.score);
      this.enterRoom(this.floor + 1, scored[0].i);
      return;
    }
    if (this.screen === SCREENS.REWARD) {
      if (this.rewardChoices.length > 0) this.act('take-reward', { card: this.rewardChoices[0] });
      else this.act('skip-reward', null);
      return;
    }
    if (this.screen === SCREENS.REST) {
      this.act(this.hp < this.maxHp * 0.7 ? 'rest-heal' : 'rest-upgrade', null);
      return;
    }
    if (this.screen === SCREENS.TREASURE) {
      this.act('take-treasure', { card: this.treasureCard });
      return;
    }
    if (this.screen === SCREENS.COMBAT && this.combat) {
      const c = this.combat;
      const alive = c.aliveEnemies();
      if (alive.length === 0 || c.over) return;
      // Play the best card we can afford: attacks first, then guards when the
      // incoming hit outstrips our block, then anything else playable.
      const incoming = alive.reduce((sum, e) => {
        if (!e.intent) return sum;
        if (e.intent.kind !== 'attack') return sum;
        return sum + (e.intent.amount + e.strength) * (e.intent.hits || 1);
      }, 0);
      let played = false;
      const order = c.hand
        .map((card, i) => ({ card, i }))
        .sort((a, b) => {
          const da = cardDef(a.card.id);
          const db = cardDef(b.card.id);
          const rank = (d) => (d.type === 'attack' ? 0 : d.type === 'power' ? 1 : 2);
          return rank(da) - rank(db) || db.cost - da.cost;
        });
      for (const { card, i } of order) {
        const def = cardDef(card.id);
        if (def.cost > c.player.energy) continue;
        if (def.type === 'skill' && def.block && incoming <= c.player.block + (def.block || 0) && c.player.energy > 1) continue;
        if (def.type === 'skill' && !def.block && !def.draw && !def.heal && card.id !== 'fan') continue;
        const target = alive.slice().sort((a, b) => a.hp - b.hp)[0];
        const before = c.hand.length;
        this.playCardFromHand(c.hand.indexOf(card), target);
        if (c.hand.length < before || c.over) { played = true; break; }
      }
      if (!played) this.endTurn();
    }
  }

  // ---- screenshot poses: real game states, rendered by the real code -----

  setupShot(kind) {
    this.startRun();
    if (kind === 'map') {
      this.enterRoom(0, 0);
      this.combatWonSilent();
      this.screen = SCREENS.MAP;
      this.setStatus('Map — the road ahead');
      return;
    }
    if (kind === 'combat') {
      // A mid-fight pose: two enemies with readable intents, a full hand,
      // energy to spend, deck and discard counts on show.
      this.rng = makeRng(41);
      const enemies = [makeEnemy(this.rng, 'hound'), makeEnemy(this.rng, 'wisp')];
      this.combat = new Combat(this.rng, this.deck, enemies, 1);
      this.combat.setPlayerHp(52, 64);
      this.combat.player.block = 4;
      this.combat.hand = [
        makeCard('spark'), makeCard('ember'), makeCard('guard'),
        makeCard('burst'), makeCard('kindle'), makeCard('wild'),
      ];
      this.combat.player.energy = 3;
      this.combat.discardPile = [makeCard('spark'), makeCard('guard')];
      this.floor = 0;
      this.nodeIndex = 0;
      this.screen = SCREENS.COMBAT;
      this.setStatus('Combat — the hound and the wisp');
      return;
    }
    if (kind === 'reward') {
      this.rewardChoices = [makeCard('burst'), makeCard('fan'), makeCard('inferno')];
      this.screen = SCREENS.REWARD;
      this.setStatus('Reward — choose a card');
      return;
    }
    if (kind === 'victory') {
      this.runStats = { floorsCleared: 7, cardsPlayed: 63, damageDealt: 412 };
      this.hp = 31;
      this.deck = STARTER_DECK_IDS.map((id) => makeCard(id));
      this.deck.push(makeCard('burst'), makeCard('fan'), makeCard('inferno'));
      this.screen = SCREENS.VICTORY;
      this.setStatus('RUN WON — the ember endures');
    }
  }

  // Win a fight without the reward screen, for posing the map.
  combatWonSilent() {
    if (!this.combat) return;
    this.hp = this.combat.player.hp;
    this.combat = null;
    this.screen = SCREENS.MAP;
  }
}

// ---- boot ----------------------------------------------------------------

function boot() {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const game = new Game(canvas, params);
  window.__emberfall = game;

  function toCanvas(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (VIEW_W / rect.width),
      y: (e.clientY - rect.top) * (VIEW_H / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e);
    game.renderer.hover = { x: p.x, y: p.y, card: -1 };
    if (game.screen === SCREENS.COMBAT && game.combat) {
      const hit = game.renderer.hotspotAt(p.x, p.y);
      if (hit && hit.action === 'play-card') game.renderer.hover.card = hit.data.handIndex;
    }
  });
  canvas.addEventListener('click', (e) => {
    const p = toCanvas(e);
    game.click(p.x, p.y);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') {
      if (game.screen === SCREENS.COMBAT) game.screen = SCREENS.MAP;
      else if (game.screen === SCREENS.MAP && game.combat) game.screen = SCREENS.COMBAT;
      return;
    }
    game.key(e.key);
  });
  window.addEventListener('error', (e) => {
    game.setStatus(`ERROR: ${e.message}`);
  });

  if (game.shot) game.setupShot(game.shot);

  let last = performance.now();
  function loop(now) {
    const t = (now - game.startTime) / 1000;
    game.frame(t);
    requestAnimationFrame(loop);
    last = now;
  }
  requestAnimationFrame(loop);

  if (game.autoplay) {
    const timer = setInterval(() => {
      if (game.screen === SCREENS.VICTORY || game.screen === SCREENS.DEFEAT) {
        clearInterval(timer);
        return;
      }
      try {
        game.autoplayStep();
      } catch (err) {
        game.setStatus(`AUTOPLAY ERROR: ${err.message}`);
        clearInterval(timer);
      }
    }, 120);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
