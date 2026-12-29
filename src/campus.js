export const CAMPUS_LOCATIONS = [
  { id: 'freshman', name: '新生教室', x: 17, y: 53, description: '回到最初的教室，和莉莉亞娜、領領熊聊聊。' },
  { id: 'sage', name: '首席賢者塔樓', x: 29, y: 21, description: '高塔的水晶，收藏著學園最古老的智慧。' },
  { id: 'guild', name: '魔導師互助公會', x: 73, y: 22, description: '魔導師相互交流、分享經驗的集會之所。' },
  { id: 'dispatch', name: '魔法師調度處', x: 82, y: 53, description: '準備下一段旅程，前往魔法師的任務調度中心。' },
  { id: 'observatory', name: '星象運算室', x: 48, y: 54, description: '追尋星軌與符文之間的奧祕。' },
];

export function getCampusDestination(id) {
  if (id === 'freshman') return 'classroom';
  if (id === 'dispatch') return 'dispatch';
  return null;
}

export function isLocationOpen(id) { return getCampusDestination(id) !== null; }

export function navigateCampus(currentId, direction) {
  const current = CAMPUS_LOCATIONS.find(location => location.id === currentId) ?? CAMPUS_LOCATIONS[3];
  const vector = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[direction];
  if (!vector) return current.id;
  const ranked = CAMPUS_LOCATIONS.filter(location => location.id !== current.id).map(location => {
    const dx = location.x - current.x;
    const dy = location.y - current.y;
    const along = dx * vector[0] + dy * vector[1];
    const across = Math.abs(dx * vector[1] - dy * vector[0]);
    return { location, along, score: Math.hypot(dx, dy) + across * 1.6 };
  }).filter(entry => entry.along > 0).sort((a, b) => a.score - b.score);
  return ranked[0]?.location.id ?? current.id;
}

export function restoreCampusLocation(saved, quest) {
  if (quest.stage !== 'complete') return 'classroom';
  return ['campus', 'dispatch'].includes(saved?.location) ? saved.location : 'classroom';
}
