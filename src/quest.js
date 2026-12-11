/** The small, immutable story state shared by the classroom and dialogue UI. */
export function createQuest() {
  return { stage: 'meet', hasSpellbook: false, rewardClaimed: false };
}

const LINE = (speaker, text) => ({ speaker, text });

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
        LINE('莉莉亞娜', '歡迎來到星霧魔法學園，鯊鯊！我是莉莉亞娜老師。'),
        LINE('鯊鯊', '老師好！我的法杖已經準備好了，第一堂課要學什麼呢？'),
        LINE('莉莉亞娜', '先完成入學報到吧。請到教室右側，向領領熊助教領取你的魔法書。'),
        LINE('莉莉亞娜', '領到書以後再回來找我，我們就可以開始第一堂魔法課了。'),
      ];
      dialogue.nextStage = 'book';
    } else if (quest.stage === 'book') {
      dialogue.lines = [
        LINE('莉莉亞娜', '領領熊助教就在右邊的研究區，帶著一本會發光的魔法書。'),
        LINE('莉莉亞娜', '靠近他，按 Q 打聲招呼吧。拿到書以後，記得回來找我！'),
      ];
    } else if (quest.stage === 'return') {
      dialogue.lines = [
        LINE('莉莉亞娜', '你回來了！看來魔法書已經選中了它的新主人。'),
        LINE('鯊鯊', '領領熊說，只要保持好奇心，就能讀懂書裡的魔法！'),
        LINE('莉莉亞娜', '說得沒錯。恭喜你完成入學第一課，這枚見習魔法師徽章送給你。'),
        LINE('莉莉亞娜', '歡迎加入星霧學園，鯊鯊。屬於你的冒險，現在才正要開始！'),
      ];
      dialogue.nextStage = 'complete';
      dialogue.reward = {
        id: 'apprentice-badge',
        title: '見習魔法師徽章',
        description: '完成入學第一課的紀念徽章。',
      };
    } else {
      dialogue.lines = [
        LINE('莉莉亞娜', '徽章很適合你，鯊鯊！今天可以先自由探索教室。'),
        LINE('莉莉亞娜', '別忘了，最厲害的魔法師，也都是從勇敢發問開始的。'),
      ];
    }
  } else if (npcId === 'bear') {
    if (quest.stage === 'meet') {
      dialogue.lines = [
        LINE('領領熊', '嗨，小小魔法師！我正在整理新生的魔法書。'),
        LINE('領領熊', '請先找左邊的莉莉亞娜老師報到，之後再來領書吧。'),
      ];
    } else if (quest.stage === 'book') {
      dialogue.lines = [
        LINE('領領熊', '你就是鯊鯊吧？老師已經替你準備好這本星光魔法書了。'),
        LINE('鯊鯊', '哇！書頁在發光，裡面的符文還會飄起來！'),
        LINE('領領熊', '它喜歡有好奇心的朋友。收好你的書，然後回去找莉莉亞娜老師吧。'),
      ];
      dialogue.nextStage = 'return';
      dialogue.reward = {
        id: 'spellbook',
        title: '星光魔法書',
        description: '屬於鯊鯊的第一本魔法書。',
      };
    } else if (quest.stage === 'return') {
      dialogue.lines = [
        LINE('領領熊', '魔法書已經在你的書包裡囉，不用再領一次。'),
        LINE('領領熊', '莉莉亞娜老師正在等你，快把這個好消息告訴她吧！'),
      ];
    } else {
      dialogue.lines = [
        LINE('領領熊', '恭喜完成入學第一課！那枚徽章閃閃發亮呢。'),
        LINE('領領熊', '有空也可以看看書架，每一本書都藏著不同的冒險。'),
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
    (quest.stage === 'book' && dialogue.npcId === 'bear' && dialogue.nextStage === 'return') ||
    (quest.stage === 'return' && dialogue.npcId === 'liliana' && dialogue.nextStage === 'complete');

  if (!validTransition) return quest;

  return {
    ...quest,
    stage: dialogue.nextStage,
    hasSpellbook: quest.hasSpellbook || dialogue.nextStage === 'return',
    rewardClaimed: quest.rewardClaimed || dialogue.nextStage === 'complete',
  };
}

export function getObjective(quest) {
  const objectives = {
    meet: { description: '向莉莉亞娜老師報到', target: 'liliana', step: 1, complete: false },
    book: { description: '向領領熊助教領取魔法書', target: 'bear', step: 2, complete: false },
    return: { description: '帶著魔法書回去找莉莉亞娜', target: 'liliana', step: 3, complete: false },
    complete: { description: '已獲得見習魔法師徽章，自由探索教室吧！', target: null, step: 3, complete: true },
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
