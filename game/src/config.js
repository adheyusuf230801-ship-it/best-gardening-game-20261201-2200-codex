// Verdant Days: shared rules, crop identities and visual tuning for a 20-day garden.
export const FIELD = Object.freeze({ width: 1280, height: 720 });
export const STEP = 1 / 60;
export const BEDS = 4;
export const PLOTS_PER_BED = 6;
export const PLOT_COUNT = BEDS * PLOTS_PER_BED;
export const SEASON_LENGTH = 5;
export const SEASONS = Object.freeze(['Spring', 'Summer', 'Autumn', 'Winter']);
export const YEAR_LENGTH = SEASONS.length * SEASON_LENGTH;
export const BEST_KEY = 'verdant-days.best-harvest.v1';
export const FONT = 'Georgia, serif';

export const CROPS = Object.freeze({
  sproutbean: Object.freeze({ name: 'Sproutbean', seedPrice: 3, days: 1, sellValue: 8,
    seasons: ['Spring', 'Summer', 'Autumn', 'Winter'], bonusSeasons: ['Spring'],
    color: '#b9df73', leafColor: '#43804a', shape: 'curved-pod' }),
  sunmelon: Object.freeze({ name: 'Sunmelon', seedPrice: 9, days: 3, sellValue: 28,
    seasons: ['Spring', 'Summer'], bonusSeasons: ['Summer'],
    color: '#f5bc4f', leafColor: '#488855', shape: 'striped-orb' }),
  moonberry: Object.freeze({ name: 'Moonberry', seedPrice: 15, days: 5, sellValue: 52,
    seasons: ['Spring', 'Summer', 'Autumn'], bonusSeasons: ['Autumn'],
    color: '#b69ce4', leafColor: '#567668', shape: 'berry-cluster' }),
  frostroot: Object.freeze({ name: 'Frostroot', seedPrice: 18, days: 4, sellValue: 64,
    seasons: ['Winter'], bonusSeasons: ['Winter'],
    color: '#d2edf1', leafColor: '#78a9ad', shape: 'pointed-root' }),
  emberPepper: Object.freeze({ name: 'Ember Pepper', seedPrice: 7, days: 2, sellValue: 23,
    seasons: ['Summer'], bonusSeasons: ['Summer'],
    color: '#ed7750', leafColor: '#37754a', shape: 'flame-pepper' }),
});
export const CROP_IDS = Object.freeze(Object.keys(CROPS));
export const STARTING_COINS = 45;
export const STARTING_SEEDS = Object.freeze({ sproutbean: 12, sunmelon: 5,
  moonberry: 3, frostroot: 2, emberPepper: 4 });
export const ECONOMY = Object.freeze({ seasonBonus: 0.25, fertilizerPrice: 12,
  sprinklerPrice: 65, fertilizerGrowth: 0.75, maxPurchase: 99 });
export const SOIL = Object.freeze({ initialMoisture: 0.25, wateredMoisture: 1,
  growthThreshold: 0.35, dailyEvaporation: 0.4, sunnyEvaporation: 0.15,
  winterEvaporation: 0.25, dryDaysToWither: 3 });
export const WEATHER = Object.freeze({
  chances: {
    Spring: { rain: 0.3, sunny: 0.3, pests: 0.1 },
    Summer: { rain: 0.15, sunny: 0.45, pests: 0.15 },
    Autumn: { rain: 0.35, sunny: 0.2, pests: 0.15 },
    Winter: { rain: 0.2, sunny: 0.25, pests: 0.05 },
  },
  sunnyGrowth: 0.5, pestGrowthLoss: 0.5,
});
export const QUEST = Object.freeze({ title: "Season's Bounty", minTarget: 3,
  maxTarget: 6, baseReward: 12, rewardPerCrop: 4 });
export const PALETTE = Object.freeze({ background: '#172d25', earth: '#604332',
  drySoil: '#92674a', wetSoil: '#493b30', bed: '#8a6041', leaf: '#397649',
  deepGreen: '#244c39', cream: '#fff2d5', muted: '#c4c6a2', gold: '#edc66d',
  water: '#8bceda', panel: '#293f32', spring: '#a5c987', summer: '#edcd86',
  autumn: '#d49b6a', winter: '#b5cfd0' });
