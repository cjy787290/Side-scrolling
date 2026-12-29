export const RECEPTION_PUSH_TEXTURE = 'majun-glasses-push';
export const GLASSES_PUSH_PIXELS = [6, 12, 16];
const SIZE = 724;

function rimPath(context) {
  context.beginPath();
  context.moveTo(269, 355);
  context.lineTo(270, 365);
  context.bezierCurveTo(273, 387, 287, 398, 315, 398);
  context.bezierCurveTo(340, 398, 356, 388, 358, 367);
  context.bezierCurveTo(369, 359, 384, 358, 398, 368);
  context.bezierCurveTo(402, 391, 419, 399, 444, 398);
  context.bezierCurveTo(469, 397, 485, 385, 488, 365);
  context.lineTo(492, 357);
  context.lineCap = 'round';
  context.lineJoin = 'round';
}

function expand(mask, radius) {
  const result = new Uint8Array(mask.length);
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue;
    const x = p % SIZE, y = Math.floor(p / SIZE);
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius) continue;
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && xx < SIZE && yy >= 0 && yy < SIZE) result[yy * SIZE + xx] = 1;
    }
  }
  return result;
}

function retainMask(texture, mask) {
  const context = texture.getContext();
  const pixels = context.getImageData(0, 0, SIZE, SIZE);
  for (let p = 0; p < mask.length; p++) if (!mask[p]) pixels.data[p * 4 + 3] = 0;
  context.putImageData(pixels, 0, 0);
  texture.refresh();
}

function handMask(pixels) {
  // Follow the connected skin inside the original ink outline, then include
  // the outline. This excludes the cream cuff and keeps it stationary.
  const visited = new Uint8Array(SIZE * SIZE);
  const skin = new Uint8Array(SIZE * SIZE);
  const queue = [430 * SIZE + 310];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i], x = p % SIZE, y = Math.floor(p / SIZE);
    if (x < 270 || x > 375 || y < 355 || y > 490 || visited[p]) continue;
    visited[p] = 1;
    const [r, g, b] = pixels.data.subarray(p * 4, p * 4 + 3);
    if (!(r > 150 && g > 85 && b > 60 && r - g > 8 && g - b > 4)) continue;
    skin[p] = 1;
    queue.push(p - 1, p + 1, p - SIZE, p + SIZE);
  }
  return expand(skin, 3);
}

/** Bake contact frames once; runtime only switches complete raster images. */
export function prepareGlassesPushFrames(scene) {
  if (scene.textures.exists(RECEPTION_PUSH_TEXTURE)) return;
  const rest = scene.textures.getFrame('majun', 'rest');
  const push = scene.textures.getFrame('majun', 'push');
  const clean = scene.textures.getFrame('majun-face-clean');
  const make = (key) => scene.textures.createCanvas(key, SIZE, SIZE);
  const draw = (context, frame) => context.drawImage(frame.source.image, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, 0, 0, SIZE, SIZE);
  const scale = (435.64 - 311.8) / (764.86 - 562.04);
  const cleanX = 311.8 - 562.04 * scale;
  const cleanY = 346.76 - 576.5 * scale;
  const drawClean = (context) => context.drawImage(clean.source.image, cleanX, cleanY, clean.cutWidth * scale, clean.cutHeight * scale);

  const rims = make('majun-original-rims');
  const rimContext = rims.getContext();
  draw(rimContext, rest);
  const original = rimContext.getImageData(0, 0, SIZE, SIZE);
  const guide = make('majun-rim-guide');
  rimPath(guide.getContext());
  guide.getContext().lineWidth = 22;
  guide.getContext().stroke();
  const guidePixels = guide.getContext().getImageData(0, 0, SIZE, SIZE);
  const gold = new Uint8Array(SIZE * SIZE);
  for (let p = 0; p < gold.length; p++) {
    if (!guidePixels.data[p * 4 + 3]) continue;
    const [r, g, b] = original.data.subarray(p * 4, p * 4 + 3);
    if (r > 80 && g > 65 && r - g > 8 && r - g < 65 && g - b > 30) gold[p] = 1;
  }
  const metal = expand(gold, 3);
  retainMask(rims, metal);
  const reveal = make('majun-under-glasses');
  drawClean(reveal.getContext());
  retainMask(reveal, expand(metal, 2));

  const hand = make('majun-original-contact-hand');
  draw(hand.getContext(), push);
  const handShape = handMask(hand.getContext().getImageData(0, 0, SIZE, SIZE));
  retainMask(hand, handShape);
  const behindHand = make('majun-behind-contact-hand');
  draw(behindHand.getContext(), rest);
  behindHand.getContext().save();
  behindHand.getContext().beginPath();
  behindHand.getContext().rect(0, 0, SIZE, 452);
  behindHand.getContext().clip();
  drawClean(behindHand.getContext());
  behindHand.getContext().restore();
  retainMask(behindHand, expand(handShape, 1));

  const texture = scene.textures.createCanvas(RECEPTION_PUSH_TEXTURE, SIZE * GLASSES_PUSH_PIXELS.length, SIZE);
  const context = texture.getContext();
  GLASSES_PUSH_PIXELS.forEach((distance, index) => {
    context.save();
    context.translate(index * SIZE, 0);
    context.beginPath();
    context.rect(0, 0, SIZE, SIZE);
    context.clip();
    draw(context, push);
    context.drawImage(behindHand.getSourceImage(), 0, 0);
    context.drawImage(reveal.getSourceImage(), 0, 0);
    context.drawImage(rims.getSourceImage(), 0, -distance);
    // Fixed wrist at y484; only the painted hand reaches up to the moving
    // bridge. No shoulder/cuff displacement and no runtime joint tween.
    const handScaleY = 1 + distance / (484 - 366);
    context.drawImage(hand.getSourceImage(), 0, 484 * (1 - handScaleY), SIZE, SIZE * handScaleY);
    context.restore();
    texture.add('push-up-' + distance, 0, index * SIZE, 0, SIZE, SIZE);
  });
  texture.refresh();
}
