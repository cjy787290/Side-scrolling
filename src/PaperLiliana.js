import { PaperNPC } from './PaperNPC.js';
import { prepareLilianaHatFrames, LILIANA_HAT_TEXTURE, lilianaHatFrame } from './lilianaHatFrames.js';
import { createHatGesture, updateHatGesture } from './lilianaHatMotion.js';

export class PaperLiliana extends PaperNPC {
  constructor(scene,npc,groundY,pose,facing) {
    super(scene,npc,groundY,pose,facing);
    prepareLilianaHatFrames(scene);
    this.normalPose=pose;
    this.requestedFacing=facing;
    this.hatState=createHatGesture(scene.animationTime);
    this.hatFrame='rest';
    this.hatExpression='neutral';
    this.hatReturning=false;
  }

  setFacing(facing,pose,options={}) {
    this.requestedFacing=facing;
    this.normalPose=pose;
    if(this.hatFrame==='rest') super.setFacing(facing,pose,options);
    return this;
  }

  animate(time,deltaSeconds,options={}) {
    const {reducedMotion=false,talking=false,hatAllowed=true}=options;
    const result=updateHatGesture(this.hatState,time,{
      allowed:this.requestedFacing===0&&!talking&&hatAllowed&&!reducedMotion,
      immediate:reducedMotion,
    });
    this.hatState=result.state;
    this.hatReturning=result.returning;
    if(result.frame!==this.hatFrame||result.expression!==this.hatExpression) {
      this.hatFrame=result.frame;
      this.hatExpression=result.expression;
      if(result.frame==='rest') {
        const turned=this.facing!==this.requestedFacing;
        this.facing=this.requestedFacing;
        this._applyArt(this.normalPose);
        if(turned) this.turnSquash=reducedMotion?1:.96;
      } else this._applyArt({texture:LILIANA_HAT_TEXTURE,frame:lilianaHatFrame(result.frame,result.expression),originX:.5});
    }
    // Painted smiling eyes already close naturally; the normal blink clock
    // keeps advancing without adding a second eyelid over this expression.
    return super.animate(time,deltaSeconds,{...options,blinkGesture:result.blink,blinkEnabled:result.expression!=='pleased'});
  }
}
