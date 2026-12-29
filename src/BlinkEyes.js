import Phaser from 'phaser';
import EYE_ART from './eye-art.json';
import { createBlinkState, updateBlink } from './ambientMotion.js';

const LID_STAGES = [0.42, 0.76, 1];

function shade(hex, amount) {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  const rgb = [value >> 16 & 255, value >> 8 & 255, value & 255];
  return `rgb(${rgb.map((channel) => Math.round(channel + (amount > 0 ? 255 - channel : channel) * amount)).join(',')})`;
}

function eyeDefinition(texture, frame) {
  // The articulated shark texture removes only the old feet. Its face keeps
  // exactly the coordinates of the original, tightly cropped character frame.
  if (texture === 'shark-articulated-robe') return EYE_ART.shark?.character;
  if (texture === 'liliana-hat-poses') return EYE_ART.liliana?.character;
  // Registered in-between poses reuse the exact original face pixels.
  if (texture === 'majun-inbetween-poses' || texture === 'majun-glasses-push') return EYE_ART.majun?.rest;
  return EYE_ART[texture]?.[frame];
}

/** Draw an eyelid patch in source pixels, cached once per eye and closure. */
function eyelidTexture(scene, poseKey, index, eye, stage) {
  const key = `blink-${poseKey}-${index}-${stage}`;
  if (scene.textures.exists(key)) return key;
  const pad = 3;
  const width = Math.ceil(eye.rx * 2 + pad * 2);
  const height = Math.ceil(eye.ry * 2 + pad * 2);
  const texture = scene.textures.createCanvas(key, width, height);
  const context = texture.getContext();
  context.translate(width / 2, height / 2);
  context.save();
  context.beginPath();
  context.ellipse(0, 0, eye.rx, eye.ry, 0, 0, Math.PI * 2);
  context.clip();
  const skin = eye.skin || '#D5EDFA';
  const gradient = context.createLinearGradient(0, -eye.ry, 0, eye.ry);
  gradient.addColorStop(0, eye.topSkin || shade(skin, -0.025));
  gradient.addColorStop(0.58, skin);
  gradient.addColorStop(1, eye.bottomSkin || shade(skin, 0.025));
  context.fillStyle = gradient;

  if (stage === 1) {
    context.fillRect(-width / 2, -height / 2, width, height);
    // A relaxed, shallow lower arc reads as a closed eye at gameplay scale.
    context.beginPath();
    context.moveTo(-eye.rx * 0.82, eye.ry * 0.1);
    context.quadraticCurveTo(0, eye.ry * 0.39, eye.rx * 0.82, eye.ry * 0.1);
  } else {
    // The upper lid does most of the travelling. A smaller lower lid leaves
    // the source pupil visible through a narrowing slit, rather than shrinking
    // or vertically stretching the painted eyes.
    const upper = -eye.ry + stage * eye.ry * 1.1;
    const lower = eye.ry - stage * eye.ry * 0.9;
    context.beginPath();
    context.moveTo(-width / 2, -height / 2);
    context.lineTo(width / 2, -height / 2);
    context.lineTo(width / 2, upper);
    context.quadraticCurveTo(0, upper + eye.ry * 0.17, -width / 2, upper);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-width / 2, height / 2);
    context.lineTo(width / 2, height / 2);
    context.lineTo(width / 2, lower);
    context.quadraticCurveTo(0, lower - eye.ry * 0.06, -width / 2, lower);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(-width / 2, upper);
    context.quadraticCurveTo(0, upper + eye.ry * 0.17, width / 2, upper);
  }
  context.strokeStyle = eye.line || '#382B2C';
  context.lineWidth = Math.max(2, eye.ry * 0.065);
  context.lineCap = 'round';
  context.stroke();
  context.restore();
  texture.refresh();
  return key;
}

/**
 * An optional overlay beside an artwork Image. It shares the image's source
 * coordinates, origin and scale; its parent supplies breathing and facing.
 * Outside the brief blink the overlay is completely hidden, leaving the
 * original artwork untouched. This Container does not add itself to a Scene.
 */
export class BlinkEyes extends Phaser.GameObjects.Container {
  constructor(scene, { texture, frame = '__BASE', originX = 0.5, originY = 1, scale = 1, seed = 1 }) {
    super(scene, 0, 0);
    this.seed = seed;
    this.blinkState = createBlinkState(seed, 0);
    this.closure = 0;
    this._poseKey = null;
    this._eyes = [];
    this._stage = -1;
    this.setPose({ texture, frame, originX, originY, scale });
    this.setVisible(false);
  }

  setPose({ texture, frame = '__BASE', originX = 0.5, originY = 1, scale = 1 }) {
    const art = eyeDefinition(texture, frame);
    const source = this.scene.textures.getFrame(texture, frame);
    const poseKey = `${texture}-${frame}`;
    if (poseKey !== this._poseKey) {
      this.removeAll(true);
      this._eyes = (art?.eyes || []).map((eye, index) => {
        const textures = LID_STAGES.map((stage) => eyelidTexture(this.scene, poseKey, index, eye, stage));
        const image = new Phaser.GameObjects.Image(this.scene, 0, 0, textures[0]);
        this.add(image);
        return { eye, image, textures };
      });
      this._poseKey = poseKey;
      this._stage = -1;
    }
    const width = source?.realWidth || source?.width || 0;
    const height = source?.realHeight || source?.height || 0;
    for (const { eye, image } of this._eyes) {
      image.setPosition(eye.x - width * originX, eye.y - height * originY);
    }
    this.setScale(scale);
    this._renderClosure();
    return this;
  }

  update(time, { enabled = true, gestureClosure = 0 } = {}) {
    const result = updateBlink(this.blinkState, time, { enabled });
    this.blinkState = result.state;
    this.closure = Math.max(result.closure, enabled && Number.isFinite(gestureClosure) ? Math.max(0,Math.min(1,gestureClosure)) : 0);
    this._renderClosure();
    return this.closure;
  }

  reset(time = 0) {
    this.blinkState = createBlinkState(this.seed, time);
    this.closure = 0;
    this._renderClosure();
    return this;
  }

  _renderClosure() {
    const visible = this._eyes.length > 0 && this.closure >= 0.15;
    this.setVisible(visible);
    if (!visible) return;
    const stage = this.closure >= 0.9 ? 2 : this.closure >= 0.58 ? 1 : 0;
    if (stage === this._stage) return;
    for (const { image, textures } of this._eyes) image.setTexture(textures[stage]);
    this._stage = stage;
  }
}
