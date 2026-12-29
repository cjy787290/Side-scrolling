import ART from './liliana-hat-art.json';
import {prepareLilianaExpressions} from './lilianaExpressions.js';

export const LILIANA_HAT_TEXTURE = 'liliana-hat-poses';
export const HAT_EXPRESSIONS=['neutral','focus','pleased','smile'];
export const lilianaHatFrame=(frame,expression='neutral')=>expression==='neutral'?frame:`${frame}:${expression}`;
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width:w, height:h });
const polygon = (ctx, points) => {
  ctx.beginPath();
  points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
};

function registration(eyes, fixedScale) {
  const scale = fixedScale ?? (ART.referenceEyes[1][0]-ART.referenceEyes[0][0])/(eyes[1][0]-eyes[0][0]);
  return { scale, x:(ART.referenceEyes[0][0]+ART.referenceEyes[1][0]-(eyes[0][0]+eyes[1][0])*scale)/2,
    y:(ART.referenceEyes[0][1]+ART.referenceEyes[1][1]-(eyes[0][1]+eyes[1][1])*scale)/2 };
}

// Follow connected skin, including its ink outline. No rectangular finger cut.
function handMask(source, seed, bounds) {
  const size=source.width, ctx=source.getContext('2d');
  const pixels=ctx.getImageData(0,0,size,size), seen=new Uint8Array(size*size), mask=new Uint8Array(size*size);
  const skin=(p)=>{const [r,g,b,a]=pixels.data.subarray(p*4,p*4+4);return a>200&&r>150&&g>85&&b>60&&r-g>8&&g-b>4;};
  let start=seed[1]*size+seed[0];
  if(!skin(start)) {
    const candidates=[];
    for(let dy=-8;dy<=8;dy++) for(let dx=-8;dx<=8;dx++) candidates.push([dx*dx+dy*dy,(seed[1]+dy)*size+seed[0]+dx]);
    start=candidates.sort((a,b)=>a[0]-b[0]).find(([,p])=>skin(p))?.[1];
  }
  if(start===undefined) throw new Error('Missing Liliana hand skin at '+seed);
  const queue=[start]; let top=size;
  for(let i=0;i<queue.length;i++) {
    const p=queue[i],x=p%size,y=Math.floor(p/size);
    if(x<bounds[0]||x>bounds[1]||y<bounds[2]||y>bounds[3]||seen[p]) continue;
    seen[p]=1;
    if(!skin(p)) continue;
    top=Math.min(top,y);
    for(let dy=-3;dy<=3;dy++) for(let dx=-3;dx<=3;dx++) if(dx*dx+dy*dy<=9) mask[(y+dy)*size+x+dx]=1;
    queue.push(p-1,p+1,p-size,p+size);
  }
  const result=canvas(size,size);
  for(let p=0;p<mask.length;p++) if(!mask[p]) pixels.data[p*4+3]=0;
  result.getContext('2d').putImageData(pixels,0,0);
  return {image:result,top};
}

function hatMask(base) {
  const w=ART.width,h=ART.height,ctx=base.getContext('2d'),pixels=ctx.getImageData(0,0,w,h);
  const bottom=new Int16Array(w).fill(-1);
  for(let y=0;y<207;y++) for(let x=0;x<w;x++) {
    const p=y*w+x,[r,g,b,a]=pixels.data.subarray(p*4,p*4+4);
    const purple=(b>g+4&&b>r)||(r>g+10&&b>g+10);
    const gold=y<145&&r>g+10&&g>b+20&&(r-g)<.8*(g-b);
    if(a<20||(!purple&&!gold)) continue;
    bottom[x]=Math.max(bottom[x],y);
  }
  // Keep the entire inked silhouette, including neutral highlights and dark
  // outlines inside the hat, instead of leaving stationary colour-mask holes.
  for(let x=0;x<w;x++) {
    let edge=-1;
    for(let dx=-2;dx<=2;dx++) if(x+dx>=0&&x+dx<w) edge=Math.max(edge,bottom[x+dx]);
    if(x<75) edge=210; // Outer left brim contains dark ink without a purple core.
    for(let y=0;y<h;y++) if(edge<0||y>edge+3) pixels.data[(y*w+x)*4+3]=0;
  }
  const result=canvas(w,h);result.getContext('2d').putImageData(pixels,0,0);
  return result;
}

