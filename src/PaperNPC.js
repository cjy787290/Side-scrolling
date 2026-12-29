import Phaser from 'phaser';
import { BlinkEyes } from './BlinkEyes.js';
import { sampleNpcIdle } from './ambientMotion.js';

/** A grounded paper actor; labels, shadows and proximity rings stay external. */
export class PaperNPC extends Phaser.GameObjects.Container {
  constructor(scene, npc, groundY, pose, facing) {
    super(scene, npc.x, groundY);
    this.npcId = npc.id;
    this.artHeight = npc.height;
    this.groundY = groundY;
    this.facing = facing;
    this.turnSquash = 1;
    this.body = new Phaser.GameObjects.Image(scene, 0, 0, pose.texture, pose.frame);
    this.eyes = new BlinkEyes(scene, { ...pose, originY: 1, seed: npc.id === 'liliana' ? 4819 : 9673 });
    this.idleRig = new Phaser.GameObjects.Container(scene, 0, 0, [this.body, this.eyes]);
    this.add(this.idleRig);
    this._applyArt(pose);
    this.setDepth(5);
    scene.add.existing(this);
  }

  _applyArt(pose) {
    this.pose = pose;
    this.body.setTexture(pose.texture, pose.frame).setOrigin(pose.originX, 1);
    this.baseScale = this.artHeight / this.body.height;
    this.body.setScale(this.baseScale);
    this.eyes.setPose({ ...pose, originY: 1, scale: this.baseScale });
    this.setSize(this.body.width * this.baseScale, this.artHeight);
  }

  setFacing(facing, pose, { reducedMotion = false } = {}) {
    const changed = this.pose.texture !== pose.texture || this.pose.frame !== pose.frame;
    this.facing = facing;
    if (!changed) return this;
    this._applyArt(pose);
    this.turnSquash = reducedMotion ? 1 : 0.96;
    return this;
  }

  animate(time, deltaSeconds, { reducedMotion = false, talking = false, blinkGesture = 0, blinkEnabled = true } = {}) {
    const dt = Phaser.Math.Clamp(Number.isFinite(deltaSeconds) ? deltaSeconds : 0, 0, 0.1);
    const pose = sampleNpcIdle(this.npcId, time, { reducedMotion, talking });
    this.turnSquash = reducedMotion ? 1 : Phaser.Math.Linear(this.turnSquash, 1, 1 - Math.exp(-dt * 14));
    if (1 - this.turnSquash < 0.0001) this.turnSquash = 1;
    this.idleRig.setPosition(pose.x, pose.y);
    this.idleRig.angle = pose.angle;
    this.idleRig.setScale(pose.scaleX * this.turnSquash, pose.scaleY);
    this.y = this.groundY;
    // Eyelids share the body's transform during every blink.
    this.eyes.update(time, { gestureClosure: blinkGesture, enabled: blinkEnabled });
    return pose;
  }
}
