import './style.css';
import './campus.css';
import { createGame, WORLD, NPCS } from './game.js';
import { createQuest, restoreQuest, getDialogue, completeDialogue, getObjective } from './quest.js';
import { CLASSROOM_EXIT, isExitUnlocked, arriveAtExit, canLeaveClassroom } from './exit.js';
import { createPlaySession } from './session.js';
import { hasHandbookUpdate } from './handbook.js';
import { getHandbookPage, getHandbookOpeningScene } from './handbookPages.js';
import { MagicAudio } from './audio.js';
import { assetUrl } from './assets.js';
import { createCampusUI } from './CampusUI.js';
import { CAMPUS_LOCATIONS, getCampusDestination, restoreCampusLocation } from './campus.js';
import { DISPATCH_WORLD, DISPATCH_SPAWN, DISPATCH_EXIT, canLeaveDispatch, createDispatchQuest, restoreDispatchQuest, assignDispatchQuest, getReceptionDialogue, completeReceptionDialogue } from './dispatch.js';

const iconPaths = {
  star: '<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/>',
  book: '<path d="M12 5v15m0-15C8 2 3 3 2 4v15c3-2 7-1 10 1m0-15c4-3 9-2 10-1v15c-3-2-7-1-10 1"/>',
  sound: '<path d="M11 4 5 9H2v6h3l6 5V4Zm5 4a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M11 4 5 9H2v6h3l6 5V4Zm6 5 5 6m0-6-5 6"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2 6-6 2 2-6Z"/>',
  door: '<path d="M5 21V5a7 7 0 0 1 14 0v16M3 21h18M9 12h1"/>',
  bag: '<path d="M5 7h14l2 14H3L5 7Zm3 0V5a4 4 0 0 1 8 0v2"/>',
  reset: '<path d="M3 9a9 9 0 1 1 1 9M3 3v6h6"/>',
  arrow: '<path d="M20 12H4m7-7-7 7 7 7"/>',
};
function icon(name, cls = '') {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.star}</svg>`;
}

document.querySelector('#app').innerHTML = `
  <main id="academy" aria-label="星霧魔法學園遊戲">
    <div id="game-canvas" aria-label="使用 A、D 或左右方向鍵移動，靠近人物後按 Q 對話"></div>
    <div class="scene-shade" aria-hidden="true"></div>
    <header class="topbar">
      <div class="brand"><span class="academy-seal">${icon('star')}</span><div><h1>星霧魔法學園</h1><span>STARMIST ACADEMY</span></div></div>
      <div class="room-label"><span class="tiny-star">✦</span><span id="room-name">新生教室</span><span class="tiny-star">✦</span></div>
      <nav class="toolbar" aria-label="遊戲工具">
        <button id="sound-button" class="icon-button" aria-label="開啟音效（M）" title="開啟音效（M）">${icon('mute')}</button>
        <button id="fullscreen-button" class="icon-button" aria-label="全螢幕（F）" title="全螢幕（F）">${icon('expand')}</button>
        <div class="journal-tool"><button id="journal-button" class="journal-button" title="課堂手冊（W）">${icon('book')}<span>課堂手冊</span><kbd>W</kbd><i id="journal-dot" class="journal-dot" hidden aria-hidden="true"></i></button><button id="journal-notice" class="journal-notice" hidden>${icon('star')}<span>查看完成任務或道具</span></button></div>
      </nav>
    </header>

    <aside class="quest-card" aria-label="目前任務">
      <div class="quest-eyebrow"><span>新生任務</span><span id="quest-count">01 / 03</span></div>
      <div class="quest-title">${icon('star')}<h2>入學第一課</h2></div>
      <p id="objective-text">向資深夥伴莉莉亞娜報到</p>
      <div class="quest-progress" aria-hidden="true"><span></span><span></span><span></span></div>
      <div id="quest-direction" class="quest-direction">${icon('compass')}<span>資深夥伴在教室中央等你</span></div>
    </aside>
    <div class="chapter-caption" aria-hidden="true"><span>CHAPTER I</span><span>每一段魔法，都從好奇開始。</span></div>

    <button id="interact-bubble" class="interact-bubble" hidden><kbd>Q</kbd><span>與莉莉亞娜交談</span><span class="bubble-point"></span></button>
    <button id="exit-prompt" class="exit-prompt" aria-label="按Q離開" hidden>${icon('door')}<span>按Q離開</span></button>
    <div id="exit-guide" class="exit-guide" role="status" hidden><span class="system-label">系統提示</span><div>${icon('arrow', 'guide-arrow')}<strong>到教室門口吧</strong></div><p>沿著箭頭，前往教室左側的木門。</p></div>

    <footer class="bottom-hud">
      <div class="keyboard-help"><div><kbd>A</kbd><kbd>D</kbd><span>移動</span></div><span class="help-divider"></span><div><kbd>Q</kbd><span>對話</span></div><span class="help-secondary">也可點地面移動</span></div>
      <div class="classroom-map" aria-label="教室位置導覽"><div class="map-track"><div id="map-viewport"></div><span id="map-door" title="教室門口" hidden></span><span id="map-player" title="鯊鯊目前位置"></span></div><div class="map-stops"><span>${icon('door')}入口</span><span>${icon('star')}授課區</span><span>${icon('book')}研究區</span></div></div>
      <div class="player-tools"><div class="player-card"><div class="player-avatar"><img src="${assetUrl('shark.png')}" alt="" /></div><div><strong>鯊鯊</strong><span id="player-title">見習魔法學徒</span></div><span class="player-star">✦</span></div></div>
    </footer>

    <div class="touch-controls" aria-label="觸控操作"><div><button data-move="-1" aria-label="向左移動">◀</button><button data-move="1" aria-label="向右移動">▶</button></div><button id="touch-interact" aria-label="對話">Q</button></div>

    <section id="dialogue-panel" class="dialogue-panel" role="dialog" aria-label="人物對話" hidden>
      <div class="dialogue-portrait"><div class="portrait-halo"></div><img id="speaker-image" src="${assetUrl('liliana.png')}" alt="" /></div>
      <div class="dialogue-body"><div class="dialogue-heading"><div><span id="speaker-role">資深夥伴</span><h2 id="speaker-name">莉莉亞娜</h2></div><span id="dialogue-counter">1 / 4</span><button id="close-dialogue" class="icon-button" aria-label="關閉對話（Esc）">${icon('close')}</button></div><p id="dialogue-text" aria-live="polite"></p><div class="dialogue-footer"><span>Esc 暫別</span><button id="next-dialogue"><span id="next-label">繼續</span><kbd>Q</kbd></button></div></div>
    </section>

    <div id="toast" class="toast" role="status" hidden>${icon('star')}<span></span></div>

    <dialog id="intro" class="intro-modal" aria-labelledby="intro-title">
      <div class="intro-ornament" aria-hidden="true">✧ <span>✦</span> ✧</div><p class="eyebrow">CHAPTER I · 入學日</p><h2 id="intro-title">鯊鯊，歡迎入學！</h2><p class="intro-copy">陽光落進教室，魔法書正輕輕翻頁。<br>認識新的朋友，開始你的第一堂魔法課。</p>
      <div class="intro-characters" aria-hidden="true"><img src="${assetUrl('liliana.png')}" alt=""/><img src="${assetUrl('shark.png')}" alt=""/><img src="${assetUrl('bear.png')}" alt=""/></div>
      <button id="start-button" class="primary-button" disabled>${icon('star')}<span>正在準備教室…</span></button><button id="resume-button" class="resume-button" hidden disabled>繼續上次冒險</button><p id="loading-label" class="loading-label">點亮水晶燈 0%</p><div class="intro-keys"><span><kbd>A</kbd><kbd>D</kbd> 左右移動</span><span><kbd>Q</kbd> 與角色交談</span></div>
    </dialog>

    <dialog id="journal" class="journal-modal" aria-labelledby="journal-title">
      <div class="journal-heading"><span class="eyebrow">STUDENT HANDBOOK</span><button id="close-journal" class="icon-button" aria-label="關閉手冊">${icon('close')}</button></div>
      <h2 id="journal-title">鯊鯊的課堂手冊</h2><p class="journal-subtitle">把每一次小小的好奇，寫進新的冒險。</p>
      <div id="journal-tabs" class="journal-tabs" role="tablist" aria-label="校區場景">${CAMPUS_LOCATIONS.map(location => `<button type="button" id="journal-tab-${location.id}" role="tab" aria-selected="${location.id === 'freshman'}" aria-controls="journal-panel" tabindex="${location.id === 'freshman' ? '0' : '-1'}" data-journal-scene="${location.id}">${location.name}</button>`).join('')}</div>
      <section id="journal-panel" class="journal-panel" role="tabpanel" aria-labelledby="journal-tab-freshman" tabindex="0">
        <div class="journal-page-heading"><h3 id="journal-scene-name">新生教室</h3><span id="journal-task-count"></span></div>
        <ol class="journal-steps"></ol>
        <div class="inventory-heading">${icon('bag')}<span>我的收藏</span><span id="inventory-count" class="inventory-count"></span></div>
        <div id="inventory" class="inventory" aria-label="收藏道具"></div>
      </section>
      <div class="journal-controls"><span>A / D 移動 · Q / Enter 對話<br>W 手冊 · Esc 關閉 · M 音效 · F 全螢幕</span><button id="reset-button">${icon('reset')}重新入學</button></div>
    </dialog>
  </main>`;

const $ = (selector) => document.querySelector(selector);
const STORAGE_KEY = 'starmist-academy-v1';
// Development-only, isolated starting points for checking the actual game UI.
// These fixtures never read or write the player's save, and are removed by Vite.
const qaFixtures = import.meta.env.DEV ? {
  'early-bear': { quest: createQuest(), x: 2580 },
  partner: { quest: createQuest(), x: 1280 },
  'hat-idle': { quest: createQuest(), x: 900 },
  'registered-bear': { quest: restoreQuest({ stage: 'book' }), x: 2580 },
  guide: { quest: restoreQuest({ stage: 'exit' }), x: 600 },
  door: { quest: restoreQuest({ stage: 'exit' }), x: 330 },
  dispatch: { quest: restoreQuest({ stage: 'complete' }), x: DISPATCH_SPAWN, location: 'dispatch' },
  reception: { quest: restoreQuest({ stage: 'complete' }), x: 700, location: 'dispatch' },
} : null;
const qaKey = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('qa') : null;
const qaFixture = qaFixtures && Object.hasOwn(qaFixtures, qaKey) ? qaFixtures[qaKey] : null;
// Visible, development-only observation of the actual animation, never a control.
const qaStatus = import.meta.env.DEV && qaFixture ? document.createElement('output') : null;
if (qaStatus) {
  qaStatus.id = 'qa-animation-status';
  qaStatus.style.cssText = 'position:absolute;bottom:5px;left:10px;z-index:30;padding:4px 8px;background:#172333e8;color:#e8e0c9;font-size:11px;pointer-events:none';
  $('#academy').append(qaStatus);
}
const qaSavedFixture = import.meta.env.DEV && qaKey === 'saved-exit'
  ? { version: 2, quest: restoreQuest({ stage: 'exit' }), x: 600 } : null;
function loadSave() {
  if (qaSavedFixture) return qaSavedFixture;
  if (qaFixture) return null;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.quest) return saved;
  } catch { /* A storage restriction never prevents playing. */ }
  return null;
}
const saved = loadSave();
const initialSession = qaFixture ? createPlaySession({ version: 2, ...qaFixture }, true) : createPlaySession(saved);
let quest = initialSession.quest;
let dispatchQuest = createDispatchQuest();
let playing = false;
let loaded = false;
let conversation = null;
let lineIndex = 0;
let typeStart = 0;
let typeFinished = false;
let shownCharacters = -1;
let forceFullLine = false;
let nearby = null;
let playerX = initialSession.x;
let lastSave = 0;
let toastTimer;
let exitGuideTimer;
let lastBubbleName = '';
let journalUnread = false;
let journalSceneId = 'freshman';
let currentLocation = 'classroom';
let roomPaused = false;
const touchDirections = new Set();
const audio = new MagicAudio();
const intro = $('#intro');
const journal = $('#journal');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const campus = createCampusUI({
  parent: $('#academy'), assetUrl,
  onEnter: (id) => {
    const destination = getCampusDestination(id);
    if (!destination) return;
    setLocation(destination, { x: destination === 'classroom' ? 480 : DISPATCH_SPAWN });
  },
  onReturn: () => { if (!conversation) setLocation('campus'); },
  onSelect: () => save(),
});

function save() {
  if (qaFixture || qaSavedFixture || !playing) return;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 3, quest, dispatchQuest, x: playerX, journalUnread, location: currentLocation, selectedLocation: campus.selectedId })); } catch { /* optional persistence */ }
}
function setLocation(next, { x } = {}) {
  currentLocation = next;
  if (next !== 'campus' && (scene.room !== next || Number.isFinite(x))) {
    playerX = Number.isFinite(x) ? x : next === 'dispatch' ? DISPATCH_SPAWN : 480;
    scene.setRoom(next, playerX);
  }
  if (next === 'dispatch') {
    const previous = dispatchQuest;
    dispatchQuest = assignDispatchQuest(dispatchQuest);
    if (dispatchQuest !== previous) {
      journalUnread = true;
      notify('新任務：跟櫃台人員說話。按 W 查看課堂手冊。');
    }
  }
  touchDirections.clear();
  nearby = null;
  hideExitGuide();
  $('#interact-bubble').hidden = true;
  $('#exit-prompt').hidden = true;
  $('#academy').classList.toggle('is-campus', next === 'campus');
  $('#academy').classList.toggle('is-dispatch', next === 'dispatch');
  $('#room-name').textContent = { classroom: '新生教室', campus: '校區地圖', dispatch: '魔法師調度處' }[next];
  campus.show(next);
  // Scene changes are queued by Phaser. Track the requested state so quick
  // map/office transitions cannot queue a second pause before the first runs.
  if (next !== 'campus' && roomPaused) {
    scene.scene.resume();
    roomPaused = false;
  } else if (next === 'campus' && !roomPaused) {
    scene.scene.pause();
    roomPaused = true;
  }
  $('.classroom-map').setAttribute('aria-label', next === 'dispatch' ? '調度處位置導覽' : '教室位置導覽');
  $('.map-stops').innerHTML = next === 'dispatch'
    ? `<span>${icon('star')}櫃台</span><span>${icon('book')}藏書區</span><span>${icon('door')}出口</span>`
    : `<span>${icon('door')}入口</span><span>${icon('star')}授課區</span><span>${icon('book')}研究區</span>`;
  refreshQuest();
  renderJournalNotice();
  save();
}
function leaveRoom() {
  if (!playing || intro.open || journal.open || conversation || currentLocation === 'campus') return false;
  if (currentLocation === 'dispatch') {
    if (!canLeaveDispatch(playerX)) return false;
  } else {
    if (!canLeaveClassroom(quest, playerX)) return false;
    const previous = quest;
    quest = arriveAtExit(quest, playerX);
    recordQuestUpdate(previous);
    refreshQuest();
  }
  audio.play('tap');
  setLocation('campus');
  return true;
}
function renderJournalNotice() {
  const unread = playing && journalUnread;
  $('#journal-notice').hidden = !unread || !!conversation || journal.open;
  $('#journal-dot').hidden = !unread;
  $('#journal-button').classList.toggle('has-update', unread);
  $('#journal-button').setAttribute('aria-label', unread ? '課堂手冊，有新的任務或道具（W）' : '課堂手冊（W）');
}
function recordQuestUpdate(previous, previousDispatch = dispatchQuest) {
  if (hasHandbookUpdate(previous, quest, previousDispatch, dispatchQuest)) journalUnread = true;
  renderJournalNotice();
}
function notify(message) {
  clearTimeout(toastTimer);
  $('#toast span').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3800);
}
function hideExitGuide() {
  clearTimeout(exitGuideTimer);
  $('#exit-guide').hidden = true;
}
function showExitGuide() {
  if (quest.stage !== 'exit') return;
  clearTimeout(exitGuideTimer);
  $('#exit-guide').hidden = false;
  exitGuideTimer = setTimeout(hideExitGuide, 6500);
}
function refreshQuest() {
  const objective = getObjective(quest);
  const dispatch = currentLocation === 'dispatch';
  $('.quest-title h2').textContent = dispatch ? '跟櫃台人員說話' : '入學第一課';
  $('.quest-eyebrow>span:first-child').textContent = dispatch ? '調度處任務' : '新生任務';
  $('#objective-text').textContent = dispatch ? '取得見習魔法師手冊' : objective.description;
  $('#quest-count').textContent = dispatch ? `${dispatchQuest.hasHandbook ? '01' : '00'} / 01` : `${String(objective.step).padStart(2, '0')} / 03`;
  $('.quest-card').classList.toggle('completed', dispatch ? dispatchQuest.hasHandbook : objective.complete);
  $('#quest-direction span').textContent = dispatch ? (dispatchQuest.hasHandbook ? '已領取手冊 · 準備出發吧' : '到左側櫃台找瑪均報到') : {
    meet: '資深夥伴在教室中央等你', book: '前往右側，找班導領領熊', exit: '往左走，到教室門口吧', complete: '已抵達門口，準備出發吧',
  }[quest.stage];
  $('.quest-direction .icon').outerHTML = icon(dispatch ? (dispatchQuest.hasHandbook ? 'check' : 'compass') : objective.complete ? 'check' : quest.stage === 'exit' ? 'arrow' : 'compass');
  $('#map-door').hidden = !dispatch && !isExitUnlocked(quest);
  $('#map-door').style.left = `${dispatch ? DISPATCH_EXIT.x / DISPATCH_WORLD.width * 100 : CLASSROOM_EXIT.x / WORLD.width * 100}%`;
  document.querySelectorAll('.quest-progress span').forEach((el, index) => {
    el.hidden = dispatch && index > 0;
    el.classList.toggle('done', dispatch ? dispatchQuest.hasHandbook : objective.complete || index < objective.step - 1);
  });
  $('#player-title').textContent = quest.rewardClaimed ? '見習魔法師' : '見習魔法學徒';
  renderJournalPage();
}

function renderJournalPage() {
  const { name, steps, collectibles } = getHandbookPage(journalSceneId, quest, dispatchQuest);
  for (const tab of $('#journal-tabs').querySelectorAll('[role="tab"]')) {
    const selected = tab.dataset.journalScene === journalSceneId;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  }
  $('#journal-panel').setAttribute('aria-labelledby', `journal-tab-${journalSceneId}`);
  // Future scenes deliberately have an empty page, while all five tabs remain usable.
  const empty = !steps.length && !collectibles.length;
  $('#journal-panel').classList.toggle('is-empty', empty);
  $('.journal-page-heading').hidden = empty;
  $('.journal-steps').hidden = empty;
  $('.inventory-heading').hidden = empty;
  $('#inventory').hidden = empty;
  $('#journal-scene-name').textContent = name;
  $('#journal-task-count').textContent = `任務 ${steps.filter(step => step.done).length} / ${steps.length}`;
  $('.journal-steps').innerHTML = steps.map((step, index) =>
    `<li data-step="${index + 1}" class="${step.done ? 'done' : ''} ${step.current ? 'current' : ''}" ${step.current ? 'aria-current="step"' : ''}><span class="step-seal" aria-label="${step.done ? '已完成' : '尚未完成'}">${icon('check')}</span><div><strong>${step.title}</strong><p>${step.description}</p></div></li>`
  ).join('');
  $('#inventory-count').textContent = `${collectibles.filter(item => item.owned).length} / ${collectibles.length}`;
  $('#inventory').innerHTML = collectibles.map(item => `<article class="collectible-card ${item.owned ? 'owned' : 'locked'}" aria-label="${item.name}，${item.owned ? '已收藏' : '尚未獲得'}"><div class="collectible-top"><span>${item.kind}</span><span class="collectible-status">${item.owned ? `${icon('check')}已收藏` : '尚未獲得'}</span></div><div class="collectible-art"><img src="${assetUrl(item.image)}" alt="${item.name}圖示" /></div><h3>${item.name}</h3><p>${item.owned ? item.description : item.obtain || '完成入學報到後獲得'}</p></article>`).join('');
}

function showLine() {
  const line = conversation.lines[lineIndex];
  const id = { '鯊鯊': 'shark', '莉莉亞娜': 'liliana', '領領熊': 'bear', '瑪均': 'majun' }[line.speaker];
  $('#speaker-image').src = assetUrl(id === 'majun' ? 'majun-reception.png' : `${id}.png`);
  $('#speaker-image').className = `speaker-${id}`;
  $('#speaker-name').textContent = line.speaker;
  $('#speaker-role').textContent = { shark: '新生魔法學徒', liliana: '資深夥伴', bear: '班導', majun: '調度處接待員' }[id];
  $('#dialogue-counter').textContent = `${lineIndex + 1} / ${conversation.lines.length}`;
  $('#next-label').textContent = lineIndex === conversation.lines.length - 1 ? '結束對話' : '繼續';
  typeStart = performance.now();
  shownCharacters = -1;
  forceFullLine = reducedMotion;
  typeFinished = false;
  $('#dialogue-text').textContent = '';
  audio.play('dialogue');
}

function openDialogue() {
  if (!playing || currentLocation === 'campus' || intro.open || journal.open || !nearby || conversation) return;
  conversation = currentLocation === 'dispatch' ? getReceptionDialogue(dispatchQuest) : getDialogue(nearby.id, quest);
  lineIndex = 0;
  touchDirections.clear();
  $('#dialogue-panel').hidden = false;
  $('#academy').classList.add('in-dialogue');
  $('#interact-bubble').hidden = true;
  showLine();
  renderJournalNotice();
  $('#next-dialogue').focus({ preventScroll: true });
}
function closeDialogue(commit = false) {
  if (!conversation) return;
  let guideAfterDialogue = false;
  if (commit && conversation.npcId === 'majun') {
    const previous = dispatchQuest;
    dispatchQuest = completeReceptionDialogue(dispatchQuest, conversation);
    if (previous !== dispatchQuest) {
      recordQuestUpdate(quest, previous);
      refreshQuest();
      save();
      audio.play('reward');
      scene.celebrate();
      notify('獲得 見習魔法師手冊');
    }
  } else if (commit) {
    const nextQuest = completeDialogue(quest, conversation);
    if (nextQuest !== quest) {
      const previous = quest;
      quest = nextQuest;
      recordQuestUpdate(previous);
      refreshQuest();
      save();
      if (conversation.reward) {
        audio.play('reward');
        scene.celebrate();
        notify(`獲得 ${conversation.reward.title}`);
      } else notify('報到完成！去右邊找班導領領熊吧。');
      guideAfterDialogue = quest.stage === 'exit';
    }
  }
  conversation = null;
  $('#dialogue-panel').hidden = true;
  $('#academy').classList.remove('in-dialogue');
  renderJournalNotice();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (guideAfterDialogue) showExitGuide();
}
function nextDialogue() {
  if (currentLocation === 'campus') return;
  if (!conversation && leaveRoom()) return;
  if (!conversation) return openDialogue();
  if (!typeFinished) { forceFullLine = true; updateTypewriter(); return; }
  if (lineIndex < conversation.lines.length - 1) { lineIndex++; showLine(); }
  else closeDialogue(true);
}
function updateTypewriter() {
  if (!conversation) return;
  const chars = Array.from(conversation.lines[lineIndex].text);
  const count = forceFullLine ? chars.length : Math.min(chars.length, Math.floor((performance.now() - typeStart) / 26));
  if (shownCharacters !== count) {
    $('#dialogue-text').textContent = chars.slice(0, count).join('');
    shownCharacters = count;
  }
  typeFinished = count === chars.length;
  $('#dialogue-text').classList.toggle('typing', !typeFinished);
}

function toggleJournal() {
  if (!playing || conversation) return;
  audio.play('tap');
  touchDirections.clear();
  if (journal.open) journal.close();
  else {
    journalSceneId = getHandbookOpeningScene(currentLocation, campus.selectedId);
    renderJournalPage();
    journal.showModal();
    $('#journal-panel').scrollTop = 0;
    $(`#journal-tab-${journalSceneId}`).focus({ preventScroll: true });
    journalUnread = false;
    save();
  }
  renderJournalNotice();
}
function toggleSound() {
  audio.unlock();
  audio.setMuted(!audio.muted);
  $('#sound-button').innerHTML = icon(audio.muted ? 'mute' : 'sound');
  const label = `${audio.muted ? '開啟' : '關閉'}音效（M）`;
  $('#sound-button').setAttribute('aria-label', label);
  $('#sound-button').title = label;
  if (!audio.muted) { audio.play('tap'); notify('魔法音效已開啟'); }
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else notify('此瀏覽器未提供全螢幕功能');
  } catch { notify('暫時無法開啟全螢幕，仍可繼續遊玩'); }
}
function start(resume = false) {
  if (!loaded || playing) return;
  if (!qaFixture) {
    const session = createPlaySession(saved, resume);
    quest = session.quest;
    dispatchQuest = resume ? restoreDispatchQuest(saved?.dispatchQuest, quest) : createDispatchQuest();
    playerX = session.x;
    scene.resetPlayer(playerX);
    refreshQuest();
  }
  hideExitGuide();
  playing = true;
  journalUnread = resume ? saved?.journalUnread === true : true;
  intro.close();
  campus.select(resume ? saved?.selectedLocation : 'dispatch');
  const startLocation = qaFixture?.location || (resume ? restoreCampusLocation(saved, quest) : 'classroom');
  setLocation(startLocation, startLocation === 'dispatch' ? { x: qaFixture?.x ?? (resume && saved?.version >= 3 ? playerX : DISPATCH_SPAWN) } : {});
  renderJournalNotice();
  document.body.classList.add('playing');
  audio.unlock();
  audio.play('tap');
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  save();
}

