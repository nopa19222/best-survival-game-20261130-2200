// Drawing only: the world's state and the current screen in, pixels out.
// A camera follows the player across a world bigger than the screen, so
// danger walks into view before it reaches you. Night is a darkness layer
// with light punched out around fires and torches; the HUD is drawn in the
// same hand-made art as the world, all canvas shapes, no images.
import { DAY_LENGTH, DAYS_TO_WIN, FIRE, FONT, PALETTE, VIEW, WORLD, WOLF } from './config.js';
import { INV_LABELS, RECIPES, canCraft } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CRAFT = 'craft';
export const SCREEN_WIN = 'win';
export const SCREEN_OVER = 'over';

const BAR = { w: 220, h: 16 };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const cam = { x: 0, y: 0 };
  const light = document.createElement('canvas');
  light.width = VIEW.width;
  light.height = VIEW.height;
  const lightCtx = light.getContext('2d');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function bar(x, y, w, h, fraction, fill, label) {
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(x - 2, y - 2, w + 4, h + 4);
    context.fillStyle = '#20261c';
    context.fillRect(x, y, w, h);
    context.fillStyle = fill;
    context.fillRect(x, y, Math.max(0, Math.min(1, fraction)) * w, h);
    if (label) text(label, x + 6, y + h / 2 + 1, 12, '#fff', 'left', 'middle');
  }

  // ---------- world ----------

  function drawGround(state) {
    context.fillStyle = PALETTE.grassB;
    context.fillRect(0, 0, WORLD.width, WORLD.height);
    // Soft patches of drier grass so the ground is not one flat colour.
    for (let i = 0; i < state.decor.length; i += 1) {
      const d = state.decor[i];
      if (d.kind === 'tuft') {
        context.strokeStyle = i % 3 === 0 ? PALETTE.grassDry : PALETTE.grassA;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(d.x - 4 * d.s, d.y);
        context.lineTo(d.x - 2 * d.s, d.y - 7 * d.s);
        context.moveTo(d.x, d.y);
        context.lineTo(d.x, d.y - 8 * d.s);
        context.moveTo(d.x + 4 * d.s, d.y);
        context.lineTo(d.x + 2 * d.s, d.y - 7 * d.s);
        context.stroke();
      } else if (d.kind === 'flower') {
        context.fillStyle = i % 2 === 0 ? '#e8a2c0' : '#f2e394';
        context.beginPath();
        context.arc(d.x, d.y, 2.6 * d.s, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = '#7d7f6a';
        context.beginPath();
        context.arc(d.x, d.y, 2.2 * d.s, 0, Math.PI * 2);
        context.fill();
      }
    }
    // World edge: a ring of dark pines marks where the wilds end.
    context.strokeStyle = PALETTE.pineDark;
    context.lineWidth = 26;
    context.strokeRect(13, 13, WORLD.width - 26, WORLD.height - 26);
  }

  function drawNode(node, time) {
    const { x, y } = node;
    const sway = Math.sin(time * 0.8 + node.sway) * 2;
    if (node.kind === 'pine') {
      if (node.amount <= 0) {
        context.fillStyle = PALETTE.trunk;
        context.fillRect(x - 5, y - 8, 10, 12);
        return;
      }
      context.fillStyle = PALETTE.trunk;
      context.fillRect(x - 5, y - 6, 10, 16);
      context.fillStyle = PALETTE.pine;
      for (let i = 0; i < 3; i += 1) {
        const w = 46 - i * 11;
        const top = y - 18 - i * 22;
        context.beginPath();
        context.moveTo(x + sway * (i + 1) * 0.3 - w / 2, top + 26);
        context.lineTo(x + sway * (i + 1) * 0.3, top);
        context.lineTo(x + sway * (i + 1) * 0.3 + w / 2, top + 26);
        context.closePath();
        context.fill();
      }
      context.fillStyle = PALETTE.pineDark;
      context.beginPath();
      context.moveTo(x - 12, y - 30);
      context.lineTo(x, y - 52);
      context.lineTo(x + 12, y - 30);
      context.closePath();
      context.fill();
    } else if (node.kind === 'rock') {
      if (node.amount <= 0) {
        context.fillStyle = PALETTE.rockDark;
        context.beginPath();
        context.ellipse(x, y + 4, 18, 8, 0, 0, Math.PI * 2);
        context.fill();
        return;
      }
      context.fillStyle = PALETTE.rockDark;
      context.beginPath();
      context.moveTo(x - 24, y + 10);
      context.lineTo(x - 14, y - 16);
      context.lineTo(x + 8, y - 20);
      context.lineTo(x + 24, y + 2);
      context.lineTo(x + 16, y + 12);
      context.lineTo(x - 12, y + 14);
      context.closePath();
      context.fill();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(x - 18, y + 6);
      context.lineTo(x - 10, y - 12);
      context.lineTo(x + 8, y - 15);
      context.lineTo(x + 18, y + 0);
      context.lineTo(x + 10, y + 8);
      context.lineTo(x - 8, y + 10);
      context.closePath();
      context.fill();
    } else if (node.kind === 'berry') {
      context.fillStyle = node.amount > 0 ? PALETTE.berryBush : '#4a5a3a';
      context.beginPath();
      context.arc(x - 10, y, 14, 0, Math.PI * 2);
      context.arc(x + 10, y, 14, 0, Math.PI * 2);
      context.arc(x, y - 10, 15, 0, Math.PI * 2);
      context.fill();
      if (node.amount > 0) {
        context.fillStyle = PALETTE.berry;
        const spots = [[-12, -4], [2, -14], [12, 2], [-2, 4], [8, -8]];
        for (let i = 0; i < Math.min(node.amount + 1, spots.length); i += 1) {
          context.beginPath();
          context.arc(x + spots[i][0], y + spots[i][1], 3.4, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else if (node.kind === 'herb') {
      if (node.amount <= 0) return;
      context.strokeStyle = PALETTE.herb;
      context.lineWidth = 2.5;
      for (let i = -2; i <= 2; i += 1) {
        context.beginPath();
        context.moveTo(x + i * 5, y + 4);
        context.quadraticCurveTo(x + i * 6 + sway, y - 8, x + i * 7 + sway * 1.4, y - 14 - Math.abs(i));
        context.stroke();
      }
    } else if (node.kind === 'shroom') {
      if (node.amount <= 0) return;
      for (let i = 0; i < 3; i += 1) {
        const ox = (i - 1) * 10;
        context.fillStyle = PALETTE.shroomStem;
        context.fillRect(x + ox - 2.5, y - 8, 5, 10);
        context.fillStyle = PALETTE.shroomCap;
        context.beginPath();
        context.arc(x + ox, y - 8, 7, Math.PI, 0);
        context.fill();
        context.fillStyle = '#fff';
        context.beginPath();
        context.arc(x + ox - 2, y - 11, 1.6, 0, Math.PI * 2);
        context.arc(x + ox + 2.5, y - 9.5, 1.2, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawFire(fire, time) {
    const { x, y } = fire;
    const flick = Math.sin(time * 11 + x) * 0.5 + Math.sin(time * 23 + y) * 0.5;
    context.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      context.beginPath();
      context.arc(x + Math.cos(a) * 16, y + Math.sin(a) * 8, 4.5, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.dirt;
    context.beginPath();
    context.ellipse(x, y, 13, 6, 0, 0, Math.PI * 2);
    context.fill();
    const h = 26 + flick * 3;
    context.fillStyle = PALETTE.fireEdge;
    context.beginPath();
    context.moveTo(x - 10, y);
    context.quadraticCurveTo(x - 8, y - h, x + flick * 2, y - h - 6);
    context.quadraticCurveTo(x + 8, y - h, x + 10, y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireMid;
    context.beginPath();
    context.moveTo(x - 6, y);
    context.quadraticCurveTo(x - 5, y - h * 0.65, x + flick, y - h * 0.8);
    context.quadraticCurveTo(x + 5, y - h * 0.65, x + 6, y);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.fireCore;
    context.beginPath();
    context.ellipse(x + flick, y - 4, 3.5, 7 + flick, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawWolf(wolf) {
    const { x, y } = wolf;
    const bob = Math.sin(wolf.walkCycle) * 2;
    const flip = wolf.dirX < 0 ? -1 : 1;
    context.save();
    context.translate(x, y);
    context.scale(flip, 1);
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(0, 12, 18, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Tail.
    context.strokeStyle = WOLF.wolfDark;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-16, -4 + bob);
    context.quadraticCurveTo(-26, -10 + bob, -24, -18 + bob);
    context.stroke();
    // Legs.
    context.strokeStyle = WOLF.wolfDark;
    context.lineWidth = 4;
    const step = Math.sin(wolf.walkCycle) * 5;
    for (const [lx, ph] of [[-10, 0], [-4, Math.PI], [6, Math.PI], [12, 0]]) {
      context.beginPath();
      context.moveTo(lx, 2);
      context.lineTo(lx + Math.sin(wolf.walkCycle + ph) * 5, 12);
      context.stroke();
    }
    // Body.
    context.fillStyle = WOLF.wolf;
    context.beginPath();
    context.ellipse(0, -2 + bob * 0.4, 19, 11, 0, 0, Math.PI * 2);
    context.fill();
    // Head with ears and snout.
    context.beginPath();
    context.moveTo(12, -12 + bob * 0.4);
    context.lineTo(16, -22 + bob * 0.4);
    context.lineTo(22, -12 + bob * 0.4);
    context.closePath();
    context.fill();
    context.beginPath();
    context.arc(17, -8 + bob * 0.4, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = WOLF.wolfDark;
    context.beginPath();
    context.moveTo(24, -6 + bob * 0.4);
    context.lineTo(30, -3 + bob * 0.4);
    context.lineTo(24, 0 + bob * 0.4);
    context.closePath();
    context.fill();
    // Glowing eyes — the thing you spot first in the dark.
    context.fillStyle = PALETTE.wolfEye;
    context.beginPath();
    context.arc(19, -11 + bob * 0.4, 2.2, 0, Math.PI * 2);
    context.fill();
    context.restore();
    if (wolf.growl > 0) {
      text('~ grr ~', x, y - 34, 13, '#ffb020', 'center');
    }
  }

  function drawPlayer(state, time) {
    const p = state.player;
    const bob = p.moving ? Math.sin(p.walkCycle) * 2 : Math.sin(time * 2) * 1;
    const blink = p.invulnerable > 0 && Math.floor(p.invulnerable * 10) % 2 === 0;
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.beginPath();
    context.ellipse(p.x, p.y + 14, 15, 5, 0, 0, Math.PI * 2);
    context.fill();
    if (blink) return;
    // Spear swing arc.
    if (p.swing > 0) {
      const facing = Math.atan2(p.dirY, p.dirX);
      const progress = 1 - p.swing / 0.35;
      const a0 = facing - 1.1 + progress * 2.2;
      context.strokeStyle = 'rgba(242,201,76,0.9)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(p.x, p.y, 62, a0 - 0.5, a0 + 0.5);
      context.stroke();
    }
    // Cloak.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(p.x - 13, p.y + 14);
    context.quadraticCurveTo(p.x - 15, p.y - 6 + bob, p.x, p.y - 12 + bob);
    context.quadraticCurveTo(p.x + 15, p.y - 6 + bob, p.x + 13, p.y + 14);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.playerHood;
    context.beginPath();
    context.arc(p.x, p.y - 10 + bob, 9.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerSkin;
    context.beginPath();
    context.arc(p.x + p.dirX * 3, p.y - 9 + bob + p.dirY * 2, 5.5, 0, Math.PI * 2);
    context.fill();
    // Spear on the back, torch in hand.
    if (p.spear) {
      context.strokeStyle = '#8a6b3a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(p.x - 12, p.y + 12);
      context.lineTo(p.x + 12, p.y - 20);
      context.stroke();
      context.fillStyle = '#cfd3d8';
      context.beginPath();
      context.moveTo(p.x + 12, p.y - 20);
      context.lineTo(p.x + 18, p.y - 26);
      context.lineTo(p.x + 15, p.y - 16);
      context.closePath();
      context.fill();
    }
    if (p.torch > 0) {
      const tx = p.x + p.dirX * 18;
      const ty = p.y + p.dirY * 14;
      context.strokeStyle = '#5d4127';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(p.x, p.y);
      context.lineTo(tx, ty);
      context.stroke();
      const fl = Math.sin(time * 13 + p.x) * 2;
      context.fillStyle = PALETTE.fireMid;
      context.beginPath();
      context.ellipse(tx, ty - 4, 4, 7 + fl, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.fireCore;
      context.beginPath();
      context.ellipse(tx, ty - 3, 2, 4 + fl * 0.5, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Gather progress ring.
    if (p.gatherNode) {
      const frac = p.gatherProgress / 0.45;
      context.strokeStyle = 'rgba(0,0,0,0.5)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(p.x, p.y - 26, 12, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = PALETTE.gold;
      context.beginPath();
      context.arc(p.x, p.y - 26, 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      context.globalAlpha = Math.max(0, pt.t / pt.max);
      context.fillStyle = pt.color;
      context.beginPath();
      context.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawWeather(state, time) {
    if (state.rain > 0.05) {
      context.strokeStyle = `rgba(159,184,216,${0.35 * state.rain})`;
      context.lineWidth = 1.5;
      for (let i = 0; i < 70; i += 1) {
        const rx = ((i * 173 + time * 340) % (VIEW.width + 40)) + cam.x - 20;
        const ry = ((i * 97 + time * 520) % (VIEW.height + 40)) + cam.y - 20;
        context.beginPath();
        context.moveTo(rx, ry);
        context.lineTo(rx - 4, ry + 14);
        context.stroke();
      }
    }
  }

  function drawFireflies(state, time, darkness) {
    if (darkness < 0.5) return;
    for (let i = 0; i < 26; i += 1) {
      const fx = ((i * 211) % WORLD.width) + Math.sin(time * 0.7 + i * 2.1) * 24;
      const fy = ((i * 137) % WORLD.height) + Math.cos(time * 0.5 + i * 1.3) * 18;
      const glow = 0.35 + 0.35 * Math.sin(time * 2.4 + i * 1.7);
      context.fillStyle = `rgba(190,255,120,${glow})`;
      context.beginPath();
      context.arc(fx, fy, 2.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  /** Night darkness with warm holes punched out where firelight falls. */
  function drawLighting(world, darkness) {
    if (darkness <= 0.02) return;
    const state = world.state;
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.fillStyle = `rgba(8,12,34,${0.82 * darkness})`;
    lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, radius, strength) => {
      const g = lightCtx.createRadialGradient(x, y, 8, x, y, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.7, `rgba(0,0,0,${strength * 0.55})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(x, y, radius, 0, Math.PI * 2);
      lightCtx.fill();
    };
    const rainDim = 1 - state.rain * 0.2;
    for (const fire of state.fires) {
      punch(fire.x - cam.x, fire.y - cam.y, FIRE.campfireLight * rainDim, 0.96);
    }
    if (state.player.torch > 0) {
      punch(state.player.x - cam.x, state.player.y - cam.y, FIRE.torchLight, 0.9);
    }
    punch(state.player.x - cam.x, state.player.y - cam.y, 90, 0.45);
    context.save();
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(light, 0, 0);
    context.restore();
  }

  // ---------- HUD and panels ----------

  function drawHud(world, screen) {
    const state = world.state;
    const p = state.player;
    context.textBaseline = 'top';
    // Health and hunger, top left.
    bar(20, 20, BAR.w, BAR.h, p.hp / 100, PALETTE.hp, `HP ${Math.ceil(p.hp)}`);
    bar(20, 44, BAR.w, BAR.h, p.hunger / 100, PALETTE.hunger, `Food ${Math.ceil(p.hunger)}`);
    if (p.torch > 0) text(`Torch ${Math.ceil(p.torch)}s`, 20, 76, 15, PALETTE.gold, 'left');
    if (p.spear) text('Spear ready — Space swings', 20, p.torch > 0 ? 98 : 76, 15, PALETTE.text, 'left');
    // Day dial, top centre.
    const f = state.time / DAY_LENGTH;
    const label = `${world.dayName()} · Day ${state.day} of ${DAYS_TO_WIN}`;
    text(label, VIEW.width / 2, 20, 20, PALETTE.text, 'center');
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(VIEW.width / 2 - 110, 46, 220, 8);
    context.fillStyle = f < 0.55 ? PALETTE.gold : f < 0.68 ? '#ff7a1a' : '#7a86c8';
    context.fillRect(VIEW.width / 2 - 110, 46, 220 * f, 8);
    text(f < 0.68 ? 'Build a fire before dark' : 'Survive the night', VIEW.width / 2, 68, 14, PALETTE.muted, 'center');
    // Score, top right.
    text(`Score ${state.score}`, VIEW.width - 20, 20, 20, PALETTE.text, 'right');
    text(`Wolves down ${state.kills} · Days survived ${state.day - 1}`, VIEW.width - 20, 46, 14, PALETTE.muted, 'right');
    // Inventory bar, bottom.
    const items = ['wood', 'stone', 'berry', 'herb', 'mushroom', 'pelt', 'meat'];
    const slotW = 86;
    const totalW = items.length * slotW;
    const x0 = (VIEW.width - totalW) / 2;
    const y0 = VIEW.height - 64;
    for (let i = 0; i < items.length; i += 1) {
      const key = items[i];
      const x = x0 + i * slotW;
      context.fillStyle = 'rgba(20,26,18,0.85)';
      context.fillRect(x + 2, y0, slotW - 4, 48);
      context.strokeStyle = '#4a5540';
      context.lineWidth = 1;
      context.strokeRect(x + 2, y0, slotW - 4, 48);
      drawInvIcon(key, x + 18, y0 + 22);
      text(String(state.inv[key]), x + 34, y0 + 13, 18, PALETTE.text, 'left');
      text(INV_LABELS[key], x + slotW / 2, y0 + 36, 11, PALETTE.muted, 'center');
    }
    text('E gather · C craft · 1–6 recipes · P pause', VIEW.width / 2, VIEW.height - 8, 12, PALETTE.muted, 'center');
    // Toasts above the inventory, only while playing (never over a menu).
    if (screen !== SCREEN_PLAY) return;
    let ty = y0 - 18;
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      const toast = state.toasts[i];
      context.globalAlpha = Math.min(1, toast.t);
      text(toast.text, VIEW.width / 2, ty, 15, PALETTE.text, 'center');
      context.globalAlpha = 1;
      ty -= 22;
    }
  }

  function drawInvIcon(key, x, y) {
    if (key === 'wood') {
      context.fillStyle = '#8a6b3a';
      context.fillRect(x - 8, y - 3, 16, 6);
      context.fillStyle = '#c98f2e';
      context.beginPath();
      context.arc(x + 8, y, 3.5, 0, Math.PI * 2);
      context.fill();
    } else if (key === 'stone') {
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(x - 8, y + 4);
      context.lineTo(x - 4, y - 6);
      context.lineTo(x + 6, y - 5);
      context.lineTo(x + 8, y + 4);
      context.closePath();
      context.fill();
    } else if (key === 'berry') {
      context.fillStyle = PALETTE.berry;
      context.beginPath();
      context.arc(x - 3, y - 2, 4, 0, Math.PI * 2);
      context.arc(x + 4, y + 2, 4, 0, Math.PI * 2);
      context.fill();
    } else if (key === 'herb') {
      context.strokeStyle = PALETTE.herb;
      context.lineWidth = 2.5;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(x + i * 5, y + 5);
        context.lineTo(x + i * 6, y - 6);
        context.stroke();
      }
    } else if (key === 'mushroom') {
      context.fillStyle = PALETTE.shroomStem;
      context.fillRect(x - 2, y - 2, 4, 7);
      context.fillStyle = PALETTE.shroomCap;
      context.beginPath();
      context.arc(x, y - 2, 6, Math.PI, 0);
      context.fill();
    } else if (key === 'pelt') {
      context.fillStyle = '#5a5148';
      context.beginPath();
      context.ellipse(x, y, 9, 6, 0.4, 0, Math.PI * 2);
      context.fill();
    } else if (key === 'meat') {
      context.fillStyle = '#c65b4e';
      context.beginPath();
      context.ellipse(x, y, 8, 5, -0.4, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#efe3c8';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + 6, y - 3);
      context.lineTo(x + 11, y - 7);
      context.stroke();
    }
  }

  function drawPanel(title, lines, prompt, titleSize) {
    const width = 640;
    const lineH = 30;
    const height = 120 + lines.length * lineH + 64;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = '#4a5540';
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, VIEW.width / 2, y + 72, titleSize || 46, PALETTE.gold, 'center');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      const color = typeof line === 'string' ? PALETTE.muted : line.color;
      const value = typeof line === 'string' ? line : line.value;
      text(value, VIEW.width / 2, y + 122 + i * lineH, 20, color, 'center');
    }
    text(prompt, VIEW.width / 2, y + height - 28, 20, PALETTE.text, 'center');
  }

  function drawCraftMenu(world) {
    const state = world.state;
    const width = 680;
    const rowH = 62;
    const height = 130 + RECIPES.length * rowH + 56;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = '#4a5540';
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text('Crafting — what the wilds give, spent well', VIEW.width / 2, y + 48, 26, PALETTE.gold, 'center');
    text('Gather first: wood from pines, stone from boulders, berries, herbs, mushrooms.', VIEW.width / 2, y + 80, 15, PALETTE.muted, 'center');
    for (let i = 0; i < RECIPES.length; i += 1) {
      const recipe = RECIPES[i];
      const ry = y + 108 + i * rowH;
      const ok = canCraft(state.inv, recipe);
      context.fillStyle = ok ? 'rgba(242,201,76,0.12)' : 'rgba(0,0,0,0.25)';
      context.fillRect(x + 16, ry, width - 32, rowH - 8);
      text(`[${recipe.key}]`, x + 32, ry + 24, 20, ok ? PALETTE.gold : PALETTE.muted, 'left');
      text(recipe.name, x + 86, ry + 24, 20, ok ? PALETTE.text : PALETTE.muted, 'left');
      const cost = Object.entries(recipe.cost).map(([item, n]) => `${n} ${INV_LABELS[item]}`).join(' + ');
      text(cost, x + width - 32, ry + 18, 15, ok ? PALETTE.gold : PALETTE.muted, 'right');
      text(recipe.desc, x + 86, ry + 46, 14, PALETTE.muted, 'left');
    }
    text('Press 1–6 to craft · C or Esc to close', VIEW.width / 2, y + height - 20, 16, PALETTE.text, 'center');
  }

  const TITLE_LINES = [
    'You are Wren, a forager lost in the Emberwild.',
    'Gather wood, stone, berries and herbs by day.',
    'Build a campfire before dark — gloomwolves hunt at night.',
    'Survive 3 nights to win. Craft with C, gather with E.',
    'Move with WASD or arrows · Space swings your spear',
  ];

  /** Paint one frame: the world through the camera, then the HUD or a panel. */
  function draw(world, screen, best) {
    const state = world.state;
    const time = state.elapsed;
    const dark = world.darkness();
    // Camera: follow the player, clamped to the world.
    cam.x = Math.max(0, Math.min(WORLD.width - VIEW.width, state.player.x - VIEW.width / 2));
    cam.y = Math.max(0, Math.min(WORLD.height - VIEW.height, state.player.y - VIEW.height / 2));

    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.save();
    context.translate(-cam.x, -cam.y);
    drawGround(state);
    // Entities in depth order (by y) so nearer things overlap farther ones.
    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, draw: () => drawNode(node, time) });
    for (const fire of state.fires) drawables.push({ y: fire.y, draw: () => drawFire(fire, time) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawParticles(state);
    drawFireflies(state, time, dark);
    drawWeather(state, time);
    context.restore();

    // Dusk warms the light before night falls.
    const f = state.time / DAY_LENGTH;
    if (f >= 0.55 && f < 0.68) {
      context.fillStyle = `rgba(255,110,40,${0.1 * (1 - (f - 0.55) / 0.13)})`;
      context.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    drawLighting(world, dark);

    // Screen-space UI.
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawHud(world, screen);
      drawPanel('EMBERWILD', [...TITLE_LINES, best > 0 ? `Best score ${best}` : ''], 'Press Space or click to begin', 64);
      return;
    }
    drawHud(world, screen);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The wilds wait for you.', 'Your fire keeps burning.'], 'Press P to carry on');
    } else if (screen === SCREEN_CRAFT) {
      drawCraftMenu(world);
    } else if (screen === SCREEN_WIN) {
      drawPanel('You survived!', [
        `Three nights in the Emberwild — and dawn found you standing.`,
        `Score ${state.score} · ${state.kills} wolves driven off · ${state.gathered} things gathered`,
        best > 0 ? `Best score ${best}` : '',
      ], 'Press Space to play again', 52);
    } else if (screen === SCREEN_OVER) {
      drawPanel('The wilds took you', [
        `You lasted ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} · Score ${state.score}`,
        `Best score ${best}`,
        'Gather more, build your fire earlier, keep your belly full.',
      ], 'Press Space to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
