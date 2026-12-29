import Phaser from 'phaser';
import { assetUrl } from '../src/assets.js';
import { PaperShark } from '../src/PaperShark.js';
import { PaperNPC } from '../src/PaperNPC.js';
import { createBlinkState } from '../src/ambientMotion.js';
import NPC_ART from '../src/npc-art.json';

const FRAMES = {
  shark: [197, 68, 987, 1035],
  liliana: [42, 92, 390, 521],
  bear: [55, 88, 1186, 1009],
};
const CARD_HEIGHT = 374;
const host = document.querySelector('#preview');
const status = document.querySelector('#status');
const buttons = [...document.querySelectorAll('[data-mode]')];
let mode = 'natural';

for (const button of buttons) {
  button.addEventListener('click', () => {
    mode = button.dataset.mode;
    for (const sibling of buttons) sibling.setAttribute('aria-pressed', String(sibling === button));
    status.textContent = `8 個角色姿勢 · ${button.textContent}`;
  });
}

function poseFor(id, facing) {
  if (!facing) return { texture: id, frame: 'character', originX: 0.5 };
  const frame = facing < 0 ? 'left' : 'right';
  return { texture: `${id}-directions`, frame, originX: NPC_ART[id].frames[frame].originX };
}

class AnimationPreview extends Phaser.Scene {
  constructor() {
    super('AnimationPreview');
    this.actors = [];
    this.ready = false;
  }

  preload() {
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file) => {
      status.textContent = `載入失敗：${file.key}`;
    });
    for (const id of Object.keys(FRAMES)) this.load.image(id, assetUrl(`${id}.png`));
    for (const [id, art] of Object.entries(NPC_ART)) this.load.image(`${id}-directions`, assetUrl(art.file));
  }

  create() {
    for (const [id, rect] of Object.entries(FRAMES)) this.textures.get(id).add('character', 0, ...rect);
    for (const [id, art] of Object.entries(NPC_ART)) {
      for (const [name, frame] of Object.entries(art.frames)) {
        this.textures.get(`${id}-directions`).add(name, 0, frame.x, frame.y, frame.w, frame.h);
      }
    }
    this.cards = this.add.graphics().setDepth(0);
    const definitions = [
      { id: 'liliana', label: '莉莉亞娜 · 正面', facing: 0 },
      { id: 'liliana', label: '莉莉亞娜 · 朝左', facing: -1 },
      { id: 'liliana', label: '莉莉亞娜 · 朝右', facing: 1 },
      { id: 'shark', label: '鯊鯊 · 朝右', facing: 1 },
      { id: 'shark', label: '鯊鯊 · 朝左', facing: -1 },
      { id: 'bear', label: '領領熊 · 正面', facing: 0 },
      { id: 'bear', label: '領領熊 · 朝左', facing: -1 },
      { id: 'bear', label: '領領熊 · 朝右', facing: 1 },
    ];
    this.actors = definitions.map((definition) => {
      const isShark = definition.id === 'shark';
      const actor = isShark ? new PaperShark(this, 0, 0)
        : new PaperNPC(this, { id: definition.id, x: 0, height: 300 }, 0, poseFor(definition.id, definition.facing), definition.facing);
      const label = this.add.text(0, 0, definition.label, {
        fontFamily: '"Microsoft JhengHei", sans-serif', fontSize: '16px', color: '#f6e6c8',
      }).setOrigin(0.5).setDepth(10);
      const blinkAt = createBlinkState(actor.eyes.seed, 0).nextAt;
      return { ...definition, actor, label, blinkAt, isShark };
    });
    this.ready = true;
    this.layout();
    let observedWidth = host.clientWidth;
    let resizeFrame = 0;
    const observer = new ResizeObserver(() => {
      // The canvas changes its parent's height during layout. Only react to
      // width changes, outside the observer delivery, to avoid a resize loop.
      const width = host.clientWidth;
      if (width === observedWidth) return;
      observedWidth = width;
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => this.layout());
    });
    observer.observe(host);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      observer.disconnect();
      cancelAnimationFrame(resizeFrame);
    });
    for (const button of buttons) button.disabled = false;
    status.textContent = '8 個角色姿勢 · 自然眨眼';
  }

  layout() {
    if (!this.ready) return;
    const width = Math.max(280, Math.floor(host.clientWidth));
    const columns = Math.max(1, Math.min(4, Math.floor(width / 185)));
    const rows = Math.ceil(this.actors.length / columns);
    const cellWidth = width / columns;
    const cardHeight = Math.min(CARD_HEIGHT, Math.round(cellWidth * 1.6));
    const height = rows * cardHeight;
    if (this.scale.width !== width || this.scale.height !== height) this.scale.resize(width, height);
    // Keep all three Liliana poses the same height even in a narrow panel,
    // so their palettes can be compared side by side without browser resizing.
    const targetHeight = Math.min(300, cardHeight - 74, (cellWidth - 34) / 0.8);
    this.cards.clear();
    for (const [index, entry] of this.actors.entries()) {
      const left = index % columns * cellWidth;
      const top = Math.floor(index / columns) * cardHeight;
      const centerX = left + cellWidth / 2;
      this.cards.fillStyle(0x282938, 1).fillRoundedRect(left + 6, top + 6, cellWidth - 12, cardHeight - 12, 12);
      this.cards.lineStyle(1, 0x53485d, 1).strokeRoundedRect(left + 6, top + 6, cellWidth - 12, cardHeight - 12, 12);
      this.cards.lineStyle(1, 0x4a4151, 0.7).lineBetween(left + 26, top + cardHeight - 38, left + cellWidth - 26, top + cardHeight - 38);
      const artHeight = entry.isShark ? 254 : 300;
      const scale = Math.min(targetHeight / artHeight, (cellWidth - 34) / entry.actor.width);
      entry.actor.setScale(scale);
      entry.actor.x = centerX;
      entry.actor.groundY = top + cardHeight - 39;
      entry.actor.y = entry.actor.groundY;
      entry.label.setPosition(centerX, top + cardHeight - 21).setFontSize(columns >= 3 && cellWidth < 250 ? 12 : 16);
    }
  }

  update(time, delta) {
    if (!this.ready) return;
    const dt = Math.min(delta / 1000, 0.045);
    for (const entry of this.actors) {
      if (entry.isShark) entry.actor.animate({ time, deltaSeconds: dt, direction: entry.facing, moving: false });
      else entry.actor.animate(time, dt);
      if (mode !== 'natural') {
        // Reuse the public blink sampler at a fixed point in its ordinary
        // timeline. No private closure value or renderer state is changed.
        const elapsed = mode === 'open' ? -100 : mode === 'half' ? 35 : 80;
        entry.actor.eyes.update(entry.blinkAt + elapsed);
      }
    }
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: host,
  width: Math.max(280, Math.floor(host.clientWidth)),
  height: CARD_HEIGHT,
  backgroundColor: '#171723',
  antialias: true,
  scene: AnimationPreview,
  audio: { noAudio: true },
  render: { roundPixels: false },
});