refreshQuest();
intro.showModal();
const { game, scene } = createGame({
  initialX: initialSession.x, reducedMotion,
  getState: () => ({ locked: !playing || currentLocation === 'campus' || !!conversation || journal.open, dialogue: !!conversation, dialogueNpc: conversation?.npcId || null, touchDirection: [...touchDirections].reduce((sum, n) => sum + n, 0), target: currentLocation === 'dispatch' ? (dispatchQuest.hasHandbook ? null : 'majun') : getObjective(quest).target, exitUnlocked: currentLocation === 'dispatch' || currentLocation === 'classroom' && isExitUnlocked(quest) }),
  onProgress: (progress) => { $('#loading-label').textContent = `點亮水晶燈 ${Math.round(progress * 100)}%`; },
  onError: (key) => { $('#loading-label').textContent = `素材 ${key} 載入失敗，請重新整理頁面。`; },
  onReady: () => {
    loaded = true;
    $('#start-button').disabled = false;
    $('#start-button span').textContent = '開始第一堂課';
    $('#resume-button').hidden = !saved || !!qaFixture;
    $('#resume-button').disabled = false;
    $('#loading-label').textContent = '教室準備好了，隨時可以出發。';
  },
  onStep: () => audio.play('step'),
  onFrame: (frame) => {
    if (currentLocation === 'campus') return;
    playerX = frame.x;
    if (qaStatus) qaStatus.textContent = `${currentLocation} · x ${Math.round(frame.x)} · 動畫 ${(frame.animationTime / 1000).toFixed(1)}s · 眨眼 ${frame.blinkCount} · 閉合 ${Math.round(frame.blinkClosure * 100)}%${currentLocation === 'dispatch' ? ` · 瑪均眨眼 ${frame.receptionBlinkCount} 閉合 ${Math.round(frame.receptionClosure * 100)}% 動作 ${frame.receptionGesture}` : ` · 莉莉亞娜 ${frame.lilianaHatFrame}${frame.lilianaHatReturning ? ' 收手' : ''} 方向 ${frame.lilianaFacing} 閉合 ${Math.round(frame.lilianaClosure*100)}% 表情 ${frame.lilianaExpression}`}`;
    nearby = frame.nearest;
    const bubble = $('#interact-bubble');
    bubble.hidden = !playing || !frame.nearest || !!conversation || journal.open;
    if (!bubble.hidden) {
      bubble.style.left = `${Math.max(135, Math.min(window.innerWidth - 135, frame.bubbleX))}px`;
      bubble.style.top = `${Math.max(145, frame.bubbleY)}px`;
      if (lastBubbleName !== frame.nearest.name) {
        bubble.querySelector('span').textContent = `與${frame.nearest.name}交談`;
        lastBubbleName = frame.nearest.name;
      }
    }
    updateTypewriter();
    const exitPrompt = $('#exit-prompt');
    exitPrompt.hidden = !playing || !frame.exitNearby || !!conversation || journal.open;
    if (!exitPrompt.hidden) {
      exitPrompt.style.left = `${Math.max(120, Math.min(window.innerWidth - 120, frame.exitX))}px`;
      exitPrompt.style.top = `${frame.exitY}px`;
    }
    if (currentLocation === 'dispatch') {
      $('#map-player').style.left = `${frame.x / frame.worldWidth * 100}%`;
      $('#map-viewport').style.left = `${Math.max(0, frame.viewportStart) * 100}%`;
      $('#map-viewport').style.width = `${Math.min(1, frame.viewportWidth) * 100}%`;
      $('#touch-interact').disabled = !frame.nearest && !conversation && !canLeaveDispatch(frame.x);
      if (playing && performance.now() - lastSave > 1500) { save(); lastSave = performance.now(); }
      return;
    }
    nearby = frame.nearest;
    $('#map-player').style.left = `${frame.x / WORLD.width * 100}%`;
    $('#map-viewport').style.left = `${Math.max(0, frame.viewportStart) * 100}%`;
    $('#map-viewport').style.width = `${Math.min(1, frame.viewportWidth) * 100}%`;
    $('.guide-arrow').classList.toggle('point-right', frame.exitDirection > 0);
    if (quest.stage === 'exit') $('.quest-direction .icon').classList.toggle('point-right', frame.exitDirection > 0);
    if (!exitPrompt.hidden) {
      const arrived = arriveAtExit(quest, frame.x);
      if (arrived !== quest) {
        const previous = quest;
        quest = arrived;
        recordQuestUpdate(previous);
        hideExitGuide();
        refreshQuest();
        save();
        notify('已到達教室門口，出發到其他地方吧！');
      }
    }
    $('#touch-interact').disabled = !frame.nearest && !conversation && !canLeaveClassroom(quest, frame.x);
    updateTypewriter();
    if (playing && performance.now() - lastSave > 1500) { save(); lastSave = performance.now(); }
  },
});

