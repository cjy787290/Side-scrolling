import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHatGesture,updateHatGesture,HAT_PERIOD_MS,HAT_WAIT_MS,HAT_DURATION_MS} from '../src/lilianaHatMotion.js';

function tick(state,to,options={}) {
  let result;
  for(let at=state.lastAt+20;at<to;at+=20) {result=updateHatGesture(state,at,options);state=result.state;}
  return updateHatGesture(state,to,options);
}

test('faster both-hand adjustment finishes in 1.8s and repeats every three seconds',()=>{
  assert.equal(HAT_PERIOD_MS,3000);
  assert.equal(HAT_DURATION_MS,1800);
  let r=tick(createHatGesture(),HAT_WAIT_MS-10); assert.equal(r.frame,'rest');
  r=tick(r.state,HAT_WAIT_MS); const started=r.state.startedAt;assert.equal(r.frame,'reach-low');
  r=tick(r.state,started+450);assert.equal(r.frame,'touch');
  r=tick(r.state,started+750);assert.equal(r.frame,'lift-full');assert.equal(r.blink,1);
  r=tick(r.state,started+HAT_DURATION_MS);assert.equal(r.frame,'rest');assert.equal(r.state.nextAt,started+HAT_PERIOD_MS);
  r=tick(r.state,started+HAT_PERIOD_MS+30);assert.equal(r.frame,'reach-low');
  assert.equal(r.state.startedAt,started+HAT_PERIOD_MS,'a late render must not shift the next three-second slot');
});

test('approach or dialogue retracts through painted poses before turning',()=>{
  let r=tick(createHatGesture(),HAT_WAIT_MS+750);assert.equal(r.frame,'lift-full');
  r=updateHatGesture(r.state,HAT_WAIT_MS+770,{allowed:false});assert.equal(r.returning,true);assert.equal(r.frame,'lift-full');
  const frames=[];
  for(let at=HAT_WAIT_MS+790;at<=HAT_WAIT_MS+1170;at+=20) {r=updateHatGesture(r.state,at,{allowed:false});frames.push(r.frame);}
  assert.ok(frames.includes('touch'));assert.ok(frames.includes('reach-mid'));assert.equal(r.frame,'rest');
  r=tick(r.state,14000,{allowed:false});assert.equal(r.frame,'rest');
});

test('retract finishes even if the player moves away halfway through it',()=>{
  let r=tick(createHatGesture(),HAT_WAIT_MS+450);assert.equal(r.frame,'touch');
  r=updateHatGesture(r.state,HAT_WAIT_MS+470,{allowed:false});
  r=tick(r.state,HAT_WAIT_MS+850,{allowed:true});assert.equal(r.frame,'rest');assert.ok(r.state.nextAt>HAT_WAIT_MS*2);
});

test('reduced motion, room gaps and clock reset restore the relaxed pose',()=>{
  const active=tick(createHatGesture(),HAT_WAIT_MS+750).state;
  for(const [at,options] of [[HAT_WAIT_MS+770,{immediate:true}],[10000,{}],[100,{}]]) {
    const r=updateHatGesture(active,at,options);assert.equal(r.frame,'rest');assert.equal(r.active,false);assert.equal(r.blink,0);
  }
});

test('blocked idle waits a full interval after it becomes available',()=>{
  let r=tick(createHatGesture(),10000,{allowed:false});
  r=tick(r.state,10000+HAT_WAIT_MS-20);assert.equal(r.frame,'rest');
  r=tick(r.state,10000+HAT_WAIT_MS);assert.equal(r.frame,'reach-low');
});

test('expression follows attention, happy eyes, reopened smile, then the original face',()=>{
  let r=tick(createHatGesture(),HAT_WAIT_MS-10);assert.equal(r.expression,'neutral');
  r=tick(r.state,HAT_WAIT_MS+450);assert.equal(r.expression,'focus');
  r=tick(r.state,HAT_WAIT_MS+750);assert.equal(r.expression,'pleased');
  r=tick(r.state,HAT_WAIT_MS+1100);assert.equal(r.expression,'smile');
  r=tick(r.state,HAT_WAIT_MS+1500);assert.equal(r.expression,'neutral');
  r=tick(r.state,HAT_WAIT_MS+HAT_DURATION_MS);assert.equal(r.expression,'neutral');
  r=tick(r.state,HAT_WAIT_MS+HAT_PERIOD_MS+50);assert.equal(r.expression,'focus');
});

test('interrupting happy eyes reopens them and resets expression after withdrawal or motion reduction',()=>{
  let r=tick(createHatGesture(),HAT_WAIT_MS+750);assert.equal(r.expression,'pleased');
  const held=r.state;
  r=updateHatGesture(r.state,HAT_WAIT_MS+760,{allowed:false});assert.equal(r.expression,'smile');
  r=tick(r.state,HAT_WAIT_MS+1160,{allowed:false});assert.equal(r.frame,'rest');assert.equal(r.expression,'neutral');
  for(const [at,options] of [[HAT_WAIT_MS+760,{immediate:true}],[10000,{}],[0,{}]]) {
    r=updateHatGesture(held,at,options);assert.equal(r.expression,'neutral');
  }
});

const ART=JSON.parse(readFileSync(new URL('../src/liliana-hat-art.json',import.meta.url),'utf8'));
// Compare registered hand landmarks from the actual artwork, independently of
// sequence order. Source y increases downward; both hands must keep descending.
function handHeights(frame) {
  if(frame==='rest') return [Infinity,Infinity];
  const pose=ART.frames.find(({name})=>name===frame);
  const y=(ART.referenceEyes[0][1]+ART.referenceEyes[1][1]-(pose.eyes[0][1]+pose.eyes[1][1])*ART.armScale)/2;
  return pose.arms.map((arm)=>y+arm.seed[1]*ART.armScale+(arm.offset?.[1]??0));
}

test('after holding the brim, normal playback only lowers the hands',()=>{
  let r=tick(createHatGesture(),HAT_WAIT_MS+800),height=handHeights(r.frame);
  for(let at=HAT_WAIT_MS+820;at<=HAT_WAIT_MS+HAT_DURATION_MS;at+=20) {
    r=updateHatGesture(r.state,at);
    const next=handHeights(r.frame);
    assert.ok(next.every((y,i)=>y>=height[i]),`hands reversed upward: ${r.frame}`);
    height=next;
  }
  assert.equal(r.frame,'rest');
});

test('an interrupted lowering gesture never raises the hands back to the brim',()=>{
  for(const elapsed of [800,1000,1100,1220,1350,1490,1630]) {
    let r=tick(createHatGesture(),HAT_WAIT_MS+elapsed),height=handHeights(r.frame);
    const start=HAT_WAIT_MS+elapsed+10;
    for(let at=start;at<=start+400;at+=10) {
      r=updateHatGesture(r.state,at,{allowed:false});
      const next=handHeights(r.frame);
      assert.ok(next.every((y,i)=>y>=height[i]),`interrupted ${elapsed}ms gesture reversed upward: ${r.frame}`);
      height=next;
    }
    assert.equal(r.frame,'rest');
  }
});
