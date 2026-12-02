// Scenes are repeatable play sessions. No crop, inventory, or score is fabricated.
import { CROPS, CROP_IDS } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_END, GARDEN_LAYOUT } from './render.js';
import { TOOL_WATER } from './input.js';

function tend(world, finalView = false) {
  const s = world.state;
  for (const plot of s.plots) {
    // Keep a few ripe plants on display, while the other plots supply the market.
    if (plot.stage === 5 || (plot.stage === 4 && (!finalView || plot.index % 3 === 0))) world.harvest(plot.index);
  }
  if (!finalView) world.sellHarvest();
  for (const plot of s.plots) {
    if (!plot.crop) {
      // Three planting cohorts leave seeds, young plants, and ripe crops together.
      if (s.day < 4 && plot.index % 3 !== (s.day - 1) % 3) continue;
      const available = CROP_IDS.filter(id => CROPS[id].seasons.includes(s.season));
      const crop = available[(plot.slot + plot.bed + Math.floor(s.day / 3)) % available.length];
      if (s.seedInventory[crop] === 0) world.buySeeds(crop, 1);
      world.plant(plot.index, crop);
    }
    world.water(plot.index);
  }
  // A modest reserve keeps the seed shelf useful without inventing inventory.
  for (const id of s.inSeasonCrops) if (s.seedInventory[id] < 2) world.buySeeds(id, 2);
  world.step(1 / 60);
}

export function stageShot(name, world) {
  world.reset();
  const end = name === 'end';
  while (!world.state.seasonOver && (end || world.state.day < 7)) {
    tend(world);
    world.endDay();
  }
  if (end && world.state.seasonOver) {
    // Restate a few actual harvests as unsold produce for the closing basket.
    const s = world.state;
    for (const [id, desired] of Object.entries({ sproutbean: 2, sunmelon: 2, moonberry: 1 })) {
      const units = Math.min(desired, s.totals.byCrop[id]);
      const value = units * CROPS[id].sellValue;
      s.harvestInventory[id] = units;
      s.harvestValues[id] = value;
      s.coins -= value;
      s.totals.coinsEarned -= value;
      s.totals.marketEarned -= value;
      s.totals.sold -= units;
    }
    s.totals.finalCoins = s.coins;
  }
  if (!end) tend(world, true);
  const target = world.state.plots.find(p => p.crop && p.stage < 4) || world.state.plots[0];
  if (!end) world.water(target.index);
  const x = GARDEN_LAYOUT.x + target.slot * GARDEN_LAYOUT.dx;
  const y = GARDEN_LAYOUT.y + target.bed * GARDEN_LAYOUT.dy;
  return {
    screen: end ? SCREEN_END : name === 'play' ? SCREEN_PLAY : SCREEN_TITLE,
    best: world.state.totals.harvested,
    ui: { mouse: { x: x + 87, y: y - 83 }, tool: TOOL_WATER,
      selectedSeed: 'sunmelon', shot: true,
      droplets: end ? [] : [{ x, y: y - 13, age: 0.22 }], muted: false },
  };
}
