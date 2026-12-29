export function getCollectibles(quest, dispatchQuest = {}) {
  return [
    { id: 'spellbook', sceneId: 'freshman', name: '星光魔法書', kind: '魔法道具', description: '收藏好奇心，點亮新的魔法。', image: 'item-spellbook.svg', owned: !!quest.hasSpellbook },
    { id: 'badge', sceneId: 'freshman', name: '見習魔法師徽章', kind: '入學紀念', description: '第一段冒險，從這枚星光開始。', image: 'item-apprentice-badge.svg', owned: !!quest.rewardClaimed },
    { id: 'apprentice-handbook', sceneId: 'dispatch', name: '見習魔法師手冊', kind: '見習指南', description: '記錄見習魔法師的任務須知與探索筆記。', obtain: '與調度處櫃台人員說話後取得', image: 'item-apprentice-handbook.svg', owned: !!dispatchQuest.hasHandbook },
  ];
}

// UI refreshes and repeated dialogue do not create updates. Only new progress does.
export function hasHandbookUpdate(previous, next, previousDispatch = {}, nextDispatch = {}) {
  return previous.stage !== next.stage || (!previousDispatch.assigned && !!nextDispatch.assigned) || getCollectibles(next, nextDispatch).some(item =>
    item.owned && !getCollectibles(previous, previousDispatch).find(old => old.id === item.id)?.owned);
}
