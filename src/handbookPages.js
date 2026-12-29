import { CAMPUS_LOCATIONS } from './campus.js';
import { getChecklist, getObjective } from './quest.js';
import { getDispatchChecklist } from './dispatch.js';
import { getCollectibles } from './handbook.js';

// The map is the single source of scene names and tab order. Viewing a page is
// read-only: the reception task can be previewed without assigning it in-game.
export function getHandbookPage(sceneId, quest, dispatchQuest = {}) {
  const location = CAMPUS_LOCATIONS.find(location => location.id === sceneId);
  if (!location) return null;
  let steps = [];
  if (sceneId === 'freshman') {
    const objective = getObjective(quest);
    steps = getChecklist(quest).map((step, index) => ({
      ...step, current: !step.done && index === objective.step - 1,
    }));
  } else if (sceneId === 'dispatch') {
    steps = getDispatchChecklist({ ...dispatchQuest, assigned: true }).map(step => ({
      ...step, current: !!dispatchQuest.assigned && !step.done,
    }));
  }
  return {
    id: location.id, name: location.name, steps,
    collectibles: getCollectibles(quest, dispatchQuest).filter(item => item.sceneId === sceneId),
  };
}

export function getHandbookOpeningScene(room, selectedCampusId) {
  if (room === 'classroom') return 'freshman';
  if (room === 'dispatch') return 'dispatch';
  return CAMPUS_LOCATIONS.some(location => location.id === selectedCampusId) ? selectedCampusId : 'freshman';
}
