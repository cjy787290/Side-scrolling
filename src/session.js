import { createQuest, restoreQuest } from './quest.js';

// Opening the game always prepares a new lesson. Saved progress is opt-in.
export function createPlaySession(saved, resume = false) {
  if (!resume || !saved?.quest) return { quest: createQuest(), x: 480 };
  return {
    quest: restoreQuest(saved.quest, Number(saved.version) || 1),
    x: Number.isFinite(saved.x) ? Math.max(160, Math.min(3100, saved.x)) : 480,
  };
}
