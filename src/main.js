import './style.css';
import { createGame, WORLD, NPCS } from './game.js';
import { createQuest, getDialogue, completeDialogue, getObjective } from './quest.js';
import { MagicAudio } from './audio.js';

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
      <div class="room-label"><span class="tiny-star">✦</span> 初等魔法教室 <span class="tiny-star">✦</span></div>
      <nav class="toolbar" aria-label="遊戲工具">
        <button id="sound-button" class="icon-button" aria-label="開啟音效（M）" title="開啟音效（M）">${icon('mute')}</button>
        <button id="fullscreen-button" class="icon-button" aria-label="全螢幕（F）" title="全螢幕（F）">${icon('expand')}</button>
        <button id="journal-button" class="journal-button" title="課堂手冊（J）">${icon('book')}<span>課堂手冊</span><kbd>J</kbd></button>
      </nav>
    </header>

    <aside class="quest-card" aria-label="目前任務">
      <div class="quest-eyebrow"><span>新生任務</span><span id="quest-count">01 / 03</span></div>
      <div class="quest-title">${icon('star')}<h2>入學第一課</h2></div>
      <p id="objective-text">向莉莉亞娜老師報到</p>
      <div class="quest-progress" aria-hidden="true"><span></span><span></span><span></span></div>
      <div id="quest-direction" class="quest-direction">${icon('compass')}<span>老師在教室中央等你</span></div>
    </aside>
    <div class="chapter-caption" aria-hidden="true"><span>CHAPTER I</span><span>每一段魔法，都從好奇開始。</span></div>

    <button id="interact-bubble" class="interact-bubble" hidden><kbd>Q</kbd><span>與莉莉亞娜交談</span><span class="bubble-point"></span></button>

    <footer class="bottom-hud">
      <div class="keyboard-help"><div><kbd>A</kbd><kbd>D</kbd><span>移動</span></div><span class="help-divider"></span><div><kbd>Q</kbd><span>對話</span></div><span class="help-secondary">也可點地面移動</span></div>
      <div class="classroom-map" aria-label="教室位置導覽"><div class="map-track"><div id="map-viewport"></div><span id="map-player" title="鯊鯊目前位置"></span></div><div class="map-stops"><span>${icon('door')}入口</span><span>${icon('star')}授課區</span><span>${icon('book')}研究區</span></div></div>
      <div class="player-card"><div class="player-avatar"><img src="/assets/shark.png" alt="" /></div><div><strong>鯊鯊</strong><span id="player-title">見習魔法學徒</span></div><span class="player-star">✦</span></div>
    </footer>

    <div class="touch-controls" aria-label="觸控操作"><div><button data-move="-1" aria-label="向左移動">◀</button><button data-move="1" aria-label="向右移動">▶</button></div><button id="touch-interact" aria-label="對話">Q</button></div>

    <section id="dialogue-panel" class="dialogue-panel" role="dialog" aria-label="人物對話" hidden>
      <div class="dialogue-portrait"><div class="portrait-halo"></div><img id="speaker-image" src="/assets/liliana.png" alt="" /></div>
      <div class="dialogue-body"><div class="dialogue-heading"><div><span id="speaker-role">魔法導師</span><h2 id="speaker-name">莉莉亞娜</h2></div><span id="dialogue-counter">1 / 4</span><button id="close-dialogue" class="icon-button" aria-label="關閉對話（Esc）">${icon('close')}</button></div><p id="dialogue-text" aria-live="polite"></p><div class="dialogue-footer"><span>Esc 暫別</span><button id="next-dialogue"><span id="next-label">繼續</span><kbd>Q</kbd></button></div></div>
    </section>

    <div id="toast" class="toast" role="status" hidden>${icon('star')}<span></span></div>

    <dialog id="intro" class="intro-modal" aria-labelledby="intro-title">
      <div class="intro-ornament" aria-hidden="true">✧ <span>✦</span> ✧</div><p class="eyebrow">CHAPTER I · 入學日</p><h2 id="intro-title">鯊鯊，歡迎入學！</h2><p class="intro-copy">陽光落進教室，魔法書正輕輕翻頁。<br>認識新的朋友，開始你的第一堂魔法課。</p>
      <div class="intro-characters" aria-hidden="true"><img src="/assets/liliana.png" alt=""/><img src="/assets/shark.png" alt=""/><img src="/assets/bear.png" alt=""/></div>
      <button id="start-button" class="primary-button" disabled>${icon('star')}<span>正在準備教室…</span></button><p id="loading-label" class="loading-label">點亮水晶燈 0%</p><div class="intro-keys"><span><kbd>A</kbd><kbd>D</kbd> 左右移動</span><span><kbd>Q</kbd> 與角色交談</span></div>
    </dialog>

    <dialog id="journal" class="journal-modal" aria-labelledby="journal-title"><div class="journal-heading"><span class="eyebrow">STUDENT HANDBOOK</span><button id="close-journal" class="icon-button" aria-label="關閉手冊">${icon('close')}</button></div><h2 id="journal-title">鯊鯊的課堂手冊</h2><p class="journal-subtitle">把每一次小小的好奇，寫進新的冒險。</p><ol class="journal-steps"><li data-step="1"><span class="step-seal">1</span><div><strong>向老師報到</strong><p>在教室中央找到莉莉亞娜。</p></div></li><li data-step="2"><span class="step-seal">2</span><div><strong>領取第一本魔法書</strong><p>向研究區的領領熊助教打聲招呼。</p></div></li><li data-step="3"><span class="step-seal">3</span><div><strong>回到老師身邊</strong><p>讓第一堂魔法課正式開始。</p></div></li></ol><div class="inventory-heading">${icon('bag')} 我的收藏</div><div id="inventory" class="inventory"></div><div class="journal-controls"><span>A / D 移動 · Q / Enter 對話<br>Esc 關閉 · M 音效 · F 全螢幕</span><button id="reset-button">${icon('reset')}重新入學</button></div></dialog>
  </main>`;

const $ = (selector) => document.querySelector(selector);
const STORAGE_KEY = 'starmist-academy-v1';
function loadSave() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && ['meet', 'book', 'return', 'complete'].includes(saved.quest?.stage)) {
      const stage = saved.quest.stage;
      return { quest: { stage, hasSpellbook: ['return', 'complete'].includes(stage), rewardClaimed: stage === 'complete' }, x: Number.isFinite(saved.x) ? Math.max(140, Math.min(WORLD.width - 140, saved.x)) : 480 };
    }
  } catch { /* A storage restriction never prevents playing. */ }
  return { quest: createQuest(), x: 480 };
}
const saved = loadSave();
let quest = saved.quest;
let playing = false;
let loaded = false;
let conversation = null;
let lineIndex = 0;
let typeStart = 0;
let typeFinished = false;
let shownCharacters = -1;
let forceFullLine = false;
let nearby = null;
let playerX = saved.x;
let lastSave = 0;
let toastTimer;
let lastBubbleName = '';
const touchDirections = new Set();
const audio = new MagicAudio();
const intro = $('#intro');
const journal = $('#journal');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ quest, x: playerX })); } catch { /* optional persistence */ }
}
function notify(message) {
  clearTimeout(toastTimer);
  $('#toast span').textContent = message;
  $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 3800);
}
function refreshQuest() {
  const objective = getObjective(quest);
  $('#objective-text').textContent = objective.description;
  $('#quest-count').textContent = `${String(objective.step).padStart(2, '0')} / 03`;
  $('.quest-card').classList.toggle('completed', objective.complete);
  $('#quest-direction span').textContent = {
    meet: '老師在教室中央等你', book: '前往右側的魔法研究區', return: '回到中央，找莉莉亞娜老師', complete: '第一課完成，繼續探索吧',
  }[quest.stage];
  $('.quest-direction .icon').outerHTML = icon(objective.complete ? 'check' : 'compass');
  document.querySelectorAll('.quest-progress span').forEach((el, index) => el.classList.toggle('done', objective.complete || index < objective.step - 1));
  document.querySelectorAll('.journal-steps li').forEach((el, index) => {
    el.classList.toggle('done', objective.complete || index < objective.step - 1);
    el.classList.toggle('current', !objective.complete && index === objective.step - 1);
  });
  $('#player-title').textContent = quest.rewardClaimed ? '見習魔法師' : '見習魔法學徒';
  $('#inventory').innerHTML = quest.hasSpellbook
    ? `<div class="inventory-item">${icon('book')}<span>星光魔法書</span>${icon('check')}</div>${quest.rewardClaimed ? `<div class="inventory-item">${icon('star')}<span>見習魔法師徽章</span>${icon('check')}</div>` : ''}`
    : '<p class="inventory-empty">第一本魔法書，正在等著你。</p>';
}

function showLine() {
  const line = conversation.lines[lineIndex];
  const id = line.speaker === '鯊鯊' ? 'shark' : line.speaker === '莉莉亞娜' ? 'liliana' : 'bear';
  $('#speaker-image').src = `/assets/${id}.png`;
  $('#speaker-image').className = `speaker-${id}`;
  $('#speaker-name').textContent = line.speaker;
  $('#speaker-role').textContent = { shark: '新生魔法學徒', liliana: '魔法導師', bear: '符文助教' }[id];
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
  if (!playing || intro.open || journal.open || !nearby || conversation) return;
  conversation = getDialogue(nearby.id, quest);
  lineIndex = 0;
  touchDirections.clear();
  $('#dialogue-panel').hidden = false;
  $('#academy').classList.add('in-dialogue');
  $('#interact-bubble').hidden = true;
  showLine();
  $('#next-dialogue').focus({ preventScroll: true });
}
function closeDialogue(commit = false) {
  if (!conversation) return;
  if (commit) {
    const nextQuest = completeDialogue(quest, conversation);
    if (nextQuest !== quest) {
      quest = nextQuest;
      refreshQuest();
      save();
      if (conversation.reward) {
        audio.play('reward');
        scene.celebrate();
        notify(`獲得 ${conversation.reward.title}${quest.stage === 'complete' ? ' · 入學第一課完成！' : ''}`);
      } else notify('報到完成！去右邊找領領熊助教吧。');
    }
  }
  conversation = null;
  $('#dialogue-panel').hidden = true;
  $('#academy').classList.remove('in-dialogue');
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}
function nextDialogue() {
  if (!conversation) return openDialogue();
  if (!typeFinished) { forceFullLine = true; return; }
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
  else { refreshQuest(); journal.showModal(); }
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
function start() {
  if (!loaded) return;
  playing = true;
  intro.close();
  document.body.classList.add('playing');
  audio.unlock();
  audio.play('tap');
  $('#start-button').blur();
}

refreshQuest();
intro.showModal();
const { game, scene } = createGame({
  initialX: saved.x, reducedMotion,
  getState: () => ({ locked: !playing || !!conversation || journal.open, dialogue: !!conversation, touchDirection: [...touchDirections].reduce((sum, n) => sum + n, 0), target: getObjective(quest).target }),
  onProgress: (progress) => { $('#loading-label').textContent = `點亮水晶燈 ${Math.round(progress * 100)}%`; },
  onError: (key) => { $('#loading-label').textContent = `素材 ${key} 載入失敗，請重新整理頁面。`; },
  onReady: () => {
    loaded = true;
    $('#start-button').disabled = false;
    $('#start-button span').textContent = quest.stage === 'meet' ? '開始第一堂課' : '繼續魔法冒險';
    $('#loading-label').textContent = '教室準備好了，隨時可以出發。';
  },
  onStep: () => audio.play('step'),
  onFrame: (frame) => {
    playerX = frame.x;
    nearby = frame.nearest;
    $('#map-player').style.left = `${frame.x / WORLD.width * 100}%`;
    $('#map-viewport').style.left = `${Math.max(0, frame.viewportStart) * 100}%`;
    $('#map-viewport').style.width = `${Math.min(1, frame.viewportWidth) * 100}%`;
    const bubble = $('#interact-bubble');
    bubble.hidden = !playing || !frame.nearest || !!conversation || journal.open;
    if (!bubble.hidden) {
      const x = Math.max(135, Math.min(window.innerWidth - 135, frame.bubbleX));
      bubble.style.left = `${x}px`;
      bubble.style.top = `${Math.max(145, frame.bubbleY)}px`;
      if (lastBubbleName !== frame.nearest.name) {
        bubble.querySelector('span').textContent = `與${frame.nearest.name}交談`;
        lastBubbleName = frame.nearest.name;
      }
    }
    $('#touch-interact').disabled = !frame.nearest && !conversation;
    updateTypewriter();
    if (playing && performance.now() - lastSave > 1500) { save(); lastSave = performance.now(); }
  },
});

$('#start-button').addEventListener('click', start);
$('#journal-button').addEventListener('click', toggleJournal);
$('#close-journal').addEventListener('click', () => journal.close());
$('#sound-button').addEventListener('click', toggleSound);
$('#fullscreen-button').addEventListener('click', toggleFullscreen);
$('#interact-bubble').addEventListener('click', openDialogue);
$('#next-dialogue').addEventListener('click', nextDialogue);
$('#close-dialogue').addEventListener('click', () => closeDialogue(false));
$('#touch-interact').addEventListener('click', nextDialogue);
$('#reset-button').addEventListener('click', () => {
  quest = createQuest();
  playerX = 480;
  scene.resetPlayer();
  refreshQuest();
  save();
  journal.close();
  notify('新的入學日開始了，去找莉莉亞娜老師吧。');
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
  if (intro.open) { if (code === 'Enter') { event.preventDefault(); start(); } return; }
  if (journal.open) { if (code === 'KeyJ') { event.preventDefault(); journal.close(); } return; }
  if (code === 'Enter' && document.activeElement?.closest('button, a, input, select, textarea, [role="button"]')) return;
  if (code === 'KeyQ' || code === 'Enter') { event.preventDefault(); nextDialogue(); }
  else if (code === 'Escape') closeDialogue(false);
  else if (code === 'KeyJ') { event.preventDefault(); toggleJournal(); }
  else if (code === 'KeyM') { event.preventDefault(); toggleSound(); }
  else if (code === 'KeyF') { event.preventDefault(); toggleFullscreen(); }
}
window.addEventListener('keydown', keyHandler);
const clearTouchDirections = () => touchDirections.clear();
window.addEventListener('blur', clearTouchDirections);
window.addEventListener('pagehide', save);
// A small, read-only inspection surface is useful when checking the playable build.
if (import.meta.env.DEV) window.academy = { getState: () => ({ quest: { ...quest }, playerX, nearby: nearby?.id || null, dialogue: conversation?.id || null, lineIndex, ready: loaded }), game };
if (import.meta.hot) import.meta.hot.dispose(() => { window.removeEventListener('keydown', keyHandler); window.removeEventListener('blur', clearTouchDirections); window.removeEventListener('pagehide', save); clearTimeout(toastTimer); audio.destroy(); game.destroy(true); });
