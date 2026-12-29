import { exitProximity } from './exit.js';

export const DISPATCH_WORLD = { width: 2700, height: 900, ground: 774, speed: 340 };
// Enter just left of the wooden door, facing into the office.
export const DISPATCH_SPAWN = 2310;
export const DISPATCH_EXIT = { x: 2580, range: 155, arrowY: 430, promptY: 480 };
export function canLeaveDispatch(playerX) { return exitProximity(playerX, true, DISPATCH_EXIT).near; }
// The receptionist sits behind the desk; her lower torso is occluded by it.
export const DISPATCH_RECEPTION = {
  x: 550,
  // Pixel row 420 is the actual wooden desk edge in the 2172 x 724 art.
  // Starting the foreground at row 395 also copied the green chair over her.
  counterTop: 420 / 724 * DISPATCH_WORLD.height,
  seatY: 566,
  foreground: { x: 0, y: 420, width: 720, height: 304 },
  clearTop: 270, clearWidth: 340,
};
export const RECEPTIONIST = { id: 'majun', name: '瑪均', role: '調度處接待員', x: DISPATCH_RECEPTION.x, height: 300, bubbleY: 237 };

export function createDispatchQuest() { return { assigned: false, hasHandbook: false }; }

export function restoreDispatchQuest(value, classroomQuest) {
  if (classroomQuest.stage !== 'complete' || value?.assigned !== true) return createDispatchQuest();
  return { assigned: true, hasHandbook: value.hasHandbook === true };
}

// Re-entering the office does not reassign the task or grant its reward.
export function assignDispatchQuest(state) {
  return state.assigned ? state : { ...state, assigned: true };
}

export function getDispatchChecklist(state) {
  return state.assigned ? [{ title: '跟櫃台人員說話', description: '取得見習魔法師手冊', done: state.hasHandbook }] : [];
}

export function getReceptionDialogue(state) {
  const dialogue = { id: `majun-${state.hasHandbook ? 'return' : 'welcome'}`, npcId: 'majun', assignedSnapshot: state.assigned, ownedSnapshot: state.hasHandbook };
  if (!state.assigned) return { ...dialogue, lines: [{ speaker: '瑪均', text: '歡迎來到魔法師調度處，先完成新生報到再來找我吧。' }] };
  if (state.hasHandbook) return { ...dialogue, lines: [{ speaker: '瑪均', text: '見習魔法師手冊已經交給你囉，鯊鯊。按 W 打開課堂手冊，就能查看收藏與任務。' }] };
  return {
    ...dialogue,
    lines: [
      { speaker: '瑪均', text: '你好，鯊鯊！我是調度處的接待員瑪均，歡迎來報到。' },
      { speaker: '鯊鯊', text: '你好！我完成入學報到了，接下來需要準備什麼呢？' },
      { speaker: '瑪均', text: '這本見習魔法師手冊交給你，裡面可以記錄任務須知與探索筆記。' },
      { speaker: '瑪均', text: '好好收著吧！按 W 查看課堂手冊的收藏欄，出發前也記得確認任務唷。' },
    ],
    reward: { id: 'apprentice-handbook', title: '見習魔法師手冊' },
  };
}

/** Only a fully read, still-current reception conversation can claim the book. */
export function completeReceptionDialogue(state, dialogue) {
  if (!state.assigned || state.hasHandbook || dialogue?.npcId !== 'majun'
    || dialogue.assignedSnapshot !== state.assigned || dialogue.ownedSnapshot !== state.hasHandbook
    || dialogue.reward?.id !== 'apprentice-handbook') return state;
  return { ...state, hasHandbook: true };
}
