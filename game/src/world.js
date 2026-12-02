// Pure garden simulation. Actions queue event bits; step() drains them once for sound/UI.
import { BEDS, PLOTS_PER_BED, PLOT_COUNT, SEASON_LENGTH, SEASONS, YEAR_LENGTH,
  CROPS, CROP_IDS, STARTING_COINS, STARTING_SEEDS, ECONOMY, SOIL, WEATHER,
  QUEST, STEP } from './config.js';

export const EVENT_HARVEST = 1 << 0;
export const EVENT_SELL = 1 << 1;
export const EVENT_SEASON = 1 << 2;
export const EVENT_QUEST = 1 << 3;
export const EVENT_OVER = 1 << 4;
export const EVENT_PEST = 1 << 5;

const inventory = () => Object.fromEntries(CROP_IDS.map(id => [id, 0]));
const validCrop = id => Object.hasOwn(CROPS, id);
const validQuantity = n => Number.isInteger(n) && n > 0 && n <= ECONOMY.maxPurchase;

export function createWorld(random) {
  if (typeof random !== 'function') throw new TypeError('createWorld needs a seeded random function');
  const state = {};
  let pendingEvents = 0;
  // Cache the supplied stream so reset also replays generators without a reset method.
  const randomTape = [];
  let randomIndex = 0;
  function roll() {
    if (randomIndex === randomTape.length) randomTape.push(random());
    return randomTape[randomIndex++];
  }
  function plotAt(index) {
    return Number.isInteger(index) && index >= 0 && index < PLOT_COUNT ? state.plots[index] : null;
  }
  function updateStage(plot) {
    if (!plot.crop || plot.stage === 5) return;
    const fraction = plot.growth / CROPS[plot.crop].days;
    plot.stage = fraction >= 1 ? 4 : fraction === 0 ? 0 : Math.min(3, 1 + Math.floor(fraction * 3));
  }
  function clearCrop(plot) {
    Object.assign(plot, { crop: null, stage: 0, growth: 0, dryDays: 0,
      fertilizer: false, plantedDay: null });
  }
  function updateCalendar() {
    state.seasonIndex = Math.floor((state.day - 1) / SEASON_LENGTH);
    state.season = SEASONS[state.seasonIndex];
    state.dayInSeason = (state.day - 1) % SEASON_LENGTH + 1;
    state.daysLeft = SEASON_LENGTH - state.dayInSeason + 1;
    state.inSeasonCrops = CROP_IDS.filter(id => CROPS[id].seasons.includes(state.season));
  }
  function offerQuest() {
    const candidates = state.inSeasonCrops.filter(id => CROPS[id].days <= state.daysLeft);
    const crop = candidates[Math.floor(roll() * candidates.length)];
    const target = QUEST.minTarget + Math.floor(roll() * (QUEST.maxTarget - QUEST.minTarget + 1));
    state.quest = { title: QUEST.title, crop, target, progress: 0,
      reward: QUEST.baseReward + target * QUEST.rewardPerCrop,
      offeredDay: state.day, deadline: state.day + state.daysLeft - 1,
      completed: false, expired: false };
  }
  function reset() {
    randomIndex = 0;
    pendingEvents = 0;
    Object.assign(state, { day: 1, coins: STARTING_COINS, elapsed: 0,
      seedInventory: { ...STARTING_SEEDS }, harvestInventory: inventory(),
      harvestValues: inventory(), sprinklers: Array(BEDS).fill(false),
      weather: 'clear', pestPlot: null, seasonOver: false, quest: null,
      totals: { harvested: 0, sold: 0, coinsEarned: 0, coinsSpent: 0,
        marketEarned: 0, questEarned: 0, seasonBonusEarned: 0, questsCompleted: 0,
        withered: 0, pestAttacks: 0, byCrop: inventory(), finalCoins: null },
      plots: Array.from({ length: PLOT_COUNT }, (_, index) => ({ index,
        bed: Math.floor(index / PLOTS_PER_BED), slot: index % PLOTS_PER_BED,
        crop: null, stage: 0, growth: 0, moisture: SOIL.initialMoisture,
        fertilizer: false, dryDays: 0, plantedDay: null })) });
    updateCalendar();
    offerQuest();
    return state;
  }
  function plant(index, crop) {
    const plot = plotAt(index);
    if (state.seasonOver || !plot || plot.crop || !validCrop(crop)
      || !CROPS[crop].seasons.includes(state.season) || state.seedInventory[crop] < 1) return false;
    state.seedInventory[crop] -= 1;
    Object.assign(plot, { crop, stage: 0, growth: 0, dryDays: 0, plantedDay: state.day });
    return true;
  }
  function water(index) {
    const plot = plotAt(index);
    if (state.seasonOver || !plot) return false;
    plot.moisture = SOIL.wateredMoisture;
    plot.dryDays = 0;
    return true;
  }
  function harvest(index) {
    const plot = plotAt(index);
    if (state.seasonOver || !plot || !plot.crop) return false;
    // The harvest tool also clears withered plants, without producing inventory.
    if (plot.stage === 5) { clearCrop(plot); return true; }
    if (plot.stage !== 4) return false;
    const crop = plot.crop;
    const bonus = CROPS[crop].bonusSeasons.includes(state.season)
      ? Math.round(CROPS[crop].sellValue * ECONOMY.seasonBonus) : 0;
    state.harvestInventory[crop] += 1;
    state.harvestValues[crop] += CROPS[crop].sellValue + bonus;
    state.totals.harvested += 1;
    state.totals.byCrop[crop] += 1;
    state.totals.seasonBonusEarned += bonus;
    pendingEvents |= EVENT_HARVEST;
    const quest = state.quest;
    if (!quest.completed && !quest.expired && quest.crop === crop && state.day <= quest.deadline) {
      quest.progress += 1;
      if (quest.progress >= quest.target) {
        quest.completed = true;
        state.coins += quest.reward;
        state.totals.coinsEarned += quest.reward;
        state.totals.questEarned += quest.reward;
        state.totals.questsCompleted += 1;
        pendingEvents |= EVENT_QUEST;
      }
    }
    clearCrop(plot);
    return true;
  }
  // Sell a crop's entire stack, or all stacks when crop is omitted. Value is fixed at harvest.
  function sellHarvest(crop) {
    if (state.seasonOver || (crop !== undefined && !validCrop(crop))) return false;
    let earned = 0;
    for (const id of crop === undefined ? CROP_IDS : [crop]) {
      earned += state.harvestValues[id];
      state.totals.sold += state.harvestInventory[id];
      state.harvestInventory[id] = 0;
      state.harvestValues[id] = 0;
    }
    if (!earned) return false;
    state.coins += earned;
    state.totals.coinsEarned += earned;
    state.totals.marketEarned += earned;
    pendingEvents |= EVENT_SELL;
    return true;
  }
  function spend(amount) {
    if (state.seasonOver || state.coins < amount) return false;
    state.coins -= amount;
    state.totals.coinsSpent += amount;
    return true;
  }
  function buySeeds(crop, quantity = 1) {
    if (!validCrop(crop) || !validQuantity(quantity) || !spend(CROPS[crop].seedPrice * quantity)) return false;
    state.seedInventory[crop] += quantity;
    return true;
  }
  // Fertilizer is applied directly to one living plot and consumed on its next wet night.
  function buyFertilizer(index) {
    const plot = plotAt(index);
    if (!plot || !plot.crop || plot.stage >= 4 || plot.fertilizer || !spend(ECONOMY.fertilizerPrice)) return false;
    plot.fertilizer = true;
    return true;
  }
  function buySprinkler(bed) {
    if (!Number.isInteger(bed) || bed < 0 || bed >= BEDS || state.sprinklers[bed]
      || !spend(ECONOMY.sprinklerPrice)) return false;
    state.sprinklers[bed] = true;
    for (const plot of state.plots) if (plot.bed === bed) water(plot.index);
    return true;
  }
  function growOvernight() {
    for (const plot of state.plots) {
      if (state.sprinklers[plot.bed]) plot.moisture = SOIL.wateredMoisture;
      if (plot.crop && plot.stage !== 5) {
        if (plot.moisture >= SOIL.growthThreshold) {
          plot.dryDays = 0;
          plot.growth = Math.min(CROPS[plot.crop].days, plot.growth + 1
            + (state.weather === 'sunny' ? WEATHER.sunnyGrowth : 0)
            + (plot.fertilizer ? ECONOMY.fertilizerGrowth : 0));
          plot.fertilizer = false;
          updateStage(plot);
        } else {
          plot.dryDays += 1;
          if (plot.dryDays >= SOIL.dryDaysToWither) {
            plot.stage = 5;
            state.totals.withered += 1;
          }
        }
      }
      const evaporation = state.season === 'Winter' ? SOIL.winterEvaporation : SOIL.dailyEvaporation;
      plot.moisture = Math.max(0, plot.moisture - evaporation
        - (state.weather === 'sunny' ? SOIL.sunnyEvaporation : 0));
    }
  }
  function chooseWeather() {
    const chances = WEATHER.chances[state.season];
    const chance = roll();
    state.weather = chance < chances.rain ? 'rain' : chance < chances.rain + chances.sunny
      ? 'sunny' : chance < chances.rain + chances.sunny + chances.pests ? 'pests' : 'clear';
    state.pestPlot = null;
    if (state.weather === 'rain') {
      for (const plot of state.plots) water(plot.index);
    } else if (state.weather === 'pests') {
      const candidates = state.plots.filter(plot => plot.crop && plot.stage !== 5);
      if (candidates.length) {
        const plot = candidates[Math.floor(roll() * candidates.length)];
        plot.growth = Math.max(0, plot.growth - WEATHER.pestGrowthLoss);
        updateStage(plot);
        state.pestPlot = plot.index;
        state.totals.pestAttacks += 1;
        pendingEvents |= EVENT_PEST;
      }
    }
    for (const plot of state.plots) if (state.sprinklers[plot.bed]) water(plot.index);
  }
  // Returns transition bits immediately; they also remain queued until the next step().
  function endDay() {
    if (state.seasonOver) return 0;
    growOvernight();
    if (state.day === YEAR_LENGTH) {
      // Last-night ripe crops count, and the final market settles unsold produce.
      for (const plot of state.plots) if (plot.stage === 4) harvest(plot.index);
      sellHarvest();
      if (!state.quest.completed) state.quest.expired = true;
      state.seasonOver = true;
      state.daysLeft = 0;
      state.totals.finalCoins = state.coins;
      pendingEvents |= EVENT_OVER;
      return pendingEvents;
    }
    const previousSeason = state.season;
    state.day += 1;
    updateCalendar();
    if (state.season !== previousSeason) {
      if (!state.quest.completed) state.quest.expired = true;
      pendingEvents |= EVENT_SEASON;
    }
    // The daily board renews completed bounties; unfinished ones last to their deadline.
    if (state.quest.completed || state.quest.expired) offerQuest();
    chooseWeather();
    return pendingEvents;
  }
  function step(dt = STEP) {
    if (Number.isFinite(dt) && dt > 0 && !state.seasonOver) state.elapsed += dt;
    const events = pendingEvents;
    pendingEvents = 0;
    return events;
  }
  reset();
  return { state, reset, plant, water, harvest, sellHarvest, buySeeds,
    buyFertilizer, buySprinkler, endDay, step };
}
