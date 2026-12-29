import Phaser from 'phaser';
import { playerFacing, visualFacing } from './playerFacing.js';
import { BlinkEyes } from './BlinkEyes.js';
import { sampleSharkIdle } from './ambientMotion.js';

const HEIGHT = 254;
const STEP_LENGTH = 70;
const FULL_STRIDE = STEP_LENGTH * 2;
const FOOT_BASES = [-44, 8];
const FOOT_REACH = 15;
const ROBE_Y = -3;
const ORB = { x: 1053, y: 441, radius: 62 };

// Follow the original curved hems instead of clipping the whole sprite flat.
// These paths use coordinates within the existing 987 x 1035 character frame.
const OLD_FEET = [
  [[260, 1007], [270, 1008], [290, 1010], [315, 1012], [340, 1014], [357, 1015], [357, 1040], [260, 1040]],
  [[511, 902], [514, 915], [518, 932], [523, 951], [529, 972], [536, 991], [543, 1002], [551, 1012], [556, 1020], [556, 1040], [474, 1040], [474, 1000], [478, 990], [483, 978], [491, 959], [498, 941], [504, 923], [508, 909]],
];

function robeTexture(scene) {
  const key = 'shark-articulated-robe';
  if (scene.textures.exists(key)) return key;
  const frame = scene.textures.getFrame('shark', 'character');
  const texture = scene.textures.createCanvas(key, frame.width, frame.height);
  const context = texture.getContext();
  context.save();
  context.beginPath();
  context.rect(0, 0, frame.width, frame.height);
  for (const polygon of OLD_FEET) {
    context.moveTo(...polygon[0]);
    for (const point of polygon.slice(1)) context.lineTo(...point);
    context.closePath();
  }
  context.clip('evenodd');
  context.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, frame.width, frame.height);
  context.restore();
  // One upload at creation works with both the WebGL and Canvas renderers.
  texture.refresh();
  return key;
}

function orbEmblemTexture(scene) {
  const key = 'shark-orb-emblem';
  if (scene.textures.exists(key)) return key;
  const size = ORB.radius * 2;
  const texture = scene.textures.createCanvas(key, size, size);
  const context = texture.getContext();
  context.save();
  context.beginPath();
  context.arc(ORB.radius, ORB.radius, ORB.radius, 0, Math.PI * 2);
  context.clip();
  context.drawImage(scene.textures.get('shark').getSourceImage(), ORB.x - ORB.radius, ORB.y - ORB.radius, size, size, 0, 0, size, size);
  context.restore();
  texture.refresh();
  return key;
}

// Sample smooth curves into points supported by both Phaser's Canvas and WebGL renderers.
function finOutline() {
  const points = [];
  const curve = (a, b, c, d) => {
    for (let i = 0; i < 10; i++) {
      const t = i / 10;
      const s = 1 - t;
      points.push({
        x: s * s * s * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t * t * t * d[0],
        y: s * s * s * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t * t * t * d[1],
      });
    }
  };
  curve([-10, -15], [-14, -11], [-15, -3], [-8, -1.5]);
  curve([-8, -1.5], [-1, 0.5], [9, 0], [13, -4]);
  curve([13, -4], [16, -7], [12, -13], [5, -15]);
  curve([5, -15], [0, -17], [-6, -17], [-10, -15]);
  const soleY = Math.max(...points.map((point) => point.y));
  return points.map((point) => ({ x: point.x, y: point.y - soleY }));
}

function makeFin(scene, farFoot) {
  const graphic = new Phaser.GameObjects.Graphics(scene);
  const outline = finOutline();
  const color = farFoot ? 0x4f94c5 : 0x65a9df;
  // The short upper leg stays behind the robe, so the sole never detaches.
  graphic.fillStyle(color, 1).fillRoundedRect(-8, -23, 15, 15, 5);
  graphic.fillStyle(color, 1).fillPoints(outline, true);
  graphic.lineStyle(1.8, 0x172b38, 1).strokePoints(outline, true);
  graphic.fillStyle(farFoot ? 0x72b0d9 : 0x8bc8ee, 0.65).fillEllipse(-3, -10, 15, 5);
  return graphic;
}

/**
 * The supplied shark artwork stays intact above its feet. Two small paper fins
 * move separately behind the robe; the parent Container stays on the ground.
 */
export class PaperShark extends Phaser.GameObjects.Container {
  constructor(scene, x, groundY) {
    super(scene, x, groundY);
    this.groundY = groundY;
    this._walkDistance = 0;
    this._walkBlend = 0;
    this._lastDirection = 1;
    this._stepIndex = 0;
    this._idleSeconds = 0;
    this._idlePose = sampleSharkIdle(0, 0);

    this.feet = [makeFin(scene, true), makeFin(scene, false)];
    this.body = new Phaser.GameObjects.Image(scene, 0, 0, robeTexture(scene));
    this.body.setOrigin(0.5, 1);
    this.bodyBaseScale = HEIGHT / this.body.height;
    this.body.setScale(this.bodyBaseScale);
    this.eyes = new BlinkEyes(scene, {
      texture: 'shark', frame: 'character', scale: this.bodyBaseScale, seed: 'shasha',
    });
    const lining = new Phaser.GameObjects.Graphics(scene);
    const scale = this.bodyBaseScale;
    const liningPoints = [[511, 895], [475, 1007], [554, 1007]].map(([px, py]) => ({
      x: (px - this.body.width / 2) * scale,
      y: (py - this.body.height) * scale,
    }));
    lining.fillStyle(0x671d31, 1).fillPoints(liningPoints, true);
    const frame = scene.textures.getFrame('shark', 'character');
    this.orbEmblem = new Phaser.GameObjects.Image(scene,
      (ORB.x - frame.cutX - frame.width / 2) * scale,
      (ORB.y - frame.cutY - frame.height) * scale,
      orbEmblemTexture(scene)).setScale(scale).setFlipX(true).setVisible(false);
    this.torso = new Phaser.GameObjects.Container(scene, 0, ROBE_Y, [lining, this.body, this.eyes, this.orbEmblem]);
    // Mirror the whole doll around its planted foot center. Its world position
    // remains unchanged, so changing direction cannot jerk the camera.
    this.visualRig = new Phaser.GameObjects.Container(scene, 0, 0, [...this.feet, this.torso]);
    this.add(this.visualRig);
    this.setSize(this.body.width * this.bodyBaseScale, HEIGHT);
    this.setDepth(7);
    scene.add.existing(this);
    this.resetPose();
  }

