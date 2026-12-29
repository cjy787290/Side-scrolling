import ART from './liliana-expression-art.json';

const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const clamp=(v,low,high)=>Math.max(low,Math.min(high,v));
const median=(values)=>values.length?values.sort((a,b)=>a-b)[Math.floor(values.length/2)]:0;
const skin=(pixels,p)=>pixels[p]>185&&pixels[p+1]>140&&pixels[p+2]>100&&pixels[p+3]>200;

/** Local painted feature patch; its edge matches the original face palette. */
function featurePatch(base,cell,transform,region) {
  const w=base.width,h=base.height,registered=canvas(w,h),ctx=registered.getContext('2d');
  ctx.drawImage(cell,transform.x,transform.y,ART.cell*transform.scale,ART.cell*transform.scale);
  const source=ctx.getImageData(0,0,w,h),target=base.getContext('2d').getImageData(0,0,w,h);
  const deltas=[[],[],[]];
  for(let i=0;i<64;i++) {
    const angle=i*Math.PI/32;
    const x=Math.round(region.x+Math.cos(angle)*region.rx*.9),y=Math.round(region.y+Math.sin(angle)*region.ry*.9),p=(y*w+x)*4;
    if(skin(source.data,p)&&skin(target.data,p)) for(let c=0;c<3;c++) deltas[c].push(target.data[p+c]-source.data[p+c]);
  }
  const correction=deltas.map((values)=>clamp(median(values),-30,30));
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const p=(y*w+x)*4,distance=Math.hypot((x-region.x)/region.rx,(y-region.y)/region.ry);
    const alpha=clamp((1-distance)*Math.min(region.rx,region.ry)/1.5,0,1);
    if(alpha===0) {source.data[p+3]=0;continue;}
    if(skin(source.data,p)) for(let c=0;c<3;c++) source.data[p+c]=clamp(source.data[p+c]+correction[c],0,255);
    source.data[p+3]=Math.round(source.data[p+3]*alpha);
  }
  ctx.putImageData(source,0,0);
  return registered;
}

/** Extract the painted eyelid/lashes, excluding portrait skin and hair. */
function paintedEye(cell,region) {
  const size=ART.cell,pixels=cell.getContext('2d').getImageData(0,0,size,size);
  const seen=new Uint8Array(size*size),ink=new Uint8Array(size*size),edge=new Uint8Array(size*size);
  const queue=[region.seed[1]*size+region.seed[0]];
  for(let i=0;i<queue.length;i++) {
    const p=queue[i],x=p%size,y=Math.floor(p/size);
    if(x<region.bounds[0]||x>region.bounds[2]||y<region.bounds[1]||y>region.bounds[3]||seen[p]) continue;
    seen[p]=1;
    const [r,g,b,a]=pixels.data.subarray(p*4,p*4+4);
    if(a<200||r>=185||g>=150||b>=130) continue;
    ink[p]=1;
    edge[p]=edge[p-1]=edge[p+1]=edge[p-size]=edge[p+size]=1;
    queue.push(p-1,p+1,p-size,p+size);
  }
  for(let p=0;p<edge.length;p++) {
    if(!edge[p]) pixels.data[p*4+3]=0;
    else if(!ink[p]) pixels.data[p*4+3]*=clamp((235-pixels.data[p*4+1])/100,0,1);
  }
  const result=canvas(size,size);result.getContext('2d').putImageData(pixels,0,0);
  return result;
}

function happyEyePatch(base,cell,transform,region) {
  const result=canvas(base.width,base.height),ctx=result.getContext('2d');
  // Cover only the original eye silhouette; the original fringe is outside it.
  const ys=region.polygon.map(([,y])=>y),gradient=ctx.createLinearGradient(0,Math.min(...ys),0,Math.max(...ys));
  gradient.addColorStop(0,region.topSkin);gradient.addColorStop(.58,region.skin);gradient.addColorStop(1,region.bottomSkin);
  ctx.beginPath();region.polygon.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  ctx.fillStyle=ctx.strokeStyle=gradient;ctx.lineWidth=5;ctx.lineJoin='round';ctx.fill();ctx.stroke();
  const ink=paintedEye(cell,region);
  ctx.drawImage(ink,transform.x,transform.y,ART.cell*transform.scale,ART.cell*transform.scale);
  return result;
}

function originalFringe(base) {
  const w=base.width,h=base.height,pixels=base.getContext('2d').getImageData(0,0,w,h);
  const seen=new Uint8Array(w*h),mask=new Uint8Array(w*h);
  const queue=[[170,155],[190,155],[230,150],[260,160]].map(([x,y])=>y*w+x);
  for(let i=0;i<queue.length;i++) {
    const p=queue[i],x=p%w,y=Math.floor(p/w);
    if(x<125||x>285||y<130||y>191||seen[p]) continue;
    seen[p]=1;
    const [r,g,b,a]=pixels.data.subarray(p*4,p*4+4);
    if(!(a>200&&r>80&&r<225&&g>40&&g<180&&b<135&&r-g>25&&g-b>12)) continue;
    mask[p]=mask[p-1]=mask[p+1]=mask[p-w]=mask[p+w]=1;
    queue.push(p-1,p+1,p-w,p+w);
  }
  for(let p=0;p<mask.length;p++) if(!mask[p]) pixels.data[p*4+3]=0;
  const result=canvas(w,h);result.getContext('2d').putImageData(pixels,0,0);
  return result;
}

/** Keep the complete original head; only mouth/eye interiors change. */
export function prepareLilianaExpressions(scene,base) {
  const source=scene.textures.get('liliana-expressions-source').getSourceImage();
  const cells={};
  for(const name of ['focus','pleased']) {
    const cell=cells[name]=canvas(ART.cell,ART.cell);
    cell.getContext('2d').drawImage(source,ART[name].column*ART.cell,0,ART.cell,ART.cell,0,0,ART.cell,ART.cell);
  }
  const scale=(ART.referenceEyes[1][0]-ART.referenceEyes[0][0])/(ART.sourceEyes[1][0]-ART.sourceEyes[0][0]);
  const eyes={scale,x:ART.referenceEyes[0][0]-ART.sourceEyes[0][0]*scale,
    y:(ART.referenceEyes[0][1]+ART.referenceEyes[1][1]-(ART.sourceEyes[0][1]+ART.sourceEyes[1][1])*scale)/2};
  const mouth=(name)=>featurePatch(base,cells[name],{
    scale,x:ART.mouthTarget[0]-ART[name].mouth[0]*scale,y:ART.mouthTarget[1]-ART[name].mouth[1]*scale,
  },ART.mouthRegion);
  const focus=mouth('focus'),smile=mouth('pleased'),pleased=canvas(base.width,base.height),ctx=pleased.getContext('2d');
  ctx.drawImage(smile,0,0);
  for(const region of ART.eyeRegions) ctx.drawImage(happyEyePatch(base,cells.pleased,eyes,region),0,0);
  // Original fringe sits in front of the upper eyelid, including its small tips.
  ctx.drawImage(originalFringe(base),0,0);
  return {focus,pleased,smile};
}
