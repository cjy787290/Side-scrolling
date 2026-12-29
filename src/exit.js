// The wooden door at the far left of the supplied classroom background.
export const CLASSROOM_EXIT = { x: 250, range: 155, arrowY: 400, promptY: 490 };

export function isExitUnlocked(quest) {
  return ['exit', 'complete'].includes(quest.stage);
}

export function canLeaveClassroom(quest, playerX) {
  return exitProximity(playerX, isExitUnlocked(quest)).near;
}

export function exitProximity(playerX, unlocked, door = CLASSROOM_EXIT) {
  const distance = Math.abs(playerX - door.x);
  return {
    near: !!unlocked && Number.isFinite(distance) && distance <= door.range,
    direction: Number.isFinite(playerX) ? Math.sign(door.x - playerX) : 0,
  };
}

/** Reaching the door completes only the final step; it never skips either NPC. */
export function arriveAtExit(quest, playerX) {
  if (quest.stage !== 'exit' || !exitProximity(playerX, true).near) return quest;
  return { ...quest, stage: 'complete' };
}
