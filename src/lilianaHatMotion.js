export const HAT_WAIT_MS = 3000;
export const HAT_PERIOD_MS = 3000;
export const HAT_DURATION_MS = 1800;
const RETURN_STEP_MS = 50;
const SEQUENCE = [
  [135,'reach-low'],[270,'reach-mid'],[405,'reach-high'],[540,'touch'],
  [675,'lift-small'],[938,'lift-full'],[1065,'lift-small'],[1185,'touch'],
  [1305,'reach-high'],[1440,'release'],[1583,'reach-mid'],[1733,'reach-low'],[1800,'rest'],
];
const RETURN = {
  'lift-full':['lift-small','touch','reach-high','release','reach-mid','reach-low','rest'],
  'lift-small':['touch','reach-high','release','reach-mid','reach-low','rest'],
  touch:['reach-high','release','reach-mid','reach-low','rest'],
  release:['reach-mid','reach-low','rest'],
  'reach-high':['release','reach-mid','reach-low','rest'], 'reach-mid':['reach-low','rest'], 'reach-low':['rest'], rest:[],
};

export function createHatGesture(time = 0) {
  const now = Number.isFinite(time) ? Math.max(0,time) : 0;
  return { nextAt:now+HAT_WAIT_MS, startedAt:null, returningAt:null, returnFrames:[], lastAt:now, frame:'rest' };
}

function blinkAt(elapsed) {
  if(elapsed<690||elapsed>=890) return 0;
  if(elapsed<750) return (elapsed-690)/60;
  if(elapsed<790) return 1;
  return 1-(elapsed-790)/100;
}

function expressionAt(elapsed) {
  if(elapsed<675) return 'focus';
  if(elapsed<938) return 'pleased';
  if(elapsed<1440) return 'smile';
  return 'neutral';
}

export function updateHatGesture(previous, time, {allowed = true, immediate = false} = {}) {
  if(!Number.isFinite(time)||time<0) return {state:previous,frame:previous.frame,active:previous.frame!=='rest',returning:previous.returningAt!==null,blink:0,expression:'neutral'};
  let state = {...previous,lastAt:time};
  if(immediate||time<previous.lastAt||time-previous.lastAt>1000) {
    state=createHatGesture(time);
    return {state,frame:'rest',active:false,returning:false,blink:0,expression:'neutral'};
  }
  if(state.startedAt===null) {
    if(!allowed) state.nextAt=time+HAT_WAIT_MS;
    else if(time>=state.nextAt) state.startedAt=state.nextAt;
  }
  if(state.startedAt===null) return {state,frame:'rest',active:false,returning:false,blink:0,expression:'neutral'};
  const elapsed=time-state.startedAt;
  if(state.returningAt===null&&!allowed) {
    const frame=SEQUENCE.find(([end])=>elapsed<end)?.[1]??'rest';
    state.returningAt=time;
    state.returnFrames=[frame,...RETURN[frame]];
  }
  let frame,blink=0;
  if(state.returningAt!==null) {
    const index=Math.min(state.returnFrames.length-1,Math.floor((time-state.returningAt)/RETURN_STEP_MS));
    frame=state.returnFrames[index];
  } else {
    frame=SEQUENCE.find(([end])=>elapsed<end)?.[1]??'rest';
    blink=blinkAt(elapsed);
  }
  if(frame==='rest') {
    const nextAt=state.returningAt!==null?time+HAT_WAIT_MS:state.startedAt+HAT_PERIOD_MS;
    state={...createHatGesture(time),nextAt};
    return {state,frame,active:false,returning:false,blink:0,expression:'neutral'};
  }
  state.frame=frame;
  return {state,frame,active:true,returning:state.returningAt!==null,blink,
    expression:state.returningAt!==null?'smile':expressionAt(elapsed)};
}
