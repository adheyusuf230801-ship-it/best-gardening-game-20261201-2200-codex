// One-shot actions accumulate until consumed; every pointer press has its own queue entry.
import { FIELD, CROP_IDS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_END_DAY = 1 << 2;
export const ACTION_SELL = 1 << 3;
export const ACTION_RESTART = 1 << 4;
export const ACTION_MUTE = 1 << 5;
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';
export const TOOL_PLANT = 'plant';
export const TOOL_FERTILIZER = 'fertilizer';

export function createInput(canvas) {
  const mouse = { x: -100, y: -100 };
  let clicks = [];
  let actions = 0;
  let tool = TOOL_PLANT;
  let selectedSeed = CROP_IDS[0];
  function locate(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    if (scale <= 0) return;
    mouse.x = (event.clientX - rect.left - (rect.width - FIELD.width * scale) / 2) / scale;
    mouse.y = (event.clientY - rect.top - (rect.height - FIELD.height * scale) / 2) / scale;
  }
  function selectTool(next) {
    if ([TOOL_PLANT, TOOL_WATER, TOOL_HARVEST, TOOL_FERTILIZER].includes(next)) tool = next;
  }
  function selectSeed(next) {
    if (CROP_IDS.includes(next)) { selectedSeed = next; tool = TOOL_PLANT; }
  }
  canvas.addEventListener('pointermove', locate);
  canvas.addEventListener('pointerleave', () => { mouse.x = mouse.y = -100; });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    locate(event);
    clicks.push({ x: mouse.x, y: mouse.y });
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  window.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName)) return;
    const code = event.code;
    const seedIndex = /^Digit[1-5]$/.test(code) ? Number(code.slice(-1)) - 1 : -1;
    const flag = { KeyE: ACTION_END_DAY, Enter: ACTION_CONFIRM | ACTION_END_DAY,
      Space: ACTION_CONFIRM | ACTION_END_DAY, KeyS: ACTION_SELL, KeyR: ACTION_RESTART,
      KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE, KeyM: ACTION_MUTE }[code];
    const nextTool = { KeyW: TOOL_WATER, KeyH: TOOL_HARVEST, KeyF: TOOL_FERTILIZER }[code];
    if (seedIndex < 0 && !flag && !nextTool) return;
    event.preventDefault();
    if (event.repeat) return;
    if (seedIndex >= 0) selectSeed(CROP_IDS[seedIndex]);
    else if (nextTool) selectTool(nextTool);
    else actions |= flag;
  });
  return {
    mouse,
    get tool() { return tool; }, set tool(value) { selectTool(value); },
    get selectedTool() { return tool; }, set selectedTool(value) { selectTool(value); },
    get selectedSeed() { return selectedSeed; }, set selectedSeed(value) { selectSeed(value); },
    selectTool, setTool: selectTool, selectSeed, setSelectedSeed: selectSeed,
    takeClicks() { const taken = clicks; clicks = []; return taken; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}