$('#start-button').addEventListener('click', () => start());
$('#resume-button').addEventListener('click', () => start(true));
$('#journal-button').addEventListener('click', toggleJournal);
$('#journal-notice').addEventListener('click', toggleJournal);
$('#close-journal').addEventListener('click', () => journal.close());
$('#journal-tabs').addEventListener('click', event => {
  const tab = event.target.closest('[data-journal-scene]');
  if (!tab) return;
  journalSceneId = tab.dataset.journalScene;
  renderJournalPage();
  $('#journal-panel').scrollTop = 0;
});
$('#journal-tabs').addEventListener('keydown', event => {
  const tab = event.target.closest('[data-journal-scene]');
  if (!tab) return;
  const index = CAMPUS_LOCATIONS.findIndex(location => location.id === tab.dataset.journalScene);
  let nextIndex;
  if (event.key === 'ArrowRight') nextIndex = (index + 1) % CAMPUS_LOCATIONS.length;
  else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + CAMPUS_LOCATIONS.length) % CAMPUS_LOCATIONS.length;
  else if (event.key === 'Home') nextIndex = 0;
  else if (event.key === 'End') nextIndex = CAMPUS_LOCATIONS.length - 1;
  else return;
  event.preventDefault();
  journalSceneId = CAMPUS_LOCATIONS[nextIndex].id;
  renderJournalPage();
  $('#journal-panel').scrollTop = 0;
  $(`#journal-tab-${journalSceneId}`).focus({ preventScroll: true });
});
$('#sound-button').addEventListener('click', toggleSound);
$('#fullscreen-button').addEventListener('click', toggleFullscreen);
$('#interact-bubble').addEventListener('click', openDialogue);
$('#exit-prompt').addEventListener('click', leaveRoom);
$('#next-dialogue').addEventListener('click', nextDialogue);
$('#close-dialogue').addEventListener('click', () => closeDialogue(false));
$('#touch-interact').addEventListener('click', nextDialogue);
$('#reset-button').addEventListener('click', () => {
  hideExitGuide();
  clearTimeout(toastTimer);
  $('#toast').hidden = true;
  quest = createQuest();
  dispatchQuest = createDispatchQuest();
  journalUnread = true;
  playerX = 480;
  scene.resetPlayer();
  refreshQuest();
  save();
  journal.close();
  campus.select('dispatch');
  setLocation('classroom');
  renderJournalNotice();
  notify('新的入學日開始了，去找資深夥伴莉莉亞娜吧。');
});
intro.addEventListener('cancel', (event) => { event.preventDefault(); if (loaded) start(); });
journal.addEventListener('click', (event) => { if (event.target === journal && (event.clientX < journal.getBoundingClientRect().left || event.clientX > journal.getBoundingClientRect().right || event.clientY < journal.getBoundingClientRect().top || event.clientY > journal.getBoundingClientRect().bottom)) journal.close(); });

