import { getDispatchChecklist } from './dispatch.js';

/** The small, immutable story state shared by the classroom and dialogue UI. */
export function createQuest() {
  return { stage: 'meet', hasSpellbook: false, rewardClaimed: false };
}

const LINE = (speaker, text) => ({ speaker, text });

/** Version 1 required a second visit to Liliana; version 2 leads to the door. */
export function restoreQuest(value, version = 2) {
  let stage = value?.stage;
  if (version < 2 && ['return', 'complete'].includes(stage)) stage = 'exit';
  if (!['meet', 'book', 'exit', 'complete'].includes(stage)) return createQuest();
  const supplied = ['exit', 'complete'].includes(stage);
  return { stage, hasSpellbook: supplied, rewardClaimed: supplied };
}

export function getChecklist(quest, dispatchQuest = {}) {
  return [
    { title: '向資深夥伴報到', description: '在教室中央找到莉莉亞娜。', done: quest.stage !== 'meet' },
    { title: '領取第一本魔法書', description: '向研究區的班導領領熊打聲招呼。', done: quest.hasSpellbook },
    { title: '出發到其他地方吧', description: '到教室左側門口，準備展開新的旅程。', done: quest.stage === 'complete' },
    ...getDispatchChecklist(dispatchQuest),
  ];
}

/** Creating a conversation never changes the quest; finish it to commit progress. */
export function getDialogue(npcId, quest) {
  const dialogue = {
    id: `${npcId}-${quest.stage}`,
    npcId,
    stageSnapshot: quest.stage,
    lines: [],
  };

  if (npcId === 'liliana') {
    if (quest.stage === 'meet') {
      dialogue.lines = [
        LINE('莉莉亞娜', '歡迎來到星霧魔法學園，鯊鯊！我是你的資深夥伴莉莉亞娜。'),
        LINE('鯊鯊', '你好！我的法杖已經準備好了，第一堂課要學什麼呢？'),
        LINE('莉莉亞娜', '先完成入學報到吧。請到教室右側，向班導領領熊領取你的魔法書。'),
        LINE('莉莉亞娜', '和班導聊過以後，就可以準備出發，探索其他地方囉！'),
      ];
      dialogue.nextStage = 'book';
    } else if (quest.stage === 'book') {
      dialogue.lines = [
        LINE('莉莉亞娜', '班導領領熊就在右邊的研究區，帶著一本會發光的魔法書。'),
        LINE('莉莉亞娜', '靠近他，按 Q 打聲招呼吧。聊完就可以前往教室門口了！'),
      ];
    } else if (quest.stage === 'exit') {
      dialogue.lines = [
        LINE('莉莉亞娜', '魔法書和徽章都準備好了，鯊鯊！'),
        LINE('莉莉亞娜', '沿著箭頭往左，到教室門口吧。屬於你的冒險，現在才正要開始！'),
      ];
    } else {
      dialogue.lines = [
        LINE('莉莉亞娜', '徽章很適合你，鯊鯊！準備好就出發到其他地方吧。'),
        LINE('莉莉亞娜', '別忘了，最厲害的魔法師，也都是從勇敢發問開始的。'),
      ];
    }
  } else if (npcId === 'bear') {
    if (quest.stage === 'meet') {
      dialogue.lines = [
        LINE('領領熊', '先去找你的資深夥伴唷~'),
      ];
    } else if (quest.stage === 'book') {
      dialogue.lines = [
        LINE('領領熊', '你就是鯊鯊吧？資深夥伴已經替你準備好這本星光魔法書了。'),
        LINE('鯊鯊', '哇！書頁在發光，裡面的符文還會飄起來！'),
        LINE('領領熊', '它喜歡有好奇心的朋友。這枚見習魔法師徽章也交給你，恭喜完成入學報到！'),
        LINE('領領熊', '收好你的書和徽章，往左到教室門口吧。準備出發到其他地方囉！'),
      ];
      dialogue.nextStage = 'exit';
      dialogue.reward = {
        id: 'spellbook',
        title: '星光魔法書與見習魔法師徽章',
        description: '屬於鯊鯊的第一本魔法書與入學紀念徽章。',
      };
    } else if (quest.stage === 'exit') {
      dialogue.lines = [
        LINE('領領熊', '魔法書已經在你的書包裡囉，不用再領一次。'),
        LINE('領領熊', '往左走，到教室門口吧。門口的漂浮箭頭會指引你。'),
      ];
    } else {
      dialogue.lines = [
        LINE('領領熊', '恭喜完成入學第一課！那枚徽章閃閃發亮呢。'),
        LINE('領領熊', '出發到其他地方吧，每一段旅程都藏著不同的冒險。'),
      ];
    }
  } else {
    throw new RangeError(`Unknown NPC: ${npcId}`);
  }

  return dialogue;
}

/** Call only after the last line has been read; closing with Esc does not call this. */
export function completeDialogue(quest, dialogue) {
  if (dialogue.stageSnapshot !== quest.stage) return quest;

  const validTransition =
    (quest.stage === 'meet' && dialogue.npcId === 'liliana' && dialogue.nextStage === 'book') ||
    (quest.stage === 'book' && dialogue.npcId === 'bear' && dialogue.nextStage === 'exit');

  if (!validTransition) return quest;

  return {
    ...quest,
    stage: dialogue.nextStage,
    hasSpellbook: quest.hasSpellbook || dialogue.nextStage === 'exit',
    rewardClaimed: quest.rewardClaimed || dialogue.nextStage === 'exit',
  };
}

export function getObjective(quest) {
  const objectives = {
    meet: { description: '向資深夥伴莉莉亞娜報到', target: 'liliana', step: 1, complete: false },
    book: { description: '向班導領領熊領取魔法書', target: 'bear', step: 2, complete: false },
    exit: { description: '到教室門口吧，出發到其他地方！', target: 'exit', step: 3, complete: false },
    complete: { description: '已到達教室門口，出發到其他地方吧！', target: null, step: 3, complete: true },
  };
  const objective = objectives[quest.stage];
  if (!objective) throw new RangeError(`Unknown quest stage: ${quest.stage}`);
  return { title: '入學第一課', ...objective };
}

/** Only one NPC is selected; equal distances use the ID so array order is irrelevant. */
export function getNearestNpc(playerX, npcs, range = 190) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const npc of npcs) {
    const distance = Math.abs(npc.x - playerX);
    if (distance > range) continue;
    if (distance < nearestDistance || (distance === nearestDistance && String(npc.id) < String(nearest.id))) {
      nearest = npc;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/** Numeric direction is -1, 0, or 1. Movement uses elapsed seconds, not frame count. */
export function movePlayer(x, direction, deltaSeconds, speed, min, max) {
  const input = Math.max(-1, Math.min(1, direction));
  const next = x + input * Math.max(0, deltaSeconds) * Math.max(0, speed);
  return Math.max(min, Math.min(max, next));
}
