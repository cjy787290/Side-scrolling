import Phaser from 'phaser';
import { BlinkEyes } from './BlinkEyes.js';
import { sampleGlassesGesture } from './receptionMotion.js';
import { prepareReceptionFrames, receptionArtwork } from './receptionFrames.js';

/** Complete raster poses and contact frames, seated below the counter. */
export class PaperMajun extends Phaser.GameObjects.Container {
  constructor(scene, npc, seatY) {
    super(scene, npc.x, seatY);
    this.baseScale = npc.height / 724;
    prepareReceptionFrames(scene);
    this.pose = 'rest';
    this.body = new Phaser.GameObjects.Image(scene, 0, 0, 'majun', this.pose).setOrigin(0);
    this.eyes = new BlinkEyes(scene, { texture: 'majun', frame: this.pose, originX: 0, originY: 0, seed: 23817 });
    this.paper = new Phaser.GameObjects.Container(scene, -362 * this.baseScale, -724 * this.baseScale,
      [this.body, this.eyes]).setScale(this.baseScale);
    this.rig = new Phaser.GameObjects.Container(scene, 0, 0, [this.paper]);
    this.add(this.rig);
    this.blinkCount = 0;
    this.lastClosure = 0;
    this.setDepth(3).setVisible(false);
    scene.add.existing(this);
    this.animate(0);
  }

  animate(time, { reducedMotion = false, talking = false } = {}) {
    this.gesture = sampleGlassesGesture(time, { reducedMotion });
    if (this.pose !== this.gesture.frame) {
      this.pose = this.gesture.frame;
      const art = receptionArtwork(this.pose);
      this.body.setTexture(art.texture, art.frame);
      // Update eyelids without restarting the independent blink schedule.
      this.eyes.setPose({ ...art, originX: 0, originY: 0 });
    }
    const breath = reducedMotion ? 0 : Math.sin(time / 1050) * (talking ? .55 : 1);
    this.rig.setScale(1, 1 + breath * .0025);
    const closure = this.eyes.update(time);
    if (closure >= .9 && this.lastClosure < .9) this.blinkCount++;
    this.lastClosure = closure;
  }
}
