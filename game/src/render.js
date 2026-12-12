// The painter of Emberfall Deck: everything on screen is drawn on one canvas
// with plain shapes and text — no image files, no fonts from the network.
// render.js never changes game state; it reads the Game in main.js and paints
// the current screen, and it records every clickable region in `hotspots`
// so main.js can answer mouse clicks.

import { cardDef, cardName, cardText, cardValue } from './cards.js';
import { intentLabel } from './enemies.js';
import { ROOM, roomLabel } from './run.js';
import { MAX_ENERGY } from './combat.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;

const TYPE_COLOR = {
  attack: '#c0392b',
  skill: '#2e6f8e',
  power: '#b8860b',
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hotspots = [];
    this.enemyPos = new Map();
    this.hover = { x: -1, y: -1, card: -1 };
    this.embers = [];
    for (let i = 0; i < 40; i++) {
      this.embers.push({
        x: Math.random() * VIEW_W, y: Math.random() * VIEW_H,
        s: 1 + Math.random() * 2.5, v: 0.2 + Math.random() * 0.6,
        drift: (Math.random() - 0.5) * 0.3, a: 0.15 + Math.random() * 0.4,
      });
    }
  }

  clearHotspots() {
    this.hotspots = [];
  }

  addHotspot(x, y, w, h, action, data) {
    this.hotspots.push({ x, y, w, h, action, data });
  }

  hotspotAt(x, y) {
    for (let i = this.hotspots.length - 1; i >= 0; i--) {
      const h = this.hotspots[i];
      if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
    }
    return null;
  }

  drawBackground(t) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, '#241207');
    g.addColorStop(0.6, '#1a0e06');
    g.addColorStop(1, '#120a05');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const e of this.embers) {
      const y = ((e.y - t * e.v * 20) % VIEW_H + VIEW_H) % VIEW_H;
      const x = e.x + Math.sin((t + e.y) * 0.5) * 8 * e.drift;
      ctx.globalAlpha = e.a * (0.6 + 0.4 * Math.sin(t * 2 + e.x));
      ctx.fillStyle = '#ff9a3c';
      ctx.beginPath();
      ctx.arc(x, y, e.s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawTitle(game) {
    const ctx = this.ctx;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 84px Georgia, serif';
    ctx.fillText('EMBERFALL', VIEW_W / 2, 250);
    ctx.fillStyle = '#ff6a1a';
    ctx.font = 'bold 44px Georgia, serif';
    ctx.fillText('D E C K', VIEW_W / 2, 310);
    ctx.fillStyle = '#e8d5b5';
    ctx.font = '20px Georgia, serif';
    ctx.fillText('A roguelike deckbuilder — carry the last ember through the Ashen Wilds.', VIEW_W / 2, 360);
    ctx.fillText('Build your deck, read each enemy’s intent, and reach the Ashen King.', VIEW_W / 2, 390);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#c9a86a';
    ctx.fillText('Click a card to play it · Keys 1–7 play cards · E ends your turn · M shows the map', VIEW_W / 2, 440);
    ctx.fillText('Your deck, hand, energy and the road ahead are all on screen. Win the run, keep the fire.', VIEW_W / 2, 468);
    this.drawButton(VIEW_W / 2 - 130, 520, 260, 64, 'BEGIN THE RUN', 'start', null, '#b34700', '#ff8c2e');
    this.drawButton(VIEW_W / 2 - 130, 600, 260, 44, game.muted ? 'SOUND: OFF' : 'SOUND: ON', 'mute', null, '#3a2a18', '#c9a86a');
    ctx.textAlign = 'left';
  }

  drawButton(x, y, w, h, label, action, data, bg, fg) {
    const ctx = this.ctx;
    const hovered = this.hover.x >= x && this.hover.x <= x + w && this.hover.y >= y && this.hover.y <= y + h;
    ctx.fillStyle = hovered ? '#5a3410' : bg;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = fg;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 7);
    ctx.textAlign = 'left';
    this.addHotspot(x, y, w, h, action, data);
  }

  drawHpBar(x, y, w, hp, maxHp, block, label) {
    const ctx = this.ctx;
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, w, 18);
    const frac = Math.max(0, hp / maxHp);
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, '#e74c3c');
    g.addColorStop(1, '#ff7b3c');
    ctx.fillStyle = g;
    ctx.fillRect(x + 1, y + 1, (w - 2) * frac, 16);
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, 18);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${label}  ${hp}/${maxHp}${block > 0 ? `  Block ${block}` : ''}`, x + w / 2, y + 14);
    ctx.textAlign = 'left';
  }

  // ---- the run map -------------------------------------------------------

  drawMap(game) {
    const ctx = this.ctx;
    const map = game.map;
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE ASHEN WILDS', VIEW_W / 2, 64);
    ctx.font = '17px Georgia, serif';
    ctx.fillStyle = '#e8d5b5';
    ctx.fillText('Choose your next room. Every road ends at the Ashen King — beat him and the run is won.', VIEW_W / 2, 94);
    ctx.textAlign = 'left';
    const avail = game.availableRoomIndexes();
    const colX = (f) => 150 + f * 140;
    const rowY = (f, i, n) => {
      if (n === 1) return 430;
      if (n === 2) return 300 + i * 260;
      return 220 + i * 210;
    };
    // Links first, under the nodes.
    ctx.strokeStyle = 'rgba(255, 154, 60, 0.35)';
    ctx.lineWidth = 3;
    for (let f = 0; f < map.floors.length - 1; f++) {
      for (const node of map.floors[f]) {
        const x1 = colX(f);
        const y1 = rowY(f, node.index, map.floors[f].length);
        for (const j of node.links) {
          const x2 = colX(f + 1);
          const y2 = rowY(f + 1, j, map.floors[f + 1].length);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
    }
    for (let f = 0; f < map.floors.length; f++) {
      for (const node of map.floors[f]) {
        const x = colX(f);
        const y = rowY(f, node.index, map.floors[f].length);
        const isCurrent = game.floor === f && game.nodeIndex === node.index;
        const isNext = game.floor + 1 === f && avail.includes(node.index);
        const isCleared = node.cleared;
        const r = node.type === ROOM.BOSS ? 40 : 30;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        if (isCurrent) ctx.fillStyle = '#ff8c2e';
        else if (isNext) ctx.fillStyle = '#7a4a12';
        else if (isCleared) ctx.fillStyle = '#3a2a18';
        else ctx.fillStyle = '#2a1a0e';
        ctx.fill();
        ctx.lineWidth = isNext ? 4 : 2;
        ctx.strokeStyle = isNext ? '#ffd27a' : isCurrent ? '#fff' : '#7a5a34';
        ctx.stroke();
        ctx.fillStyle = '#ffe9c4';
        ctx.font = 'bold 26px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(this.roomGlyph(node.type), x, y + 9);
        ctx.font = '15px Georgia, serif';
        ctx.fillStyle = isNext ? '#ffd27a' : '#c9a86a';
        ctx.fillText(roomLabel(node.type), x, y + r + 20);
        if (f === 0) {
          ctx.fillStyle = '#8a7a5a';
          ctx.font = '13px Georgia, serif';
          ctx.fillText('START', x, y - r - 10);
        }
        if (isNext) this.addHotspot(x - r, y - r, r * 2, r * 2, 'enter-room', { floor: f, index: node.index });
        ctx.textAlign = 'left';
      }
    }
    // Run status strip.
    ctx.fillStyle = '#e8d5b5';
    ctx.font = '17px Georgia, serif';
    ctx.fillText(`Emberkeeper  •  HP ${game.hp}/${game.maxHp}  •  Deck ${game.deck.length} cards  •  Floor ${Math.max(0, game.floor + 1)} of ${map.floors.length}`, 60, 730);
    ctx.fillStyle = '#c9a86a';
    ctx.fillText('Click a glowing room to enter it. Rest heals, Treasure grants a card, Elite fights are harder.', 60, 758);
    this.drawButton(1050, 700, 170, 44, 'VIEW DECK', 'view-deck', null, '#3a2a18', '#ffd27a');
  }

  roomGlyph(type) {
    if (type === ROOM.BATTLE) return '⚔';
    if (type === ROOM.ELITE) return '★';
    if (type === ROOM.REST) return '▲';
    if (type === ROOM.TREASURE) return '◆';
    if (type === ROOM.BOSS) return '♛';
    return '?';
  }

  // ---- combat ------------------------------------------------------------

  drawCombat(game, t) {
    const ctx = this.ctx;
    const c = game.combat;
    const p = c.player;
    // Top strip: keeper, floor, turn.
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.fillText('EMBERKEEPER', 40, 44);
    ctx.fillStyle = '#e8d5b5';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(`Floor ${game.floor + 1} — ${roomLabel(game.currentRoomType())}  •  Turn ${c.turn}`, 40, 70);
    this.drawHpBar(40, 84, 280, p.hp, p.maxHp, p.block, 'YOU');
    if (p.strength > 0) {
      ctx.fillStyle = '#ffd27a';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(`Strength +${p.strength}`, 340, 98);
    }
    if (p.weak > 0) {
      ctx.fillStyle = '#c77dff';
      ctx.font = 'bold 15px Georgia, serif';
      ctx.fillText(`Weak ${p.weak}`, 340, 118);
    }
    // Piles.
    this.drawPile(1050, 40, c.drawPile.length, 'DRAW', 'view-deck');
    this.drawPile(1150, 40, c.discardPile.length, 'DISCARD', 'view-discard');
    // Enemies.
    const alive = c.aliveEnemies();
    const slots = alive.length;
    alive.forEach((e, i) => {
      const x = VIEW_W / 2 + (i - (slots - 1) / 2) * 300;
      const y = 300;
      this.drawEnemy(e, x, y, t);
    });
    // Combat log.
    ctx.fillStyle = '#c9a86a';
    ctx.font = '15px Georgia, serif';
    c.log.slice(-3).forEach((line, i) => {
      ctx.fillText(line, 40, 150 + i * 20);
    });
    // Floating damage numbers.
    for (const ev of c.events) {
      const pos = ev.enemy ? this.enemyPos.get(ev.enemy) : null;
      const x = pos ? pos.x : VIEW_W / 2;
      const y = pos ? pos.y - 90 - ev.t * 40 : 300 - ev.t * 40;
      ctx.globalAlpha = Math.max(0, 1 - ev.t / 1.2);
      ctx.fillStyle = ev.kind === 'hurt' ? '#ff5a4a' : ev.kind === 'burn' ? '#ff9a3c' : '#ffd27a';
      ctx.font = 'bold 26px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(ev.text, x, y);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
    }
    // Energy orbs.
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText('ENERGY', 40, 640);
    for (let i = 0; i < MAX_ENERGY; i++) {
      const x = 60 + i * 42;
      const y = 668;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fillStyle = i < p.energy ? '#ff8c2e' : '#3a2a18';
      ctx.fill();
      ctx.strokeStyle = '#ffd27a';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (i < p.energy) {
        ctx.fillStyle = '#fff3d6';
        ctx.beginPath();
        ctx.arc(x, y - 3, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#e8d5b5';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(`${p.energy} / ${MAX_ENERGY}`, 40, 706);
    // End turn.
    this.drawButton(1080, 500, 160, 48, 'END TURN  [E]', 'end-turn', null, '#7a1f0e', '#ffd27a');
    // Hand of cards.
    this.drawHand(game);
    // Selected-card hint.
    if (game.selectedCard >= 0 && c.hand[game.selectedCard]) {
      ctx.fillStyle = '#ffd27a';
      ctx.font = '16px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Now click an enemy to strike it — or click the card again to cancel.', VIEW_W / 2, 610);
      ctx.textAlign = 'left';
    }
  }

  drawPile(x, y, count, label, action) {
    const ctx = this.ctx;
    ctx.fillStyle = '#2a1a0e';
    roundRect(ctx, x, y, 80, 64, 8);
    ctx.fill();
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'bold 24px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(count), x + 40, y + 32);
    ctx.font = '12px Georgia, serif';
    ctx.fillStyle = '#c9a86a';
    ctx.fillText(label, x + 40, y + 52);
    ctx.textAlign = 'left';
    this.addHotspot(x, y, 80, 64, action, null);
  }

  drawHand(game) {
    const c = game.combat;
    const n = c.hand.length;
    if (n === 0) return;
    const cardW = 150;
    const cardH = 196;
    const gap = 10;
    const total = n * cardW + (n - 1) * gap;
    let x = (VIEW_W - total) / 2;
    const y = 590;
    c.hand.forEach((card, i) => {
      const hovered = this.hover.card === i;
      const raised = hovered || game.selectedCard === i;
      this.drawCard(card, x, raised ? y - 26 : y, cardW, cardH, i);
      x += cardW + gap;
    });
  }

  drawCard(card, x, y, w, h, handIndex) {
    const ctx = this.ctx;
    const def = cardDef(card.id);
    const playable = true;
    ctx.fillStyle = '#f5e6c8';
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = card.upgraded ? '#ffd700' : TYPE_COLOR[def.type];
    ctx.lineWidth = 3;
    ctx.stroke();
    // Cost orb.
    ctx.beginPath();
    ctx.arc(x + 22, y + 22, 16, 0, Math.PI * 2);
    ctx.fillStyle = '#1f6fb2';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(def.cost), x + 22, y + 28);
    // Name.
    ctx.fillStyle = '#221408';
    ctx.font = 'bold 15px Georgia, serif';
    const nameLines = wrapText(ctx, cardName(card), w - 20);
    nameLines.slice(0, 2).forEach((line, i) => ctx.fillText(line, x + w / 2, y + 52 + i * 17));
    // Type ribbon.
    ctx.fillStyle = TYPE_COLOR[def.type];
    ctx.fillRect(x + 8, y + 84, w - 16, 20);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText(def.type.toUpperCase(), x + w / 2, y + 98);
    // Rules text.
    ctx.fillStyle = '#221408';
    ctx.font = '13px Georgia, serif';
    const textLines = wrapText(ctx, cardText(card), w - 18);
    textLines.slice(0, 4).forEach((line, i) => ctx.fillText(line, x + w / 2, y + 128 + i * 16));
    ctx.textAlign = 'left';
    if (handIndex !== undefined && handIndex !== null) {
      this.addHotspot(x, y, w, h, 'play-card', { handIndex });
    }
    return playable;
  }

  drawEnemy(e, x, y, t) {
    const ctx = this.ctx;
    this.enemyPos.set(e, { x, y });
    const bob = Math.sin(t * 2 + x) * 4;
    // Intent bubble above the enemy.
    const label = intentLabel(e.intent);
    ctx.font = 'bold 16px Georgia, serif';
    const w = ctx.measureText(label).width + 28;
    const bx = x - w / 2;
    const by = y - 150 + bob;
    ctx.fillStyle = e.intent && e.intent.kind === 'attack' ? '#7a1f0e'
      : e.intent && e.intent.kind === 'block' ? '#1f4a6b'
      : e.intent && e.intent.kind === 'buff' ? '#7a5a10'
      : '#4a2a6b';
    roundRect(ctx, bx, by, w, 30, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, by + 20);
    ctx.textAlign = 'left';
    // Body, drawn per creature kind.
    ctx.save();
    ctx.translate(x, y + bob);
    this.paintCreature(e.kind, e);
    ctx.restore();
    // Name + HP.
    ctx.fillStyle = '#ffe9c4';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.name + (e.elite ? '  ★ ELITE' : e.boss ? '  ♛ BOSS' : ''), x, y + 108);
    this.drawHpBar(x - 80, y + 118, 160, e.hp, e.maxHp, e.block, '');
    ctx.textAlign = 'left';
    // Statuses.
    const bits = [];
    if (e.burn > 0) bits.push(`Burn ${e.burn}`);
    if (e.weak > 0) bits.push(`Weak ${e.weak}`);
    if (e.strength > 0) bits.push(`Str +${e.strength}`);
    if (bits.length > 0) {
      ctx.fillStyle = '#ff9a3c';
      ctx.font = '14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(bits.join('  •  '), x, y + 160);
      ctx.textAlign = 'left';
    }
    this.addHotspot(x - 90, y - 90, 180, 200, 'target-enemy', { enemy: e });
  }

  paintCreature(kind, e) {
    const ctx = this.ctx;
    if (kind === 'rat') {
      ctx.fillStyle = '#8a7a6a';
      ctx.beginPath(); ctx.ellipse(0, 0, 62, 40, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-38, -32, 16, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(38, -32, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath(); ctx.arc(-38, -32, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(38, -32, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a7a6a'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(58, 20); ctx.quadraticCurveTo(95, 30, 105, 5); ctx.stroke();
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath(); ctx.arc(-20, -8, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(20, -8, 6, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'wisp') {
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = '#b8c4d8';
      ctx.beginPath();
      ctx.moveTo(0, -70);
      ctx.quadraticCurveTo(45, -30, 35, 10);
      ctx.quadraticCurveTo(20, 40, 0, 40);
      ctx.quadraticCurveTo(-20, 40, -35, 10);
      ctx.quadraticCurveTo(-45, -30, 0, -70);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1a1a2e';
      ctx.beginPath(); ctx.arc(-13, -12, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(13, -12, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 8, 10, 5, 0, 0, Math.PI); ctx.fill();
    } else if (kind === 'imp') {
      ctx.fillStyle = '#a03a5a';
      ctx.beginPath(); ctx.ellipse(0, 10, 48, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a2a44';
      ctx.beginPath(); ctx.moveTo(-32, -22); ctx.lineTo(-48, -52); ctx.lineTo(-18, -34); ctx.fill();
      ctx.beginPath(); ctx.moveTo(32, -22); ctx.lineTo(48, -52); ctx.lineTo(18, -34); ctx.fill();
      ctx.fillStyle = '#ffd27a';
      ctx.beginPath(); ctx.arc(-16, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(16, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a1020'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 8, 16, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    } else if (kind === 'hound') {
      ctx.fillStyle = '#3a2a22';
      ctx.beginPath(); ctx.ellipse(0, 5, 70, 42, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-48, -18, 34, 26, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6a1a';
      ctx.beginPath(); ctx.moveTo(-30, -42); ctx.quadraticCurveTo(-10, -78, 15, -55); ctx.quadraticCurveTo(30, -40, 5, -28); ctx.fill();
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(-58, -24, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(-58, -24, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d8d8d8';
      ctx.beginPath(); ctx.moveTo(-78, -8); ctx.lineTo(-62, -4); ctx.lineTo(-78, 2); ctx.fill();
    } else if (kind === 'golem') {
      ctx.fillStyle = '#6a6a72';
      ctx.beginPath(); ctx.moveTo(-55, 45); ctx.lineTo(-60, -20); ctx.lineTo(-25, -60); ctx.lineTo(25, -60); ctx.lineTo(60, -20); ctx.lineTo(55, 45); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff8c2e';
      ctx.beginPath(); ctx.arc(-18, -25, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(18, -25, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff8c2e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -10); ctx.lineTo(-12, 8); ctx.stroke();
      ctx.fillStyle = '#4a4a52';
      ctx.beginPath(); ctx.arc(-30, 30, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(30, 30, 10, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'king') {
      ctx.fillStyle = '#2a1a3a';
      ctx.beginPath(); ctx.moveTo(-45, 55); ctx.lineTo(-30, -30); ctx.lineTo(30, -30); ctx.lineTo(45, 55); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d8c9a8';
      ctx.beginPath(); ctx.arc(0, -48, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd700';
      ctx.beginPath(); ctx.moveTo(-24, -62); ctx.lineTo(-24, -84); ctx.lineTo(-12, -70); ctx.lineTo(0, -88); ctx.lineTo(12, -70); ctx.lineTo(24, -84); ctx.lineTo(24, -62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a1a2e';
      ctx.beginPath(); ctx.arc(-9, -50, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(9, -50, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff8c2e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(38, -20); ctx.lineTo(62, -70); ctx.stroke();
      ctx.fillStyle = '#ff8c2e';
      ctx.beginPath(); ctx.arc(62, -72, 9, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---- reward, rest, treasure, endings -----------------------------------

  drawReward(game) {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 32px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE ASHES GIVE BACK', VIEW_W / 2, 110);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#e8d5b5';
    ctx.fillText('Choose one card to add to your deck — or skip and keep the road light.', VIEW_W / 2, 145);
    ctx.textAlign = 'left';
    const choices = game.rewardChoices;
    const w = 190;
    const h = 250;
    const total = choices.length * w + (choices.length - 1) * 30;
    let x = (VIEW_W - total) / 2;
    choices.forEach((card) => {
      this.drawCard(card, x, 220, w, h, null);
      this.addHotspot(x, 220, w, h, 'take-reward', { card });
      x += w + 30;
    });
    this.drawButton(VIEW_W / 2 - 90, 540, 180, 52, 'SKIP', 'skip-reward', null, '#3a2a18', '#ffd27a');
    ctx.fillStyle = '#c9a86a';
    ctx.font = '16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Your deck: ${game.deck.length} cards  •  HP ${game.hp}/${game.maxHp}`, VIEW_W / 2, 640);
    ctx.textAlign = 'left';
  }

  drawRest(game) {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 32px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('A QUIET HEARTH', VIEW_W / 2, 150);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#e8d5b5';
    ctx.fillText('The fire here is friendly. Rest a while before the road calls again.', VIEW_W / 2, 190);
    ctx.textAlign = 'left';
    this.drawButton(VIEW_W / 2 - 180, 280, 360, 64, 'REST — Heal 30% HP', 'rest-heal', null, '#1f6b3a', '#eaffea');
    this.drawButton(VIEW_W / 2 - 180, 370, 360, 64, 'TEND THE FLAME — Upgrade a card', 'rest-upgrade', null, '#7a5a10', '#ffe9a8');
    this.drawButton(VIEW_W / 2 - 180, 470, 360, 64, 'MOVE ON', 'rest-leave', null, '#3a2a18', '#ffd27a');
    ctx.fillStyle = '#c9a86a';
    ctx.font = '16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`HP ${game.hp}/${game.maxHp}  •  Deck ${game.deck.length} cards`, VIEW_W / 2, 580);
    ctx.textAlign = 'left';
  }

  drawTreasure(game) {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 32px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('A CACHE IN THE ASH', VIEW_W / 2, 150);
    ctx.font = '18px Georgia, serif';
    ctx.fillStyle = '#e8d5b5';
    ctx.fillText('Someone left a spark behind. Take it — and a little warmth besides.', VIEW_W / 2, 190);
    ctx.textAlign = 'left';
    const card = game.treasureCard;
    if (card) {
      this.drawCard(card, VIEW_W / 2 - 95, 240, 190, 250, null);
      this.addHotspot(VIEW_W / 2 - 95, 240, 190, 250, 'take-treasure', { card });
    }
    this.drawButton(VIEW_W / 2 - 90, 540, 180, 52, 'TAKE & GO ON', 'take-treasure', { card }, '#7a5a10', '#ffe9a8');
    ctx.fillStyle = '#c9a86a';
    ctx.font = '16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Taking the card also heals 6 HP.', VIEW_W / 2, 620);
    ctx.textAlign = 'left';
  }

  drawVictory(game) {
    const ctx = this.ctx;
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE EMBER ENDURES', VIEW_W / 2, 240);
    ctx.fillStyle = '#ff8c2e';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('The Ashen King is ash. The run is won.', VIEW_W / 2, 300);
    ctx.fillStyle = '#e8d5b5';
    ctx.font = '20px Georgia, serif';
    ctx.fillText(`You kept the fire alive through ${game.runStats.floorsCleared} rooms,`, VIEW_W / 2, 370);
    ctx.fillText(`played ${game.runStats.cardsPlayed} cards and dealt ${game.runStats.damageDealt} damage.`, VIEW_W / 2, 402);
    ctx.fillText(`The Emberkeeper walks on — HP ${game.hp}/${game.maxHp}, deck of ${game.deck.length} cards.`, VIEW_W / 2, 434);
    ctx.textAlign = 'left';
    this.drawButton(VIEW_W / 2 - 130, 500, 260, 60, 'PLAY AGAIN', 'restart', null, '#b34700', '#ff8c2e');
  }

  drawDefeat(game) {
    const ctx = this.ctx;
    ctx.fillStyle = '#8a8a9a';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('THE EMBER GUTTERS', VIEW_W / 2, 240);
    ctx.fillStyle = '#e8d5b5';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('The fire dies on this road — but embers remember. Try another run.', VIEW_W / 2, 310);
    ctx.fillText(`You reached floor ${Math.max(1, game.floor + 1)} and played ${game.runStats.cardsPlayed} cards.`, VIEW_W / 2, 350);
    ctx.textAlign = 'left';
    this.drawButton(VIEW_W / 2 - 130, 420, 260, 60, 'TRY AGAIN', 'restart', null, '#3a2a18', '#ffd27a');
  }

  drawDeckOverlay(game) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(10, 5, 2, 0.92)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.overlay === 'discard' ? 'DISCARD PILE' : 'YOUR DECK', VIEW_W / 2, 80);
    ctx.textAlign = 'left';
    const cards = game.overlay === 'discard'
      ? (game.combat ? game.combat.discardPile : [])
      : game.deck;
    ctx.fillStyle = '#e8d5b5';
    ctx.font = '17px Georgia, serif';
    ctx.fillText(`${cards.length} cards — click anywhere to close`, 60, 110);
    const w = 150;
    const h = 196;
    const perRow = 7;
    cards.forEach((card, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const x = 60 + col * (w + 12);
      const y = 140 + row * (h + 14);
      if (y + h > VIEW_H - 40) return;
      this.drawCard(card, x, y, w, h, null);
    });
    this.addHotspot(0, 0, VIEW_W, VIEW_H, 'close-overlay', null);
  }
}
