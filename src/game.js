import Phaser from 'phaser';
import { assetUrl } from './assets.js';
import { getNearestNpc, movePlayer } from './quest.js';
import { PaperShark } from './PaperShark.js';
import { PaperNPC } from './PaperNPC.js';
import { PaperLiliana } from './PaperLiliana.js';
import { PaperMajun } from './PaperMajun.js';
import { followCamera } from './camera.js';
import { resolveFacing, facingFrame } from './facing.js';
import NPC_ART from './npc-art.json';
import RECEPTION_ART from './reception-art.json';
import { CLASSROOM_EXIT, exitProximity } from './exit.js';
import { DISPATCH_WORLD, DISPATCH_RECEPTION, RECEPTIONIST, DISPATCH_EXIT } from './dispatch.js';

export const WORLD = { width: 3240, height: 900, ground: 774, speed: 340 };
const PLAYER_LEFT_EDGE = 160;
export const NPCS = [
  { id: 'liliana', name: '莉莉亞娜', role: '資深夥伴', x: 1390, height: 303 },
  { id: 'bear', name: '領領熊', role: '班導', x: 2700, height: 278 },
];
const FRAMES = {
  shark: [197, 68, 987, 1035],
  liliana: [42, 92, 390, 521],
  bear: [55, 88, 1186, 1009],
};

function npcPose(id, facing) {
  const frameName = facingFrame(facing);
  if (frameName === 'front') return { texture: id, frame: 'character', originX: 0.5 };
  return { texture: `${id}-directions`, frame: frameName, originX: NPC_ART[id].frames[frameName].originX };
}

class Classroom extends Phaser.Scene {
  constructor(bridge) {
    super('Classroom');
    this.bridge = bridge;
    this.effects = [];
    this.ready = false;
    this.room = 'classroom';
    this.animationTime = 0;
    this.blinkCount = 0;
    this.lastClosure = 0;
  }

  get world() { return this.room === 'dispatch' ? DISPATCH_WORLD : WORLD; }

