import Phaser from 'phaser';
import { getNearestNpc, movePlayer } from './quest.js';

export const WORLD = { width: 3240, height: 900, ground: 774, speed: 340 };
export const NPCS = [
  { id: 'liliana', name: '莉莉亞娜', role: '魔法導師', x: 1390, height: 303 },
  { id: 'bear', name: '領領熊', role: '符文助教', x: 2700, height: 278 },
];
const FRAMES = {
  shark: [197, 68, 987, 1035],
  liliana: [42, 92, 390, 521],
  bear: [55, 88, 1186, 1009],
};

class Classroom extends Phaser.Scene {
  constructor(bridge) {
    super('Classroom');
    this.bridge = bridge;
    this.walkTime = 0;
    this.dustTime = 0;
    this.effects = [];
    this.ready = false;
  }

  preload() {
    this.load.on(Phaser.Loader.Events.PROGRESS, (progress) => this.bridge.onProgress(progress));
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file) => this.bridge.onError(file.key));
    this.load.image('classroom', '/assets/classroom.png');
    for (const key of Object.keys(FRAMES)) this.load.image(key, `/assets/${key}.png`);
  }

  create() {
    for (const [key, rect] of Object.entries(FRAMES)) {
      if (!this.textures.exists(key)) return;
      this.textures.get(key).add('character', 0, ...rect);
    }
    this.add.image(0, 0, 'classroom').setOrigin(0).setDisplaySize(WORLD.width, WORLD.height).setDepth(0);
    const rays = this.add.graphics().setDepth(1);
    rays.fillStyle(0xe8dcac, 0.035);
    rays.fillPoints([{ x: 510, y: 180 }, { x: 810, y: 180 }, { x: 1350, y: 900 }, { x: 630, y: 900 }], true);

    this.ambient = Array.from({ length: 54 }, (_, i) => {
      const particle = this.add.circle(Math.random() * WORLD.width, 130 + Math.random() * 600, 1 + Math.random() * 1.5, i % 3 ? 0xf2dfad : 0x9ce9e3, 0.35).setDepth(i % 2 ? 8 : 2);
      return { particle, phase: Math.random() * 6.28, speed: 4 + Math.random() * 9, startX: particle.x };
    });

    this.npcs = NPCS.map((npc) => {
      const shadow = this.add.ellipse(npc.x, WORLD.ground + 2, npc.height * 0.56, 22, 0x171326, 0.28).setDepth(4);
      const ring = this.add.ellipse(npc.x, WORLD.ground - 1, 145, 26).setStrokeStyle(1.5, 0xe6cf8e, 0.7).setDepth(4).setVisible(false);
      const image = this.add.image(npc.x, WORLD.ground, npc.id, 'character').setOrigin(0.5, 1).setDepth(5);
      const baseScale = npc.height / image.height;
      image.setScale(baseScale);
      const label = this.add.text(npc.x, WORLD.ground + 24, npc.name, {
        fontFamily: '"Microsoft JhengHei", sans-serif', fontSize: '17px', color: '#fff3d5', stroke: '#332638', strokeThickness: 5,
      }).setOrigin(0.5).setDepth(10);
      const marker = this.add.text(npc.x, WORLD.ground - npc.height - 31, '✦', { fontSize: '28px', color: '#f6d787', stroke: '#49344b', strokeThickness: 4 }).setOrigin(0.5).setDepth(8);
      return { ...npc, image, baseScale, shadow, ring, label, marker };
    });

    const x = Phaser.Math.Clamp(this.bridge.initialX || 480, 140, WORLD.width - 140);
    this.player = this.add.image(x, WORLD.ground, 'shark', 'character').setOrigin(0.5, 1).setDepth(7);
    this.playerScale = 254 / this.player.height;
    this.player.setScale(this.playerScale);
    this.playerShadow = this.add.ellipse(x, WORLD.ground + 3, 132, 25, 0x171326, 0.31).setDepth(6);
    this.orbGlow = this.add.circle(x + 80, WORLD.ground - 174, 18, 0x85ede9, 0.07).setDepth(8).setBlendMode(Phaser.BlendModes.ADD);
    this.keys = this.input.keyboard.addKeys('A,D,LEFT,RIGHT');
    this.tapDirection = 0;
    this.walkTarget = null;
    this.destination = this.add.ellipse(0, WORLD.ground, 35, 10).setStrokeStyle(1, 0xe7cc8d, 0.7).setDepth(4).setVisible(false);
    const onKeyTap = (event) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (['KeyD', 'ArrowRight'].includes(event.code)) this.tapDirection = 1;
      if (['KeyA', 'ArrowLeft'].includes(event.code)) this.tapDirection = -1;
    };
    // Preserve very brief keyboard taps that occur between two animation frames.
    window.addEventListener('keydown', onKeyTap);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer) => {
      if (!this.bridge.getState().locked && pointer.y > this.scale.height * 0.55) {
        this.walkTarget = Phaser.Math.Clamp(pointer.worldX, 140, WORLD.width - 140);
        this.destination.setPosition(this.walkTarget, WORLD.ground).setVisible(true);
      }
    });
    this.cameras.main.setBounds(0, 0, WORLD.width, WORLD.height);
    this.cameraCenter = x;
    this.layout(this.scale.gameSize);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      window.removeEventListener('keydown', onKeyTap);
    });
    this.ready = true;
    this.bridge.onReady();
  }

  layout(size) {
    const camera = this.cameras.main;
    this.zoom = Math.max(size.height / WORLD.height, size.width / WORLD.width);
    camera.setZoom(this.zoom);
    this.viewWidth = size.width / this.zoom;
    this.cameraCenter = Phaser.Math.Clamp(this.cameraCenter, this.viewWidth / 2, WORLD.width - this.viewWidth / 2);
    camera.centerOn(this.cameraCenter, WORLD.height / 2);
  }

  resetPlayer() {
    this.player.x = 480;
    this.walkTarget = null;
    this.cameraCenter = 480;
    this.layout(this.scale.gameSize);
  }

  celebrate() {
    if (!this.ready) return;
    for (let i = 0; i < 32; i++) {
      const angle = i / 32 * Math.PI * 2;
      const speed = 60 + Math.random() * 180;
      const obj = this.add.circle(this.player.x, WORLD.ground - 120, 2 + Math.random() * 3, i % 2 ? 0xf3d38c : 0x9de7e1).setDepth(12);
      this.effects.push({ obj, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, life: 1.6, total: 1.6 });
    }
  }

  update(time, delta) {
    if (!this.ready) return;
    const dt = Math.min(delta / 1000, 0.045);
    const state = this.bridge.getState();
    const keyboard = Number(this.keys.D.isDown || this.keys.RIGHT.isDown) - Number(this.keys.A.isDown || this.keys.LEFT.isDown);
    const manualDirection = state.touchDirection || keyboard || this.tapDirection;
    this.tapDirection = 0;
    if (manualDirection || state.locked) this.walkTarget = null;
    const targetDistance = this.walkTarget === null ? 0 : this.walkTarget - this.player.x;
    if (Math.abs(targetDistance) < WORLD.speed * dt) this.walkTarget = null;
    const direction = state.locked ? 0 : (manualDirection || (this.walkTarget !== null ? Math.sign(targetDistance) : 0));
    this.destination.setVisible(this.walkTarget !== null);
    const oldX = this.player.x;
    this.player.x = movePlayer(oldX, direction, dt, WORLD.speed, 140, WORLD.width - 140);
    const moving = oldX !== this.player.x;
    const reduced = this.bridge.reducedMotion;
    if (moving) this.walkTime += dt * 12;
    const wave = moving ? Math.sin(this.walkTime) : Math.sin(time / 650);
    const bounce = reduced ? 0 : moving ? Math.abs(wave) * 8 : Math.sin(time / 650) * 1.7;
    const targetAngle = reduced ? 0 : moving ? direction * 2.5 + wave * 2.2 : Math.sin(time / 1100) * 0.55;
    this.player.angle = Phaser.Math.Linear(this.player.angle, targetAngle, Math.min(1, dt * 12));
    this.player.y = WORLD.ground - bounce;
    this.player.setScale(this.playerScale * (1 + (moving ? wave * 0.017 : wave * 0.004)), this.playerScale * (1 + (moving ? Math.abs(wave) * 0.018 : wave * 0.008)));
    this.playerShadow.x = this.player.x;
    this.playerShadow.scaleX = 1 - bounce * 0.014;
    this.orbGlow.setPosition(this.player.x + 82, this.player.y - 174).setAlpha(0.12 + Math.sin(time / 420) * 0.055);
    this.orbGlow.setScale(1.1 + Math.sin(time / 500) * 0.2);

    this.dustTime += dt;
    if (moving && this.dustTime > 0.18) {
      this.dustTime = 0;
      this.bridge.onStep();
      if (!reduced) {
        const obj = this.add.circle(this.player.x - direction * 24, WORLD.ground - 3, 3, 0xf1d39b, 0.45).setDepth(6);
        this.effects.push({ obj, vx: -direction * 22, vy: -16, life: 0.45, total: 0.45 });
      }
    }

    const cameraTarget = Phaser.Math.Clamp(this.player.x + direction * 105, this.viewWidth / 2, WORLD.width - this.viewWidth / 2);
    const screenX = this.player.x - this.cameraCenter;
    // A small quiet zone keeps short steps from dragging the entire room.
    if (Math.abs(screenX) > this.viewWidth * 0.1 || this.cameraCenter < this.viewWidth / 2) {
      this.cameraCenter = Phaser.Math.Linear(this.cameraCenter, cameraTarget, 1 - Math.exp(-dt * 3.6));
    }
    this.cameraCenter = Phaser.Math.Clamp(this.cameraCenter, this.viewWidth / 2, WORLD.width - this.viewWidth / 2);
    this.cameras.main.centerOn(this.cameraCenter, WORLD.height / 2);

    const nearest = state.locked ? null : getNearestNpc(this.player.x, this.npcs, 230);
    for (const [index, npc] of this.npcs.entries()) {
      const idle = Math.sin(time / 800 + index * 2);
      npc.image.setScale(npc.baseScale * (1 + (reduced ? 0 : idle * 0.004)), npc.baseScale * (1 + (reduced ? 0 : idle * 0.008)));
      npc.image.angle = reduced ? 0 : idle * 0.4;
      npc.ring.setVisible(nearest?.id === npc.id);
      npc.ring.setAlpha(0.55 + Math.sin(time / 360) * 0.15);
      npc.marker.setVisible(state.target === npc.id && nearest?.id !== npc.id && !state.locked);
      npc.marker.y = WORLD.ground - npc.height - 30 + (reduced ? 0 : Math.sin(time / 400) * 4);
      npc.label.setAlpha(state.dialogue ? 0 : 0.95);
    }
    for (const item of this.ambient) {
      if (!reduced) {
        item.particle.y -= dt * item.speed;
        item.particle.x = item.startX + Math.sin(time / 1800 + item.phase) * 13;
        if (item.particle.y < 90) item.particle.y = 770;
      }
      item.particle.alpha = 0.12 + Math.abs(Math.sin(time / 1400 + item.phase)) * 0.3;
    }
    this.effects = this.effects.filter((effect) => {
      effect.life -= dt;
      if (effect.life <= 0) { effect.obj.destroy(); return false; }
      effect.obj.x += effect.vx * dt;
      effect.obj.y += effect.vy * dt;
      effect.obj.alpha = effect.life / effect.total;
      return true;
    });

    const width = this.scale.width;
    this.bridge.onFrame({
      x: this.player.x, moving, nearest,
      bubbleX: nearest ? (nearest.x - this.cameraCenter) * this.zoom + width / 2 : 0,
      bubbleY: nearest ? (WORLD.ground - nearest.height - 56 - WORLD.height / 2) * this.zoom + this.scale.height / 2 : 0,
      viewportStart: (this.cameraCenter - this.viewWidth / 2) / WORLD.width,
      viewportWidth: this.viewWidth / WORLD.width,
    });
  }
}

export function createGame(bridge) {
  const scene = new Classroom(bridge);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    title: '星霧魔法學園',
    parent: 'game-canvas',
    backgroundColor: '#262034',
    scale: { mode: Phaser.Scale.RESIZE, width: window.innerWidth, height: window.innerHeight },
    render: { antialias: true, roundPixels: false, powerPreference: 'low-power' },
    fps: { limit: 60 },
    audio: { noAudio: true },
    scene: [scene],
    banner: false,
    disableContextMenu: true,
  });
  return { game, scene };
}
