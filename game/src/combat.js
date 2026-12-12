// The combat engine of Emberfall Deck: turns, energy, drawing, playing cards,
// enemy intents, burn and weak, victory and defeat. It holds no drawing code;
// render.js reads this state and paints it, main.js feeds it clicks and keys.

import { cardDef, cardValue, makeCard } from './cards.js';
import { chooseIntent } from './enemies.js';
import { shuffleInto } from './rng.js';

export const HAND_DRAW = 5;
export const MAX_ENERGY = 3;

export class Combat {
  constructor(rng, deckCards, enemyList, floor) {
    this.rng = rng;
    this.floor = floor;
    this.deck = deckCards.map((c) => makeCard(c.id, c.upgraded));
    this.drawPile = shuffleInto(rng, this.deck.slice());
    this.discardPile = [];
    this.exhaustPile = [];
    this.hand = [];
    this.player = {
      hp: 64, maxHp: 64, block: 0, energy: MAX_ENERGY,
      strength: 0, weak: 0, keepBlock: false,
    };
    this.enemies = enemyList;
    this.turn = 0;
    this.over = false;
    this.won = false;
    this.events = [];
    this.stats = { cardsPlayed: 0, damageDealt: 0, turnsTaken: 0 };
    this.log = [];
    this.startCombat();
  }

  // Keep the player's hit points across fights: a run hands its keeper in.
  setPlayerHp(hp, maxHp) {
    this.player.hp = hp;
    this.player.maxHp = maxHp;
  }

  startCombat() {
    for (const e of this.enemies) {
      e.intent = chooseIntent(this.rng, e, null);
      e.lastMove = e.intent.kind;
    }
    this.startTurn();
  }

  startTurn() {
    this.turn++;
    this.stats.turnsTaken = this.turn;
    const p = this.player;
    if (!p.keepBlock) p.block = 0;
    p.keepBlock = false;
    p.energy = MAX_ENERGY;
    this.drawCards(HAND_DRAW);
    this.note(`Turn ${this.turn} — draw ${HAND_DRAW}, energy ${MAX_ENERGY}`);
  }

  drawCards(n) {
    for (let i = 0; i < n; i++) {
      if (this.drawPile.length === 0) {
        if (this.discardPile.length === 0) return;
        this.drawPile = shuffleInto(this.rng, this.discardPile);
        this.discardPile = [];
        this.note('Discard shuffled back into the draw pile');
      }
      const card = this.drawPile.pop();
      if (this.hand.length < 10) this.hand.push(card);
      else this.discardPile.push(card);
    }
  }

  aliveEnemies() {
    return this.enemies.filter((e) => e.alive);
  }

  // Play the card at `handIndex` on enemy `targetIndex` (ignored for skills
  // and powers). Returns false when the card cannot be played.
  playCard(handIndex, targetIndex) {
    if (this.over) return false;
    const card = this.hand[handIndex];
    if (!card) return false;
    const def = cardDef(card.id);
    const p = this.player;
    if (def.cost > p.energy) return false;
    let target = null;
    if (def.type === 'attack') {
      const alive = this.aliveEnemies();
      if (alive.length === 0) return false;
      target = this.enemies[targetIndex] && this.enemies[targetIndex].alive
        ? this.enemies[targetIndex]
        : alive[0];
    }
    p.energy -= def.cost;
    this.hand.splice(handIndex, 1);
    this.stats.cardsPlayed++;
    this.applyCard(card, def, target);
    if (def.type === 'power') this.exhaustPile.push(card);
    else this.discardPile.push(card);
    this.checkEnd();
    return true;
  }

  applyCard(card, def, target) {
    const p = this.player;
    if (def.damage) {
      const hits = cardValue(card, 'hits') || 1;
      for (let i = 0; i < hits; i++) {
        let dmg = cardValue(card, 'damage') + p.strength;
        if (p.weak > 0) dmg = Math.floor(dmg * 0.75);
        if (dmg < 0) dmg = 0;
        this.damageEnemy(target, dmg);
      }
    }
    if (def.block) {
      p.block += cardValue(card, 'block');
      this.note(`+${cardValue(card, 'block')} Block`);
    }
    if (def.draw) this.drawCards(cardValue(card, 'draw'));
    if (def.heal) {
      const healed = Math.min(def.heal ? cardValue(card, 'heal') : 0, p.maxHp - p.hp);
      p.hp += healed;
      this.note(`Healed ${healed}`);
    }
    if (card.id === 'fan') {
      p.strength += cardValue(card, 'strength');
      this.note(`Strength +${cardValue(card, 'strength')}`);
    }
    if (card.id === 'bulwark') {
      p.keepBlock = true;
      this.note('Block will hold through the next turn');
    }
    if (def.burn && target) {
      target.burn += cardValue(card, 'burn');
      this.note(`${target.name} is Burning (${target.burn})`);
    }
    if (def.weak && target) {
      target.weak += cardValue(card, 'weak');
      this.note(`${target.name} is Weak (${target.weak})`);
    }
  }