  preload() {
    this.load.on(Phaser.Loader.Events.PROGRESS, (progress) => this.bridge.onProgress(progress));
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file) => this.bridge.onError(file.key));
    this.load.image('classroom', assetUrl('classroom.png'));
    this.load.image('dispatch', assetUrl('dispatch-office-v2.png'));
    this.load.image('majun', assetUrl('majun-reception.png'));
    this.load.image('majun-inbetweens', assetUrl(RECEPTION_ART.file));
    this.load.image('majun-face-clean', assetUrl('majun-face-clean.png'));
    this.load.image('liliana-hat-source', assetUrl('liliana-hat-both-hands.png'));
    this.load.image('liliana-hat-clean', assetUrl('liliana-hat-clean.png'));
    this.load.image('liliana-expressions-source', assetUrl('liliana-expressions.png'));
    for (const key of Object.keys(FRAMES)) this.load.image(key, assetUrl(`${key}.png`));
    for (const [id, art] of Object.entries(NPC_ART)) this.load.image(`${id}-directions`, assetUrl(art.file));
  }

  create() {
    for (const [key, rect] of Object.entries(FRAMES)) {
      if (!this.textures.exists(key)) return;
      this.textures.get(key).add('character', 0, ...rect);
    }
    for (const [id, art] of Object.entries(NPC_ART)) {
      const texture = this.textures.get(`${id}-directions`);
      for (const [name, frame] of Object.entries(art.frames)) texture.add(name, 0, frame.x, frame.y, frame.w, frame.h);
    }
    this.classroomBackground = this.add.image(0, 0, 'classroom').setOrigin(0).setDisplaySize(WORLD.width, WORLD.height).setDepth(0);
    this.dispatchBackground = this.add.image(0, 0, 'dispatch').setOrigin(0).setDisplaySize(DISPATCH_WORLD.width, DISPATCH_WORLD.height).setDepth(0).setVisible(false);
    ['rest', 'lift', 'push'].forEach((name, i) => this.textures.get('majun').add(name, 0, i * 724, 0, 724, 724));
    this.receptionist = new PaperMajun(this, RECEPTIONIST, DISPATCH_RECEPTION.seatY);
    // Reuse the exact existing desk pixels as a foreground occluder. The shark
    // stays above this layer, while the seated receptionist stays behind it.
    const deskCrop = DISPATCH_RECEPTION.foreground;
    this.dispatchForeground = this.add.image(0, 0, 'dispatch').setOrigin(0)
      .setDisplaySize(DISPATCH_WORLD.width, DISPATCH_WORLD.height)
      .setCrop(deskCrop.x, deskCrop.y, deskCrop.width, deskCrop.height).setDepth(3.5).setVisible(false);
    const nameplate = new Phaser.GameObjects.Graphics(this);
    nameplate.fillStyle(0x38231c, .94).fillRoundedRect(-91, -15, 182, 30, 4);
    nameplate.lineStyle(1, 0xc59a54, .95).strokeRoundedRect(-91, -15, 182, 30, 4);
    const receptionName = new Phaser.GameObjects.Text(this, 0, 0, '瑪均 · 調度處接待員', {
      fontFamily: '"Microsoft JhengHei", sans-serif', fontSize: '15px', color: '#f5dfb1',
    }).setOrigin(.5);
    this.receptionLabel = this.add.container(RECEPTIONIST.x, DISPATCH_RECEPTION.counterTop + 42, [nameplate, receptionName])
      .setDepth(5).setVisible(false);
    const rays = this.rays = this.add.graphics().setDepth(1);
    rays.fillStyle(0xe8dcac, 0.035);
    rays.fillPoints([{ x: 510, y: 180 }, { x: 810, y: 180 }, { x: 1350, y: 900 }, { x: 630, y: 900 }], true);

    this.exitRing = this.add.ellipse(CLASSROOM_EXIT.x, this.world.ground, 180, 28, 0xf5d58e, 0.13)
      .setStrokeStyle(2, 0xf5d58e, 0.75).setDepth(4).setVisible(false);
    const arrow = new Phaser.GameObjects.Graphics(this);
    arrow.fillStyle(0xeacb83, 0.1).fillCircle(0, 0, 35);
    const outline = [{ x: -9, y: -23 }, { x: 9, y: -23 }, { x: 9, y: -1 }, { x: 23, y: -1 }, { x: 0, y: 24 }, { x: -23, y: -1 }, { x: -9, y: -1 }];
    arrow.fillStyle(0xffe3a2, 1).fillPoints(outline, true);
    arrow.lineStyle(3, 0x62422c, 1).strokePoints(outline, true);
    const doorLabel = this.exitDoorLabel = new Phaser.GameObjects.Text(this, 0, 45, '教室門口', {
      fontFamily: '"Microsoft JhengHei", sans-serif', fontSize: '18px', color: '#ffebbd', stroke: '#352437', strokeThickness: 5,
    }).setOrigin(0.5);
    this.exitMarker = this.add.container(CLASSROOM_EXIT.x, CLASSROOM_EXIT.arrowY, [arrow, doorLabel]).setDepth(9).setVisible(false);

    this.ambient = Array.from({ length: 54 }, (_, i) => {
      const particle = this.add.circle(Math.random() * this.world.width, 130 + Math.random() * 600, 1 + Math.random() * 1.5, i % 3 ? 0xf2dfad : 0x9ce9e3, 0.35).setDepth(i % 2 ? 8 : 2);
      return { particle, phase: Math.random() * 6.28, speed: 4 + Math.random() * 9, startX: particle.x };
    });

    const x = Phaser.Math.Clamp(this.bridge.initialX || 480, PLAYER_LEFT_EDGE, (this.world.width - 140));
    this.npcs = NPCS.map((npc) => {
      const shadow = this.add.ellipse(npc.x, this.world.ground + 2, npc.height * 0.56, 22, 0x171326, 0.28).setDepth(4);
      const ring = this.add.ellipse(npc.x, this.world.ground - 1, 145, 26).setStrokeStyle(1.5, 0xe6cf8e, 0.7).setDepth(4).setVisible(false);
      const facing = resolveFacing(x, npc.x);
      const pose = npcPose(npc.id, facing);
      const Actor = npc.id === 'liliana' ? PaperLiliana : PaperNPC;
      const actor = new Actor(this, npc, this.world.ground, pose, facing);
      const label = this.add.text(npc.x, this.world.ground + 24, npc.name, {
        fontFamily: '"Microsoft JhengHei", sans-serif', fontSize: '17px', color: '#fff3d5', stroke: '#332638', strokeThickness: 5,
      }).setOrigin(0.5).setDepth(10);
      const marker = this.add.text(npc.x, this.world.ground - npc.height - 31, '✦', { fontSize: '28px', color: '#f6d787', stroke: '#49344b', strokeThickness: 4 }).setOrigin(0.5).setDepth(8);
      return { ...npc, actor, shadow, ring, label, marker, facing };
    });

    this.player = new PaperShark(this, x, this.world.ground);
    this.playerShadow = this.add.ellipse(x, this.world.ground + 3, 132, 25, 0x171326, 0.31).setDepth(6);
    this.orbGlow = this.add.circle(x + 80, this.world.ground - 174, 18, 0x85ede9, 0.07).setDepth(8).setBlendMode(Phaser.BlendModes.ADD);
    this.keys = this.input.keyboard.addKeys('A,D,LEFT,RIGHT');
    this.tapDirection = 0;
    this.walkTarget = null;
    this.destination = this.add.ellipse(0, this.world.ground, 35, 10).setStrokeStyle(1, 0xe7cc8d, 0.7).setDepth(4).setVisible(false);
    const onKeyTap = (event) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (this.bridge.getState().locked) return;
      if (['KeyD', 'ArrowRight'].includes(event.code)) this.tapDirection = 1;
      if (['KeyA', 'ArrowLeft'].includes(event.code)) this.tapDirection = -1;
    };
    // Preserve very brief keyboard taps that occur between two animation frames.
    window.addEventListener('keydown', onKeyTap);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer) => {
      if (!this.bridge.getState().locked && pointer.y > this.scale.height * 0.55) {
        this.walkTarget = Phaser.Math.Clamp(pointer.worldX, PLAYER_LEFT_EDGE, (this.world.width - 140));
        this.destination.setPosition(this.walkTarget, this.world.ground).setVisible(true);
      }
    });
    this.cameras.main.setBounds(0, 0, this.world.width, this.world.height);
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
    this.zoom = Math.max(size.height / this.world.height, size.width / this.world.width);
    camera.setZoom(this.zoom);
    this.viewWidth = size.width / this.zoom;
    this.cameraCenter = Phaser.Math.Clamp(this.cameraCenter, this.viewWidth / 2, this.world.width - this.viewWidth / 2);
    camera.centerOn(this.cameraCenter, this.world.height / 2);
  }

  resetPlayer(x = 480) {
    this.player.x = x;
    this.player.resetPose(this.animationTime);
    this.walkTarget = null;
    this.tapDirection = 0;
    this.cameraCenter = x;
    this.layout(this.scale.gameSize);
  }

  setRoom(room, x) {
    this.room = room;
    const classroom = room === 'classroom';
    this.classroomBackground.setVisible(classroom);
    this.dispatchBackground.setVisible(!classroom);
    this.dispatchForeground.setVisible(!classroom);
    this.receptionist.setVisible(!classroom);
    this.receptionLabel.setVisible(!classroom);
    this.rays.setVisible(classroom);
    for (const npc of this.npcs) {
      for (const key of ['actor', 'shadow', 'ring', 'label', 'marker']) npc[key].setVisible(classroom);
    }
    this.cameras.main.setBounds(0, 0, this.world.width, this.world.height);
    for (const effect of this.effects) effect.obj.destroy();
    this.effects = [];
    this.resetPlayer(x);
    this.player.setFacing(classroom ? 1 : -1);
    this.exitDoorLabel.setText(classroom ? '教室門口' : '調度處出口');
  }

  celebrate() {
    if (!this.ready) return;
    for (let i = 0; i < 32; i++) {
      const angle = i / 32 * Math.PI * 2;
      const speed = 60 + Math.random() * 180;
      const obj = this.add.circle(this.player.x, this.world.ground - 120, 2 + Math.random() * 3, i % 2 ? 0xf3d38c : 0x9de7e1).setDepth(12);
      this.effects.push({ obj, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, life: 1.6, total: 1.6 });
    }
  }

  update(time, delta) {
    if (!this.ready) return;
    const dt = Math.min(delta / 1000, 0.045);
    // Scene-local animation time freezes on the map and resumes without jumps.
    this.animationTime += dt * 1000;
    time = this.animationTime;
    const state = this.bridge.getState();
    const keyboard = Number(this.keys.D.isDown || this.keys.RIGHT.isDown) - Number(this.keys.A.isDown || this.keys.LEFT.isDown);
    const manualDirection = state.touchDirection || keyboard || this.tapDirection;
    this.tapDirection = 0;
    if (manualDirection || state.locked) this.walkTarget = null;
    const targetDistance = this.walkTarget === null ? 0 : this.walkTarget - this.player.x;
    if (Math.abs(targetDistance) < this.world.speed * dt) this.walkTarget = null;
    const direction = state.locked ? 0 : (manualDirection || (this.walkTarget !== null ? Math.sign(targetDistance) : 0));
    this.destination.setVisible(this.walkTarget !== null);
    const oldX = this.player.x;
    this.player.x = movePlayer(oldX, direction, dt, this.world.speed, PLAYER_LEFT_EDGE, (this.world.width - 140));
    const moving = oldX !== this.player.x;
    const reduced = this.bridge.reducedMotion;
    const pose = this.player.animate({ time, deltaSeconds: dt, distance: Math.abs(this.player.x - oldX), direction, moving, reducedMotion: reduced });
    const closure = this.player.eyes.closure;
    if (closure >= .9 && this.lastClosure < .9) this.blinkCount++;
    this.lastClosure = closure;
    this.playerShadow.x = this.player.x;
    this.playerShadow.scaleX = 1 - Math.max(0, pose.bounce) * 0.014;
    const orb = this.player.getOrbPosition();
    this.orbGlow.setPosition(orb.x, orb.y).setAlpha(0.12 + Math.sin(time / 420) * 0.055);
    this.orbGlow.setScale(1.1 + Math.sin(time / 500) * 0.2);

    if (moving && pose.step) {
      this.bridge.onStep();
      if (!reduced) {
        const obj = this.add.circle(this.player.x - direction * 24, this.world.ground - 3, 3, 0xf1d39b, 0.45).setDepth(6);
        this.effects.push({ obj, vx: -direction * 22, vy: -16, life: 0.45, total: 0.45 });
      }
    }

    // Damp the distance beyond a small quiet zone every frame. Gating the old
    // forward target on/off at the zone edge caused repeated catch-up jolts.
    this.cameraCenter = followCamera(this.cameraCenter, this.player.x, dt, this.viewWidth, this.world.width);
    this.cameras.main.centerOn(this.cameraCenter, this.world.height / 2);

    const classroom = this.room === 'classroom';
    const nearest = state.locked ? null : getNearestNpc(this.player.x, classroom ? this.npcs : [RECEPTIONIST], 230);
    if (!classroom) {
      this.receptionist.animate(time, { reducedMotion: reduced, talking: state.dialogueNpc === 'majun' });
      this.receptionLabel.setAlpha(state.dialogue ? 0 : .95);
    }
    const exitDoor = classroom ? CLASSROOM_EXIT : DISPATCH_EXIT;
    const exit = exitProximity(this.player.x, state.exitUnlocked, exitDoor);
    const showExit = state.exitUnlocked && !state.locked;
    this.exitMarker.setVisible(showExit);
    this.exitDoorLabel.setVisible(classroom || !exit.near);
    this.exitMarker.setPosition(exitDoor.x, exitDoor.arrowY + (reduced ? 0 : Math.sin(time / 360) * 8));
    this.exitRing.setPosition(exitDoor.x, this.world.ground);
    this.exitRing.setVisible(showExit);
    this.exitRing.setAlpha(exit.near ? 0.9 : 0.45);
    for (const npc of classroom ? this.npcs : []) {
      const facing = resolveFacing(this.player.x, npc.x, npc.facing);
      if (facing !== npc.facing) {
        npc.facing = facing;
        npc.actor.setFacing(facing, npcPose(npc.id, facing), { reducedMotion: reduced });
      }
      npc.actor.animate(time, dt, { reducedMotion: reduced, talking: state.dialogueNpc === npc.id, hatAllowed: !state.locked });
      npc.ring.setVisible(nearest?.id === npc.id);
      npc.ring.setAlpha(0.55 + Math.sin(time / 360) * 0.15);
      npc.marker.setVisible(state.target === npc.id && nearest?.id !== npc.id && !state.locked);
      npc.marker.y = this.world.ground - npc.height - 30 + (reduced ? 0 : Math.sin(time / 400) * 4);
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
      room: this.room, worldWidth: this.world.width, blinkCount: this.blinkCount, blinkClosure: closure, animationTime: this.animationTime,
      receptionBlinkCount: this.receptionist.blinkCount, receptionClosure: this.receptionist.eyes.closure, receptionGesture: this.receptionist.pose,
      lilianaHatFrame: this.npcs[0].actor.hatFrame, lilianaHatReturning: this.npcs[0].actor.hatReturning,
      lilianaFacing: this.npcs[0].actor.facing, lilianaClosure: this.npcs[0].actor.eyes.closure,
      lilianaExpression: this.npcs[0].actor.hatExpression,
      x: this.player.x, moving, nearest,
      exitNearby: exit.near,
      exitDirection: exit.direction,
      exitX: (exitDoor.x - this.cameraCenter) * this.zoom + width / 2,
      exitY: (exitDoor.promptY - this.world.height / 2) * this.zoom + this.scale.height / 2,
      bubbleX: nearest ? (nearest.x - this.cameraCenter) * this.zoom + width / 2 : 0,
      bubbleY: nearest ? ((nearest.bubbleY ?? this.world.ground - nearest.height - 56) - this.world.height / 2) * this.zoom + this.scale.height / 2 : 0,
      viewportStart: (this.cameraCenter - this.viewWidth / 2) / this.world.width,
      viewportWidth: this.viewWidth / this.world.width,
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
