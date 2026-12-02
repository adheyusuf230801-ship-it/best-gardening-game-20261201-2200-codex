// Verdant Days boot, interaction and fixed-step animation loop.
import { BEST_KEY, CROPS, CROP_IDS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_HARVEST, EVENT_OVER, EVENT_PEST, EVENT_QUEST, EVENT_SEASON, EVENT_SELL } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART,
  TOOL_FERTILIZER, TOOL_HARVEST, TOOL_PLANT, TOOL_WATER, createInput } from './input.js';
import { GARDEN_LAYOUT, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const requestedShot = params.get('shot');
const shot = ['start', 'play', 'end'].includes(requestedShot) ? requestedShot : null;
const seedValue = Number(params.get('seed'));
const seed = Number.isSafeInteger(seedValue) && params.has('seed')
  ? seedValue : Math.floor(Math.random() * 4294967296);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
if (!canvas || !status) throw new Error('Verdant Days needs its game canvas and status line.');

const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
window.__shotReady = false;

function readBest() {
  try { return Math.max(0, Number.parseInt(localStorage.getItem(BEST_KEY) || '0', 10) || 0); }
  catch { return 0; }
}
function saveBest(value) {
  try { localStorage.setItem(BEST_KEY, String(value)); } catch { /* Storage may be unavailable. */ }
}
function announce(message) { status.textContent = message; }

if (shot) {
  const scene = stageShot(shot, world);
  let paints = 0;
  function paintShot() {
    renderer.draw(world.state, scene.screen, scene.best, scene.ui);
    paints += 1;
    if (paints < 2) requestAnimationFrame(paintShot);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintShot);
} else {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let lastFrame = performance.now();
  let previousTool = input.tool;
  let previousSeed = input.selectedSeed;

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    accumulator = 0;
    announce(`Garden open. Day ${world.state.day}, ${world.state.season}.`);
  }
  function finishYear() {
    screen = SCREEN_END;
    const harvest = world.state.totals.harvested;
    if (harvest > best) { best = harvest; saveBest(best); }
    announce(`Year complete. ${harvest} crops harvested. Best harvest ${best}. Press R to play again.`);
  }
  function playEvents(events) {
    if (events & EVENT_HARVEST) audio.play('harvest');
    if (events & EVENT_SELL) audio.play('coin');
    if (events & EVENT_PEST) audio.play('error');
    if (events & EVENT_QUEST) audio.play('quest');
    if (events & EVENT_SEASON) {
      audio.play('season');
      announce(`${world.state.season} begins. ${world.state.daysLeft} days remain this season.`);
    }
    if (events & EVENT_OVER) { audio.play('season'); finishYear(); }
  }
  function tendPlot(index) {
    const plot = world.state.plots[index];
    if (!plot) return;
    let succeeded = false;
    if (input.tool === TOOL_PLANT) {
      const crop = input.selectedSeed;
      succeeded = world.plant(index, crop);
      if (succeeded) { audio.play('plant'); announce(`${CROPS[crop].name} planted in bed ${plot.bed + 1}.`); }
      else announce(`Could not plant ${CROPS[crop].name} here. Check the season, seeds and plot.`);
    } else if (input.tool === TOOL_WATER) {
      succeeded = world.water(index);
      if (succeeded) {
        audio.play('water');
        renderer.addDroplets(GARDEN_LAYOUT.x + plot.slot * GARDEN_LAYOUT.dx,
          GARDEN_LAYOUT.y + plot.bed * GARDEN_LAYOUT.dy);
        announce(plot.crop ? `${CROPS[plot.crop].name} watered.` : 'Soil watered.');
      }
    } else if (input.tool === TOOL_HARVEST) {
      const crop = plot.crop;
      const previousValue = crop ? world.state.harvestValues[crop] : 0;
      succeeded = world.harvest(index);
      if (succeeded && plot.crop === null && plot.stage === 0) {
        const value = crop ? world.state.harvestValues[crop] - previousValue : 0;
        const x = GARDEN_LAYOUT.x + plot.slot * GARDEN_LAYOUT.dx;
        const y = GARDEN_LAYOUT.y + plot.bed * GARDEN_LAYOUT.dy;
        renderer.addPopup(value ? `+${value}c` : 'Cleared', x, y - 28);
        announce(value ? `Harvest gathered, worth ${value} coins at market.` : 'Withered plant cleared.');
      } else if (!succeeded) announce('That crop is not ready to harvest.');
    } else if (input.tool === TOOL_FERTILIZER) {
      succeeded = world.buyFertilizer(index);
      announce(succeeded ? `${CROPS[plot.crop].name} fertilized for ${world.state.day}.` : 'Fertilizer needs coins and a growing crop.');
      if (succeeded) audio.play('click');
    }
  }
  function sellBasket() {
    const amount = Object.values(world.state.harvestValues).reduce((sum, value) => sum + value, 0);
    if (!world.sellHarvest()) { announce('Your harvest basket is empty.'); return; }
    renderer.addPopup(`+${amount} coins`, 625, 104);
    announce(`Market sale: ${amount} coins. You now have ${world.state.coins}.`);
  }
  function advanceDay() {
    if (screen !== SCREEN_PLAY) return;
    const nextDay = world.state.day + 1;
    const nextSeason = nextDay > 20 ? world.state.season : ['Spring', 'Summer', 'Autumn', 'Winter'][Math.floor((nextDay - 1) / 5)];
    world.endDay();
    if (!world.state.seasonOver && world.state.season === nextSeason) {
      announce(`Day ${world.state.day}, ${world.state.season}. ${world.state.weather}.`);
    }
    audio.play('day');
  }
  function processActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.ensure();
      announce(audio.toggleMute() ? 'Sound muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE && actions & ACTION_CONFIRM) {
      input.takeClicks();
      startGame();
      return;
    }
    if (screen === SCREEN_END && actions & ACTION_RESTART) { startGame(); return; }
    if (screen === SCREEN_PLAY && actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Garden paused. Press P or Escape to return.');
      return;
    }
    if (screen === SCREEN_PAUSED && actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
      screen = SCREEN_PLAY;
      announce(`Back to the garden. Day ${world.state.day}, ${world.state.season}.`);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_END_DAY) { advanceDay(); return; }
  }
  function processClicks() {
    const clicks = input.takeClicks();
    if (screen !== SCREEN_PLAY) return;
    for (const click of clicks) {
      const panel = renderer.panelAt(click.x, click.y);
      if (panel?.type === 'seed') {
        const id = CROP_IDS[panel.index];
        input.selectSeed(id);
        announce(`${CROPS[id].name} selected. ${world.state.seedInventory[id]} seeds available.`);
      } else if (panel?.type === 'sell') sellBasket();
      else if (panel?.type === 'endDay') advanceDay();
      else {
        const plot = renderer.plotAt(click.x, click.y);
        if (plot >= 0) tendPlot(plot);
      }
    }
  }
  function fixedStep() {
    if (screen !== SCREEN_PLAY) return;
    playEvents(world.step(STEP));
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(Math.max(0, (now - lastFrame) / 1000), MAX_FRAME);
    lastFrame = now;
    renderer.update(dt);
    processActions();
    processClicks();
    if (input.tool !== previousTool) { previousTool = input.tool; announce(`${input.tool} tool selected.`); }
    if (input.selectedSeed !== previousSeed) {
      previousSeed = input.selectedSeed;
      announce(`${CROPS[previousSeed].name} selected.`);
    }
    if (screen === SCREEN_PLAY) {
      accumulator = Math.min(accumulator + dt, MAX_FRAME);
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        fixedStep();
        accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best, { mouse: input.mouse, tool: input.tool,
      selectedSeed: input.selectedSeed, muted: audio.muted });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      accumulator = 0;
      announce('Garden paused because this tab is hidden. Press P or Escape to return.');
    }
  });
  canvas.addEventListener('pointerdown', () => audio.ensure(), { passive: true });
  window.addEventListener('keydown', event => {
    if (['Enter', 'Space', 'KeyE'].includes(event.code)) audio.ensure();
  });
  announce('Verdant Days. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}