  /**
   * distance is the absolute WORLD x displacement since the last frame.
   * One landing every 70 world pixels; no movement means no phase advancement.
   */
  animate({ time = 0, deltaSeconds = 1 / 60, distance = 0, direction = 0, moving = false, reducedMotion = false } = {}) {
    const dt = Phaser.Math.Clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.1);
    const travel = moving && Number.isFinite(distance) ? Math.abs(distance) : 0;
    this.setFacing(playerFacing(this._lastDirection, direction));
    const previousStep = this._stepIndex;
    this._walkDistance += travel;
    this._stepIndex = Math.floor(this._walkDistance / STEP_LENGTH);
    const step = moving && travel > 0 && this._stepIndex > previousStep;
    const phase = (this._walkDistance % FULL_STRIDE) / FULL_STRIDE;
    const blendTarget = moving && travel > 0 ? 1 : 0;
    this._walkBlend = Phaser.Math.Linear(this._walkBlend, blendTarget, 1 - Math.exp(-dt * (blendTarget ? 13 : 15)));
    if (!moving && this._walkBlend < 0.001) this._walkBlend = 0;

    for (let i = 0; i < this.feet.length; i++) {
      const foot = this.feet[i];
      const t = (phase + i * 0.5) % 1;
      const swinging = t >= 0.5;
      const swing = swinging ? (t - 0.5) * 2 : 0;
      // A small front-view waddle keeps both feet beneath their own robe panels.
      // The old +/-35px reach crossed the feet and exposed their attachment.
      const offset = swinging
        ? FOOT_REACH * 2 * (swing * swing * (3 - 2 * swing) - 0.5)
        : FOOT_REACH * 2 * (0.5 - t * 2);
      const lift = swinging ? Math.sin(swing * Math.PI) * (reducedMotion ? 3 : 6) : 0;
      // The rig already supplies world-facing direction. Mirroring these local
      // steps again would make the left-facing character walk backwards.
      foot.x = FOOT_BASES[i] + offset * this._walkBlend;
      foot.y = -lift * this._walkBlend;
      // The graphic's bottom is y=0. Rotate only the airborne foot to keep a
      // planted foot level, with no whole-character bob needed to imply walking.
      foot.angle = swinging && !reducedMotion ? Math.sin(swing * Math.PI * 2) * 4 * this._walkBlend : 0;
    }

    const strideWave = Math.sin(phase * Math.PI * 4);
    const bounce = reducedMotion ? 0 : (1 - Math.cos(phase * Math.PI * 4)) * 0.4 * this._walkBlend;
    this._idleSeconds = moving ? 0 : this._idleSeconds + dt;
    const idleTarget = sampleSharkIdle(time, this._idleSeconds, { reducedMotion });
    for (const key of Object.keys(this._idlePose)) {
      this._idlePose[key] = reducedMotion ? idleTarget[key]
        : Phaser.Math.Linear(this._idlePose[key], idleTarget[key], 1 - Math.exp(-dt * 10));
    }
    const idleWeight = 1 - this._walkBlend;
    const idle = this._idlePose;
    this.torso.x = (reducedMotion ? 0 : Math.sin(phase * Math.PI * 2) * 0.5 * this._walkBlend) + idle.x * idleWeight;
    this.torso.y = ROBE_Y - bounce + idle.y * idleWeight;
    this.torso.angle = (reducedMotion ? 0 : 0.3 * this._walkBlend + strideWave * 0.12 * this._walkBlend) + idle.angle * idleWeight;
    this.torso.setScale(1 + (idle.scaleX - 1) * idleWeight, 1 + (idle.scaleY - 1) * idleWeight);
    this.eyes.update(time);
    this.y = this.groundY;
    return { step, bounce };
  }

  getOrbPosition() {
    // Follow the measured emblem center through torso motion and both facings.
    const point = this.orbEmblem.getWorldTransformMatrix().transformPoint(0, 0);
    return { x: point.x, y: point.y };
  }

  setFacing(facing) {
    const pose = visualFacing(facing);
    this._lastDirection = facing;
    this.visualRig.setPosition(pose.x, 0).setScale(pose.scaleX, 1);
    // Counter-flip only the circular emblem, keeping its AI text readable.
    this.orbEmblem.setVisible(facing === -1);
  }

  resetPose(time = 0) {
    this._walkDistance = 0;
    this._walkBlend = 0;
    this._stepIndex = 0;
    this._idleSeconds = 0;
    this._idlePose = sampleSharkIdle(0, 0);
    this.setFacing(1);
    this.y = this.groundY;
    this.feet.forEach((foot, index) => { foot.setPosition(FOOT_BASES[index], 0); foot.angle = 0; });
    this.body.setPosition(0, 0).setScale(this.bodyBaseScale);
    this.body.angle = 0;
    this.torso.setPosition(0, ROBE_Y).setScale(1);
    this.torso.angle = 0;
    this.eyes.reset(time);
  }
}
