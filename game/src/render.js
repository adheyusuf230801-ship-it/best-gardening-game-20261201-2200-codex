// Presentation only. Logical coordinates are shared by drawing, hit testing and shot staging.
import { FIELD, CROPS, CROP_IDS, ECONOMY, PALETTE } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';
export const GARDEN_LAYOUT = Object.freeze({ x: 302, y: 207, dx: 135, dy: 112 });

const CREAM = '#fff2d5';
const GOLD = '#edc66d';
const INK = '#223b30';
const SOFT = '#c4cbb0';

export function createRenderer(canvas) {
  const c = canvas.getContext('2d');
  let time = 0;
  const popups = [];
  const droplets = [];
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round((rect.width || globalThis.innerWidth || 1280) * ratio));
    canvas.height = Math.max(1, Math.round((rect.height || globalThis.innerHeight || 720) * ratio));
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }
  function box(x, y, w, h, color, radius = 12, stroke = null) {
    c.beginPath(); c.roundRect(x, y, w, h, radius); c.fillStyle = color; c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1; c.stroke(); }
  }
  function ellipse(x, y, rx, ry, color, angle = 0) {
    c.beginPath(); c.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2); c.fillStyle = color; c.fill();
  }
  function line(points, color, width = 2) {
    c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
  }
  function label(text, x, y, size = 14, color = CREAM, align = 'left', serif = false) {
    c.font = `${serif ? '' : '600 '}${size}px ${serif ? 'Georgia, serif' : 'system-ui, sans-serif'}`;
    c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(String(text), x, y);
  }
  function leaf(x, y, size, angle, color) {
    c.save(); c.translate(x, y); c.rotate(angle);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(size * 0.1, -size, size, -size * 0.45);
    c.quadraticCurveTo(size * 0.95, size * 0.1, 0, 0); c.fillStyle = color; c.fill();
    line([[1, -1], [size * 0.72, -size * 0.42]], '#ffffff25', 1); c.restore();
  }
  function star(x, y, size, color) {
    line([[x - size, y], [x + size, y]], color, 1.5);
    line([[x, y - size], [x, y + size]], color, 1.5);
  }
  function fruit(id, x, y, scale = 1) {
    c.save(); c.translate(x, y); c.scale(scale, scale);
    const color = CROPS[id].color;
    if (id === 'sproutbean') {
      c.beginPath(); c.moveTo(-10, -15); c.bezierCurveTo(20, -13, 19, 10, -10, 16);
      c.bezierCurveTo(3, 4, 0, -5, -10, -15); c.fillStyle = color; c.fill();
      for (let i = 0; i < 3; i++) ellipse(5, -7 + i * 7, 3, 3, '#e5f2a4');
    } else if (id === 'sunmelon') {
      ellipse(0, 1, 22, 19, color);
      for (const offset of [-11, 0, 11]) {
        c.beginPath(); c.moveTo(offset * 0.6, -16); c.quadraticCurveTo(offset + 5, 0, offset * 0.7, 18);
        c.strokeStyle = '#b57b32'; c.lineWidth = 2.5; c.stroke();
      }
      leaf(0, -16, 13, -0.5, '#6b944d');
    } else if (id === 'moonberry') {
      for (const [bx, by] of [[-10, -5], [4, -11], [13, 2], [-1, 7], [-12, 9], [2, 19]]) {
        ellipse(bx, by, 8, 8, '#7866ab'); ellipse(bx - 2, by - 2, 5, 5, color);
        ellipse(bx - 3, by - 4, 1.8, 1.8, '#f0e8ff');
      }
    } else if (id === 'frostroot') {
      c.beginPath(); c.moveTo(-13, -10); c.quadraticCurveTo(-15, 4, 0, 24);
      c.quadraticCurveTo(16, 3, 13, -10); c.closePath(); c.fillStyle = color; c.fill();
      for (let i = 0; i < 3; i++) line([[-7 + i * 2, i * 6], [3, i * 6 + 1]], '#8ebdc3', 1.5);
      for (let i = 0; i < 3; i++) leaf(0, -9, 21, -2 + i * 0.8, '#78a9ad');
    } else {
      c.beginPath(); c.moveTo(-9, -13); c.bezierCurveTo(20, -21, 20, 14, -9, 24);
      c.bezierCurveTo(1, 8, -18, 3, -9, -13); c.fillStyle = color; c.fill();
      line([[-6, -12], [-5, -20], [1, -23]], '#86b56a', 4);
      line([[6, -8], [9, 0], [6, 8]], '#ffb26c', 3);
    }
    c.restore();
  }
  function crop(plot, x, y) {
    const id = plot.crop;
    if (!id) return;
    const definition = CROPS[id];
    const variant = CROP_IDS.indexOf(id);
    const stage = plot.stage;
    if (stage === 0) {
      // Each species has a different seed count, shape and colour.
      for (let i = 0; i < 2 + variant % 3; i++) ellipse(x - 10 + i * 7, y - 3 + (i % 2) * 5,
        id === 'sunmelon' ? 4 : 2.5, id === 'frostroot' ? 1.5 : 3, definition.color, variant * 0.4);
      return;
    }
    if (stage === 5) {
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 6, y - 46, x + 17, y - 21);
      c.strokeStyle = '#ad875c'; c.lineWidth = 4; c.stroke();
      leaf(x + 17, y - 21, 16, 0.6, '#97704a'); leaf(x - 1, y - 16, 13, -2.8, '#97704a');
      label('DRY', x, y + 17, 9, '#f1c593', 'center'); return;
    }
    const scale = [0, 0.4, 0.68, 0.85, 1][stage];
    const height = (id === 'moonberry' ? 60 : id === 'sproutbean' ? 65 : id === 'frostroot' ? 34 : 49) * scale;
    c.save(); c.translate(x, y);
    if (stage === 4) {
      const glow = c.createRadialGradient(0, -23, 2, 0, -23, 48);
      glow.addColorStop(0, `${definition.color}65`); glow.addColorStop(1, `${definition.color}00`);
      ellipse(0, -23, 48, 48, glow);
    }
    const sway = Math.sin(time * 1.8 + plot.index) * 1.5 * scale;
    c.translate(sway, 0);
    line([[0, 0], [-2, -height * 0.55], [variant - 2, -height]], definition.leafColor, stage === 1 ? 2 : 4);
    const leaves = stage === 1 ? 2 : id === 'moonberry' ? 6 : id === 'frostroot' ? 5 : 4;
    for (let i = 0; i < leaves; i++) {
      const side = i % 2 ? 1 : -1;
      const ly = -height * (0.3 + (i / leaves) * 0.55);
      leaf(0, ly, (id === 'sunmelon' ? 31 : id === 'frostroot' ? 25 : 23) * scale,
        side < 0 ? -2.7 + variant * 0.08 : -0.35 - variant * 0.08, definition.leafColor);
    }
    if (stage === 3) {
      ellipse(variant - 2, -height - 4, 6 + variant % 2, 8, definition.color);
      leaf(-1, -height + 2, 9, -2, '#6d9655');
    }
    if (stage === 4) {
      fruit(id, 0, id === 'frostroot' ? -9 : -height + 15, id === 'moonberry' ? 0.9 : 1);
      if (id === 'emberPepper' || id === 'sproutbean') fruit(id, 19, -23, 0.65);
      star(-30, -height + 1, 4 + Math.sin(time * 3 + plot.index), GOLD);
      label('READY', 0, 22, 9, '#ffe69b', 'center');
    }
    c.restore();
  }
  function background(state) {
    const tint = PALETTE[state.season.toLowerCase()] || PALETTE.spring;
    const sky = c.createLinearGradient(0, 0, 0, 720);
    sky.addColorStop(0, tint); sky.addColorStop(0.38, '#728660'); sky.addColorStop(1, '#344f37');
    c.fillStyle = sky; c.fillRect(0, 0, 1280, 720);
    ellipse(343, 45, 210, 84, '#fff0bf18');
    // Distant rounded hedges and a weathered fence frame the kitchen garden.
    for (let i = 0; i < 18; i++) ellipse(i * 79, 109 + Math.sin(i * 3) * 8, 65, 38, i % 2 ? '#57744e' : '#607c52');
    box(214, 120, 852, 485, '#627250', 30);
    for (let i = 0; i < 25; i++) {
      const x = 228 + i * 34;
      box(x, 101, 7, 39, '#ccb791', 3);
    }
    line([[220, 119], [1060, 119]], '#e0c79b', 5);
    // Stone paths separate, rather than cover, the planting rows.
    for (let row = 0; row < 4; row++) {
      const y = 147 + row * 112;
      box(238, y + 9, 804, 96, '#21372a45', 18);
      box(234, y, 812, 96, '#9c7550', 16);
      box(241, y + 5, 798, 82, '#503a2c', 12);
      line([[249, y + 91], [1032, y + 91]], '#c49b69', 3);
      for (const x of [244, 1036]) { ellipse(x, y + 15, 2, 2, '#ead1a0'); ellipse(x, y + 78, 2, 2, '#ead1a0'); }
      if (state.sprinklers[row]) {
        box(1025, y + 37, 9, 17, '#8fc5c3', 3);
        line([[1023, y + 37], [1037, y + 37]], '#d6efdd', 3);
      }
    }
    for (let i = 0; i < 55; i++) {
      const x = 218 + (i * 193 % 844), y = 590 + i * 17 % 26;
      line([[x, y], [x + 2, y - 7], [x + 5, y - 2]], '#a5ba723d', 1);
    }
  }
  function soil(plot, x, y) {
    const wet = plot.moisture >= 0.35;
    ellipse(x, y + 2, 53, 25, '#261f20');
    ellipse(x, y - 1, 51, 25, wet ? '#503e32' : '#ad805b');
    for (let i = 0; i < 7; i++) {
      const sx = x - 37 + i * 12, sy = y + 7 + Math.sin(i * 4 + plot.index) * 8;
      ellipse(sx, sy, 2, 1.2, wet ? '#7b6048' : '#d5a273');
    }
    if (wet) {
      ellipse(x - 17, y + 9, 17, 3, '#b9d1c125', -0.14);
      ellipse(x + 24, y - 7, 9, 2, '#d0e9d531', -0.2);
    } else {
      line([[x - 37, y + 4], [x - 21, y], [x - 15, y + 11], [x - 3, y + 14]], '#76513e', 1.5);
      line([[x + 15, y - 14], [x + 9, y - 3], [x + 20, y + 2], [x + 26, y + 14]], '#76513e', 1.5);
    }
    box(x - 17, y + 31, 34, 3, '#22382f', 2);
    box(x - 17, y + 31, Math.max(1, 34 * plot.moisture), 3, wet ? '#9dd9d2' : '#d4aa79', 2);
    if (plot.fertilizer) star(x + 39, y + 14, 4, '#f9db88');
    crop(plot, x, y);
    if (plot.crop && plot.stage !== 5) {
      const filled = Math.min(4, plot.stage + 1);
      c.save();
      for (let i = 0; i < 4; i++) {
        c.beginPath(); c.arc(x - 12 + i * 8, y + 40, 2, 0, Math.PI * 2);
        if (i < filled) {
          c.fillStyle = plot.stage === 4 && i === 3 ? '#edc66d' : '#fff2d5';
          c.fill();
        } else {
          c.strokeStyle = '#c4cbb055'; c.lineWidth = 1; c.stroke();
        }
      }
      c.restore();
    }
  }
  function ambient() {
    for (let i = 0; i < 30; i++) {
      const x = 222 + (i * 103.7 + time * (4 + i % 3)) % 830;
      const y = 130 + (i * 67.3) % 465 + Math.sin(time * 0.6 + i) * 12;
      ellipse(x, y, i % 4 ? 1.1 : 2, i % 4 ? 1.1 : 2, i % 4 ? '#fff1ca66' : '#f5e0a8b0');
    }
    for (let i = 0; i < 3; i++) {
      const x = 315 + i * 281 + Math.sin(time * 0.55 + i * 2) * 36;
      const y = 135 + i * 155 + Math.cos(time * 0.8 + i) * 14;
      const wing = 3 + Math.abs(Math.sin(time * 8 + i)) * 5;
      ellipse(x - 4, y - 2, wing, 6, i === 1 ? '#f4d49a' : '#d1b4e3', -0.4);
      ellipse(x + 4, y - 2, wing, 6, i === 1 ? '#f4d49a' : '#d1b4e3', 0.4);
      line([[x, y - 5], [x, y + 6]], '#344632', 2);
    }
  }
  function panel(x, y, w, h) {
    box(x, y + 5, w, h, '#122a2660', 16);
    box(x, y, w, h, '#233d32f5', 16, '#c8c39438');
  }
  function hud(state, ui) {
    label('VERDANT', 24, 30, 25, INK, 'left', true);
    label('D A Y S', 26, 57, 15, INK);
    label('A FOUR-SEASON GARDEN', 25, 84, 9, '#304d37');
    panel(524, 16, 205, 67);
    label('C O I N S', 626, 34, 10, GOLD, 'center');
    ellipse(565, 58, 9, 9, GOLD); ellipse(565, 58, 5, 6, '#bf9348');
    label(state.coins, 642, 60, 28, CREAM, 'center', true);
    panel(755, 13, 504, 83);
    label(`${state.season.toUpperCase()}  /  DAY ${state.day}/20`, 774, 34, 16, CREAM);
    label(`${state.daysLeft} days left · ${state.weather}`, 1239, 34, 12, GOLD, 'right');
    for (let i = 0; i < 20; i++) box(774 + i * 23.2, 50, 17, 4, i < state.day ? GOLD : '#526550', 2);
    label(`In season: ${state.inSeasonCrops.map(id => CROPS[id].name).join(' · ')}`, 774, 75, 10, SOFT);

    panel(16, 116, 190, 461);
    label('THE SEED SHELF', 32, 141, 13, GOLD);
    label('1–5 select a seed', 32, 164, 11, SOFT);
    CROP_IDS.forEach((id, i) => {
      const y = 183 + i * 65;
      const chosen = ui.selectedSeed === id && (ui.tool || 'plant') === 'plant';
      box(25, y, 172, 59, chosen ? '#516747' : '#2d4739', 8, chosen ? GOLD : null);
      fruit(id, 45, y + 28, 0.5);
      label(`${i + 1}  ${CROPS[id].name}`, 65, y + 16, 11, CREAM);
      label(`×${state.seedInventory[id]}`, 65, y + 38, 15, GOLD);
      label(`${CROPS[id].seedPrice}c / seed`, 184, y + 38, 10, SOFT, 'right');
      if (!CROPS[id].seasons.includes(state.season)) label('OFF SEASON', 184, y + 53, 8, '#e1ac8e', 'right');
    });
    label('Select • plant • water', 32, 539, 11, CREAM);
    label('Wet soil grows overnight.', 32, 559, 10, SOFT);

    panel(1074, 116, 190, 461);
    label('HARVEST BASKET', 1090, 141, 13, GOLD);
    label('Fresh from your garden', 1090, 164, 10, SOFT);
    CROP_IDS.forEach((id, i) => {
      const y = 183 + i * 59;
      fruit(id, 1098, y + 23, 0.48);
      label(CROPS[id].name, 1117, y + 13, 11, CREAM);
      label(`×${state.harvestInventory[id]}`, 1117, y + 34, 15, GOLD);
      label(`${state.harvestValues[id]}c`, 1246, y + 34, 12, SOFT, 'right');
      line([[1090, y + 50], [1247, y + 50]], '#b6c49a25', 1);
    });
    const value = CROP_IDS.reduce((sum, id) => sum + state.harvestValues[id], 0);
    label(`Basket value  ${value}c`, 1090, 498, 12, GOLD);
    box(1087, 520, 164, 37, '#d4b675', 8);
    label('S  Sell all', 1169, 539, 13, INK, 'center');

    const q = state.quest;
    panel(234, 611, 812, 42);
    if (q) {
      label(q.completed ? 'BOUNTY COMPLETE' : "SEASON’S BOUNTY", 251, 632, 10, GOLD);
      label(`${CROPS[q.crop].name}  ${q.progress}/${q.target}`, 434, 632, 13, CREAM);
      label(q.completed ? `+${q.reward}c earned` : `Harvest by day ${q.deadline} · +${q.reward}c`, 1028, 632, 11, SOFT, 'right');
    }
    box(16, 667, 1248, 40, '#203c31', 10);
    label(`TOOL: ${(ui.tool || 'plant').toUpperCase()}`, 31, 687, 11, GOLD);
    label(`W Water   H Harvest   F Fertilize ${ECONOMY.fertilizerPrice}c`, 200, 687, 11, CREAM);
    label(`Market: seeds · Sprinkler ${ECONOMY.sprinklerPrice}c / bed`, 540, 687, 10, SOFT);
    box(855, 672, 211, 30, '#e0c381', 7);
    label('E / ENTER   End day →', 961, 687, 12, INK, 'center');
    label(`P Pause  ·  M ${ui.muted ? 'Unmute' : 'Mute'}`, 1248, 687, 11, SOFT, 'right');
  }
  function waterCan(mouse) {
    if (!mouse || mouse.x < 0 || mouse.y < 0) return;
    c.save(); c.translate(mouse.x + 13, mouse.y - 14); c.rotate(-0.3);
    // Fixed quadratic arc stays visible in shot mode, even at time = 0.
    const scale = 1.7, tipX = -38 * scale, tipY = -7 * scale;
    for (let i = 0; i < 12; i++) {
      const t = i / 11, u = 1 - t;
      const x = u * u * tipX + 2 * u * t * -116 + t * t * -124;
      const y = u * u * tipY + 2 * u * t * -8 + t * t * 63;
      const radius = 2.5 + t * 1.5;
      ellipse(x, y, radius, radius, i % 2 ? '#c5f5f5' : '#a8e6f0');
    }
    ellipse(-124, 66, 9, 2.5, '#c5f5f5', 0.3);
    ellipse(-136, 62, 4, 2, '#a8e6f0', -0.3);
    ellipse(-112, 64, 4, 2, '#c5f5f5', 0.7);
    c.scale(scale, scale);
    c.shadowColor = '#122a2670'; c.shadowBlur = 6; c.shadowOffsetY = 4;
    c.beginPath(); c.ellipse(14, -1, 13, 13, 0, 0, Math.PI * 2);
    c.strokeStyle = '#afded4'; c.lineWidth = 5; c.stroke();
    box(-17, -12, 30, 27, '#72aaa6', 6, '#d0ebe0');
    c.beginPath(); c.moveTo(-15, 2); c.lineTo(-34, -10); c.lineTo(-39, -3); c.lineTo(-16, 13);
    c.fillStyle = '#a3cfc6'; c.fill();
    ellipse(-38, -7, 4, 9, '#cce9de', -0.5);
    line([[-8, -5], [-8, 6]], '#c5e8db', 3); c.restore();
  }
  function drawDroplets(items) {
    for (const item of items) {
      const age = item.age || 0;
      for (let i = 0; i < 10; i++) {
        const t = (age + i * 0.037) % 0.65;
        const x = item.x + (i % 5 - 2) * t * 42;
        const y = item.y - 29 - t * 58 + t * t * 235;
        c.globalAlpha = 1 - t / 0.65;
        ellipse(x, y, 2, 4, '#c5f5f5', -0.3 + i * 0.07);
      }
    }
    c.globalAlpha = 1;
  }
  function overlay(state, screen, best) {
    if (screen === SCREEN_PLAY) return;
    const end = screen === SCREEN_END;
    const paused = screen === SCREEN_PAUSED;
    const x = 374, y = end ? 157 : 226, w = 532, h = end ? 424 : paused ? 212 : 288;
    box(x + 7, y + 10, w, h, '#142c2870', 20);
    box(x, y, w, h, '#f6e8cafa', 20, '#d3b477');
    label(end ? 'THE YEAR IN BLOOM' : paused ? 'A MOMENT OF STILLNESS' : 'A LITTLE CARE. A LOT OF LIFE.', 640, y + 33, 10, '#6c7954', 'center');
    label(end ? 'Your garden, gathered.' : paused ? 'Garden paused' : 'VERDANT DAYS', 640, y + 79, end ? 33 : 39, INK, 'center', true);
    if (end) {
      label(`${state.totals.harvested} harvested    ·    ${state.totals.coinsEarned} coins earned`, 640, y + 125, 18, '#6d592f', 'center');
      CROP_IDS.forEach((id, i) => {
        const cy = y + 169 + i * 32;
        fruit(id, x + 83, cy, 0.38);
        label(CROPS[id].name, x + 108, cy, 13, INK);
        label(state.totals.byCrop[id], x + w - 80, cy, 16, '#775b30', 'right');
      });
      label(`${state.totals.questsCompleted} bounties completed  ·  Best harvest ${best || 0}`, 640, y + 340, 12, '#657450', 'center');
      box(x + 51, y + h - 59, w - 102, 37, '#294d39', 8);
      label('Press R to play again', 640, y + h - 40, 15, CREAM, 'center');
    } else if (paused) {
      label('Your plants can wait. Take a breath.', 640, y + 125, 15, '#63704e', 'center');
      label('P / Esc to return to the garden', 640, y + 175, 14, '#426343', 'center');
    } else {
      label('Plant a seed. Give it water. Watch it become something.', 640, y + 126, 13, '#596a48', 'center');
      label('1–5 seeds   ·   W water   ·   H harvest   ·   S sell', 640, y + 160, 13, INK, 'center');
      label('E / Enter ends the day. A whole year in twenty days.', 640, y + 187, 12, '#596a48', 'center');
      label(`BEST HARVEST  ${best || 0}`, 640, y + 216, 10, '#89703f', 'center');
      box(x + 54, y + 238, w - 108, 34, '#294d39', 8);
      label('Click or press Enter to start', 640, y + 255, 14, CREAM, 'center');
    }
  }
  function plotAt(x, y) {
    for (let bed = 0; bed < 4; bed++) for (let slot = 0; slot < 6; slot++) {
      const px = GARDEN_LAYOUT.x + slot * GARDEN_LAYOUT.dx;
      const py = GARDEN_LAYOUT.y + bed * GARDEN_LAYOUT.dy;
      if (Math.abs(x - px) <= 58 && y >= py - 65 && y <= py + 36) return bed * 6 + slot;
    }
    return -1;
  }
  function panelAt(x, y) {
    if (x >= 855 && x <= 1066 && y >= 672 && y <= 702) return { type: 'endDay' };
    if (x >= 1087 && x <= 1251 && y >= 520 && y <= 557) return { type: 'sell' };
    if (x >= 25 && x <= 197 && y >= 183 && y < 183 + CROP_IDS.length * 65) {
      const index = Math.floor((y - 183) / 65);
      if (y <= 242 + index * 65 && index < CROP_IDS.length) return { type: 'seed', index };
    }
    return null;
  }
  function draw(state, screen = SCREEN_PLAY, best = 0, ui = {}) {
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#172d25'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    c.save(); c.beginPath(); c.rect(0, 0, 1280, 720); c.clip();
    background(state);
    const hover = ui.mouse ? plotAt(ui.mouse.x, ui.mouse.y) : -1;
    for (const plot of state.plots) {
      const x = GARDEN_LAYOUT.x + plot.slot * GARDEN_LAYOUT.dx;
      const y = GARDEN_LAYOUT.y + plot.bed * GARDEN_LAYOUT.dy;
      if (plot.index === hover && screen === SCREEN_PLAY) {
        c.strokeStyle = '#fff1bba0'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 57, 29, 0, 0, Math.PI * 2); c.stroke();
      }
      soil(plot, x, y);
    }
    ambient();
    drawDroplets(droplets); drawDroplets(ui.droplets || []);
    for (const popup of popups) {
      c.globalAlpha = Math.max(0, 1 - popup.age / 1.5);
      label(popup.text, popup.x, popup.y - popup.age * 40, 22, GOLD, 'center');
    }
    c.globalAlpha = 1;
    hud(state, ui); overlay(state, screen, best);
    if (ui.tool === 'water') waterCan(ui.mouse);
    c.restore();
    canvas.style.cursor = ui.tool === 'water' ? 'none' : 'default';
  }
  function update(dt) {
    const delta = Number.isFinite(dt) ? Math.max(0, Math.min(dt, 0.1)) : 0;
    time += delta;
    for (const items of [popups, droplets]) {
      for (let i = items.length - 1; i >= 0; i--) {
        items[i].age += delta;
        if (items[i].age > (items === droplets ? 0.65 : 1.5)) items.splice(i, 1);
      }
    }
  }
  resize(); globalThis.addEventListener?.('resize', resize);
  return { draw, update, plotAt, panelAt,
    addPopup(text, x, y) { popups.push({ text: String(text), x, y, age: 0 }); },
    addDroplets(x, y) { droplets.push({ x, y, age: 0 }); },
  };
}