  damageEnemy(enemy, amount) {
    let left = amount;
    if (enemy.block > 0) {
      const absorbed = Math.min(enemy.block, left);
      enemy.block -= absorbed;
      left -= absorbed;
    }
    enemy.hp -= left;
    this.stats.damageDealt += left;
    this.events.push({ kind: 'damage', text: `-${left}`, enemy, t: 0 });
    if (enemy.hp <= 0) {
      enemy.hp = 0;
      enemy.alive = false;
      this.note(`${enemy.name} falls to ash`);
    }
  }

  damagePlayer(amount) {
    const p = this.player;
    let left = amount;
    if (p.block > 0) {
      const absorbed = Math.min(p.block, left);
      p.block -= absorbed;
      left -= absorbed;
    }
    p.hp -= left;
    this.events.push({ kind: 'hurt', text: `-${left}`, t: 0 });
    if (p.hp <= 0) {
      p.hp = 0;
      this.over = true;
      this.won = false;
      this.note('The ember gutters out...');
    }
  }

  // End the player's turn: every living enemy acts on its intent, burn ticks,
  // then fresh intents are chosen and a new turn begins.
  endTurn() {
    if (this.over) return;
    const p = this.player;
    for (const e of this.aliveEnemies()) {
      if (e.burn > 0) {
        const tick = e.burn;
        e.hp -= tick;
        this.events.push({ kind: 'burn', text: `-${tick} burn`, enemy: e, t: 0 });
        e.burn = Math.max(0, e.burn - 1);
        if (e.hp <= 0) {
          e.hp = 0;
          e.alive = false;
          this.note(`${e.name} burns out`);
        }
      }
    }
    for (const e of this.aliveEnemies()) {
      this.enemyAct(e);
      if (this.over) return;
    }
    if (this.aliveEnemies().length === 0) {
      this.finish(true);
      return;
    }
    for (const e of this.aliveEnemies()) {
      const next = chooseIntent(this.rng, e, e.lastMove);
      e.intent = next;
      e.lastMove = next.kind;
    }
    p.weak = Math.max(0, p.weak - 1);
    this.startTurn();
  }

  enemyAct(e) {
    const intent = e.intent;
    if (!intent) return;
    if (intent.kind === 'attack') {
      let dmg = intent.amount + e.strength;
      if (e.weak > 0) dmg = Math.floor(dmg * 0.75);
      const hits = intent.hits || 1;
      for (let i = 0; i < hits; i++) this.damagePlayer(Math.max(0, dmg));
      this.note(`${e.name} strikes for ${dmg}${hits > 1 ? ` x${hits}` : ''}`);
    } else if (intent.kind === 'block') {
      e.block += intent.amount;
      this.note(`${e.name} raises ${intent.amount} Block`);
    } else if (intent.kind === 'buff') {
      e.strength += intent.amount;
      this.note(`${e.name} grows stronger (+${intent.amount})`);
    } else if (intent.kind === 'debuff') {
      this.player.weak += intent.amount;
      this.note(`${e.name} hexes you: Weak ${intent.amount}`);
    }
    if (e.weak > 0) e.weak = Math.max(0, e.weak - 1);
  }

  checkEnd() {
    if (this.aliveEnemies().length === 0) this.finish(true);
  }

  finish(won) {
    this.over = true;
    this.won = won;
    this.hand = [];
  }

  note(text) {
    this.log.push(text);
    if (this.log.length > 6) this.log.shift();
  }

  // Advance floating damage numbers; call once a frame with seconds elapsed.
  tick(dt) {
    for (const ev of this.events) ev.t += dt;
    this.events = this.events.filter((ev) => ev.t < 1.2);
  }
}