/** Build complete raster poses once. Runtime playback only changes frames. */
export function prepareLilianaHatFrames(scene) {
  if(scene.textures.exists(LILIANA_HAT_TEXTURE)) return;
  const w=ART.width,h=ART.height,base=canvas(w,h),baseContext=base.getContext('2d');
  const original=scene.textures.getFrame('liliana','character');
  baseContext.drawImage(original.source.image,original.cutX,original.cutY,w,h,0,0,w,h);
  const expressions=prepareLilianaExpressions(scene,base);
  const hat=hatMask(base), eraseHat=canvas(w,h),eraseContext=eraseHat.getContext('2d');
  const erasePixels=hat.getContext('2d').getImageData(0,0,w,h);
  for(let p=3;p<erasePixels.data.length;p+=4) if(erasePixels.data[p]) erasePixels.data[p]=255;
  eraseContext.putImageData(erasePixels,0,0);
  const clean=canvas(w,h),cleanContext=clean.getContext('2d');
  const cleanArt=scene.textures.get('liliana-hat-clean').getSourceImage(), reg=registration(ART.cleanEyes);
  cleanContext.drawImage(cleanArt,reg.x,reg.y,cleanArt.width*reg.scale,cleanArt.height*reg.scale);
  cleanContext.globalCompositeOperation='destination-in';cleanContext.drawImage(hat,0,0);
  const source=scene.textures.get('liliana-hat-source').getSourceImage();
  const texture=scene.textures.createCanvas(LILIANA_HAT_TEXTURE,w*ART.frames.length,h*HAT_EXPRESSIONS.length),out=texture.getContext();
  ART.frames.forEach((pose,index)=>{
    const cell=canvas(Math.ceil(ART.cell),Math.ceil(ART.cell)),cellContext=cell.getContext('2d');
    cellContext.drawImage(source,pose.column*ART.cell,pose.row*ART.cell,ART.cell,ART.cell,0,0,ART.cell,ART.cell);
    const arms=pose.arms.map((part)=>{
      const hand=handMask(cell,part.seed,part.bounds), arm=canvas(cell.width,cell.height),armContext=arm.getContext('2d');
      armContext.save();polygon(armContext,part.polygon);armContext.clip();
      // Hands are restored above the fixed head; exclude generated hat/hair.
      if(hand.top<180) {armContext.beginPath();armContext.rect(0,hand.top+29,cell.width,cell.height);armContext.clip();}
      armContext.drawImage(cell,0,0);armContext.restore();
      return {hand,arm,offset:part.offset??[0,0]};
    });
    const r=registration(pose.eyes,ART.armScale),x=r.x,y=r.y;
    const frame=canvas(w,h),ctx=frame.getContext('2d');
    ctx.drawImage(base,0,0);
    ctx.save();ctx.globalCompositeOperation='destination-out';
    polygon(ctx,[[0,270],[132,270],[151,306],[137,342],[126,389],[0,410]]);ctx.fill();ctx.restore();
    ctx.save();ctx.globalCompositeOperation='destination-out';
    polygon(ctx,[[258,265],[390,250],[390,405],[276,405],[265,350],[255,290]]);ctx.fill();ctx.restore();
    for(const {arm,offset} of arms) ctx.drawImage(arm,x+offset[0],y+offset[1],cell.width*r.scale,cell.height*r.scale);
    // Restore the exact face, hair and hat pixels, with the new hand on top.
    ctx.drawImage(base,0,0,w,250,0,0,w,250);
    ctx.drawImage(base,0,250,310,24,0,250,310,24);
    if(pose.lift) {
      ctx.globalCompositeOperation='destination-out';ctx.drawImage(eraseHat,0,0);
      ctx.globalCompositeOperation='source-over';ctx.drawImage(clean,0,0);
      // Anchor the hat tip so lifting its brim cannot clip the tight source
      // frame at the top. A two-percent adjustment is baked into the bitmap.
      ctx.save();ctx.scale(1,1-pose.lift/207);ctx.drawImage(hat,0,0);ctx.restore();
    }
    HAT_EXPRESSIONS.forEach((expression,row)=>{
      const variant=canvas(w,h),variantContext=variant.getContext('2d');
      variantContext.drawImage(frame,0,0);
      if(expressions[expression]) variantContext.drawImage(expressions[expression],0,0);
      for(const {hand,offset} of arms) variantContext.drawImage(hand.image,x+offset[0],y+offset[1],cell.width*r.scale,cell.height*r.scale);
      out.drawImage(variant,index*w,row*h);
      texture.add(lilianaHatFrame(pose.name,expression),0,index*w,row*h,w,h);
    });
  });
  texture.refresh();
}