for (const button of document.querySelectorAll('[data-move]')) {
  const value = Number(button.dataset.move);
  button.addEventListener('pointerdown', (event) => { event.preventDefault(); button.setPointerCapture(event.pointerId); touchDirections.add(value); button.classList.add('pressed'); });
  const release = () => { touchDirections.delete(value); button.classList.remove('pressed'); };
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('lostpointercapture', release);
}
function keyHandler(event) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const code = event.code;
  if (intro.open) { if (code === 'Enter' && document.activeElement !== $('#resume-button')) { event.preventDefault(); start(); } return; }
  if (journal.open) { if (code === 'KeyW') { event.preventDefault(); journal.close(); } return; }
  if (code === 'KeyW') { event.preventDefault(); toggleJournal(); return; }
  if (currentLocation === 'campus') {
    if (code === 'Enter' && document.activeElement?.closest('.toolbar button')) return;
    const direction = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[code];
    if (direction) { event.preventDefault(); campus.navigate(direction); }
    else if (code === 'KeyQ' || code === 'Enter') { event.preventDefault(); campus.activate(); }
    else if (code === 'KeyM') { event.preventDefault(); toggleSound(); }
    else if (code === 'KeyF') { event.preventDefault(); toggleFullscreen(); }
    return;
  }
  if (currentLocation === 'dispatch') {
    if (code === 'Enter' && document.activeElement?.closest('button, a, input, select, textarea, [role="button"]')) return;
    if (code === 'KeyQ' || code === 'Enter') { event.preventDefault(); nextDialogue(); }
    else if (code === 'Escape') { event.preventDefault(); if (conversation) closeDialogue(false); else setLocation('campus'); }
    else if (code === 'KeyM') { event.preventDefault(); toggleSound(); }
    else if (code === 'KeyF') { event.preventDefault(); toggleFullscreen(); }
    return;
  }
  if (code === 'Enter' && document.activeElement?.closest('button, a, input, select, textarea, [role="button"]')) return;
  if (code === 'KeyQ' || code === 'Enter') { event.preventDefault(); nextDialogue(); }
  else if (code === 'Escape') closeDialogue(false);
  else if (code === 'KeyM') { event.preventDefault(); toggleSound(); }
  else if (code === 'KeyF') { event.preventDefault(); toggleFullscreen(); }
}
window.addEventListener('keydown', keyHandler);
const clearTouchDirections = () => touchDirections.clear();
window.addEventListener('blur', clearTouchDirections);
window.addEventListener('pagehide', save);
// A small, read-only inspection surface is useful when checking the playable build.
if (import.meta.env.DEV) window.academy = { getState: () => ({ quest: { ...quest }, playerX, nearby: nearby?.id || null, dialogue: conversation?.id || null, lineIndex, ready: loaded }), game };
if (import.meta.hot) import.meta.hot.dispose(() => { window.removeEventListener('keydown', keyHandler); window.removeEventListener('blur', clearTouchDirections); window.removeEventListener('pagehide', save); clearTimeout(toastTimer); clearTimeout(exitGuideTimer); campus.destroy(); audio.destroy(); game.destroy(true); });
