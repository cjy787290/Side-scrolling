import ART from './reception-art.json';
import { prepareGlassesPushFrames, RECEPTION_PUSH_TEXTURE } from './receptionGlassesFrames.js';

export const RECEPTION_EXTRA_TEXTURE = 'majun-inbetween-poses';
const EXTRA_FRAMES = new Set(ART.frames.map(({ name }) => name));

function paintedHand(scene, extra, pose) {
  const key = `majun-reach-hand-${pose.name}`;
  if (scene.textures.exists(key)) return scene.textures.get(key);
  const size = ART.cell;
  const texture = scene.textures.createCanvas(key, size, size);
  const context = texture.getContext();
  context.drawImage(extra.source.image, pose.column * size, pose.row * size, size, size, 0, 0, size, size);
  const pixels = context.getImageData(0, 0, size, size);
  const visited = new Uint8Array(size * size);
  const outline = new Uint8Array(size * size);
  const queue = [pose.skinSeed[1] * size + pose.skinSeed[0]];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i], x = p % size, y = Math.floor(p / size);
    if (x < 150 || x > 275 || y < 230 || y > 450 || visited[p]) continue;
    visited[p] = 1;
    const [r, g, b, a] = pixels.data.subarray(p * 4, p * 4 + 4);
    if (!(a > 200 && r > 150 && g > 85 && b > 60 && r - g > 8 && g - b > 4)) continue;
    // Include the existing ink outline, preserving the entire painted finger
    // where it crosses the fixed head/torso boundary.
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy <= 9) outline[(y + dy) * size + x + dx] = 1;
    }
    queue.push(p - 1, p + 1, p - size, p + size);
  }
  for (let p = 0; p < outline.length; p++) if (!outline[p]) pixels.data[p * 4 + 3] = 0;
  context.putImageData(pixels, 0, 0);
  texture.refresh();
  return texture;
}

export function receptionArtwork(frame) {
  if (frame.startsWith('push-up-')) return { texture: RECEPTION_PUSH_TEXTURE, frame };
  return { texture: EXTRA_FRAMES.has(frame) ? RECEPTION_EXTRA_TEXTURE : 'majun', frame };
}

/** Cache complete, registered raster poses once; playback never rotates limbs. */
export function prepareReceptionFrames(scene) {
  prepareGlassesPushFrames(scene);
  if (scene.textures.exists(RECEPTION_EXTRA_TEXTURE)) return;
  const base = scene.textures.getFrame('majun', 'rest');
  const extra = scene.textures.getFrame('majun-inbetweens');
  const texture = scene.textures.createCanvas(RECEPTION_EXTRA_TEXTURE, 724 * ART.frames.length, 724);
  const context = texture.getContext();
  ART.frames.forEach((pose, index) => {
    const scale = (ART.referenceEyes[1][0] - ART.referenceEyes[0][0]) / (pose.eyes[1][0] - pose.eyes[0][0]);
    const x = ART.referenceEyes[0][0] - pose.eyes[0][0] * scale;
    const referenceY = (ART.referenceEyes[0][1] + ART.referenceEyes[1][1]) / 2;
    const y = referenceY - (pose.eyes[0][1] + pose.eyes[1][1]) / 2 * scale;
    const drawPose = () => context.drawImage(extra.source.image,
      pose.column * ART.cell, pose.row * ART.cell, ART.cell, ART.cell,
      x, y, ART.cell * scale, ART.cell * scale);
    const hand = paintedHand(scene, extra, pose);
    context.save();
    context.translate(index * 724, 0);
    context.beginPath();
    context.rect(0, 0, 724, 724);
    context.clip();
    context.drawImage(base.source.image, base.cutX, base.cutY, 724, 724, 0, 0, 724, 724);
    // Preserve the original head, hat, face, and unchanged right half. Replace
    // the complete painted left-side pose, not individual articulated pieces.
    context.clearRect(0, 470, 350, 254);
    context.save();
    context.beginPath();
    context.rect(0, 470, 350, 254);
    context.clip();
    drawPose();
    context.restore();
    context.drawImage(hand.getSourceImage(), x, y, ART.cell * scale, ART.cell * scale);
    context.restore();
    texture.add(pose.name, 0, index * 724, 0, 724, 724);
  });
  texture.refresh();
}
