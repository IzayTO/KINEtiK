import {clamp} from './physics.js';
const capture=(element,id)=>{try{element.setPointerCapture(id);}catch{/* A cancelled pointer may already have left the document. */}};
export class Input {
  constructor(canvas,params,onPause,onReset){
    this.canvas=canvas;this.params=params;this.keys=new Set();this.x=0;this.z=0;
    this.yaw=0;this.pitch=0;this.active=false;this.touchMode=matchMedia('(pointer: coarse)').matches;
    this.fire=false;this.aim=false;this.sprintToggle=false;this.aimToggle=false;this.crouchToggle=false;
    this.jumpQueued=false;this.slideQueued=false;this.touchMove={x:0,z:0};this.lookDX=0;this.lookDY=0;
    this.joystickId=null;this.lookId=null;this.firePointers=new Set();this.buttons=new Map();this.actions=[];this.fireQueued=false;this.releaseQueued=null;this.throwArmed=false;this.remoteMode=false;this.actionADS=true;this.preferences=null;this.onAssist=null;
    this.joy=document.querySelector('#joystick');this.knob=document.querySelector('#stick');
    this.lookArea=document.querySelector('#look-area');
    document.body.classList.toggle('touch',this.touchMode);
    window.addEventListener('keydown',e=>{
      if(e.target.matches('input,select,textarea'))return;
      if(['Space','ControlLeft','ControlRight','ArrowUp','ArrowDown','Tab'].includes(e.code))e.preventDefault();
      if(e.code==='Escape'){onPause();return;}
      if(e.code==='KeyP'||e.code==='Tab'){e.preventDefault();onPause(true);return;}
      if(!this.active)return;
      if(e.code==='Home'&&!e.repeat)onReset();
      const action={BracketLeft:'dummy-prev',BracketRight:'dummy-next',KeyY:'equip-dummy',KeyO:'thermal',KeyL:'flashlight',KeyI:'inspect',KeyK:'atomic',KeyJ:'airstrike',KeyX:'rc',KeyM:'drone',Digit9:'thor',KeyU:'equip-rocket',KeyG:'equip-grenade',KeyT:'equip-molotov',KeyN:'equip-gas',KeyV:'antidote',KeyR:'reload',KeyQ:'ping',KeyB:'mode',KeyH:'assist',KeyF:'autofire',Digit4:'bandage',Digit5:'mini',Digit1:'slot0',Digit2:'slot1',Digit3:'slot2',Digit6:'slot3',Digit7:'slot4',KeyZ:'scope-zoom'}[e.code];if(action&&!e.repeat)this.actions.push(action);
      if(e.code==='Space'&&!e.repeat)this.jumpQueued=true;
      if(['KeyC','ControlLeft','ControlRight'].includes(e.code)&&!e.repeat)this.slideQueued=true;
      this.keys.add(e.code);
    });
    window.addEventListener('keyup',e=>this.keys.delete(e.code));
    window.addEventListener('blur',()=>{this.clear();if(this.active)onPause();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.clear();onPause();}});
    document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&this.active&&!this.touchMode)onPause();});
    document.addEventListener('mousemove',e=>{if(this.active&&document.pointerLockElement===canvas)this.look(e.movementX,e.movementY,false);});
    // Safari can synthesize mouse events after a tap. Touch fire belongs
    // exclusively to the FIRE button's pointer IDs, including during a drag.
    const mouseInput=e=>!this.touchMode&&!e.sourceCapabilities?.firesTouchEvents&&e.pointerType!=='touch';
    canvas.addEventListener('mousedown',e=>{
      if(!this.active||!mouseInput(e))return;
      if(e.button===0){this.beginFire();this.fire=true;}
      if(e.button===2){if(this.throwableMode)this.aimToggle=!this.aimToggle;else this.aim=true;}
    });
    window.addEventListener('mouseup',e=>{
      if(!mouseInput(e))return;
      if(e.button===0&&this.fire){this.fire=false;this.endFire(true);}
      if(e.button===2)this.aim=false;
    });
    document.addEventListener('contextmenu',e=>e.preventDefault());
    // A PointerEvent ID and a UIKit Touch identifier are different namespaces.
    // Keep one owner, and use the native contact list as a second release path.
    this.stickTouch=null;this.stickPending=null;this.stickOrigin=null;
    const inside=target=>target===this.joy||this.joy.contains(target);
    const own=e=>{
      this.joystickId=e.pointerId;this.stickOrigin={x:e.clientX,y:e.clientY};
      this.stickTouch=null;this.stickPending=null;this.stickCaptured=false;
      capture(this.joy,e.pointerId);
      this.stickCaptured=this.joy.hasPointerCapture?.(e.pointerId)===true;
      const r=this.joy.getBoundingClientRect();
      this.joyCenter={x:r.left+r.width/2,y:r.top+r.height/2,r:Math.max(1,r.width*.34)};
      this.moveStick(e);
    };
    this.joy.addEventListener('gotpointercapture',e=>{
      if(e.pointerId===this.joystickId)this.stickCaptured=true;
    });
    this.joy.addEventListener('pointerdown',e=>{
      if(!this.active)return;
      if(this.joystickId!==null){
        if(e.pointerType!=='touch')return;
        if(!e.isPrimary&&e.pointerId!==this.joystickId){
          // A second finger cannot steal the stick. Retain this event only
          // until touchstart can tell us whether the old finger is still down.
          this.stickPending={pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY};
          return;
        }
        this.releaseStick();
      }
      e.preventDefault();own(e);
    });
    const release=e=>{
      if(e.pointerId===this.stickPending?.pointerId)this.stickPending=null;
      if(e.pointerId===this.joystickId)this.releaseStick();
    };
    const observe={capture:true,passive:true};
    for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,release,observe);
    window.addEventListener('pointermove',e=>{
      if(e.pointerId!==this.joystickId)return;
      if(e.buttons===0&&e.pressure===0&&this.stickTouch===null){this.releaseStick();return;}
      this.moveStick(e);
    },observe);
    const reconcile=e=>{
      if(this.joystickId===null)return;
      const active=e.touches;
      if(this.stickTouch!==null){
        for(let i=0;i<active.length;i++)if(active[i].identifier===this.stickTouch){
          this.stickPending=null;return;
        }
        const pending=this.stickPending;
        this.releaseStick();
        if(!pending||e.type!=='touchstart'||!this.active)return;
        own(pending);
      }
      let candidate=null,best=Infinity;
      for(let i=0;i<active.length;i++){
        const t=active[i];if(!inside(t.target))continue;
        const d=(this.stickOrigin.x-t.clientX)**2+(this.stickOrigin.y-t.clientY)**2;
        if(d<best){best=d;candidate=t;}
      }
      if(candidate)this.stickTouch=candidate.identifier;
      else if(!active.length||e.type!=='touchstart')this.releaseStick();
      this.stickPending=null;
    };
    for(const name of ['touchstart','touchmove','touchend','touchcancel'])window.addEventListener(name,reconcile,observe);
    window.addEventListener('pagehide',()=>this.releaseStick());
    this.lookArea.addEventListener('pointerdown',e=>{
      if(!this.active||this.lookId!==null)return;e.preventDefault();this.lookId=e.pointerId;
      this.lastLook={x:e.clientX,y:e.clientY};capture(this.lookArea,e.pointerId);
    });
    this.lookArea.addEventListener('pointermove',e=>{if(e.pointerId!==this.lookId)return;
      this.look(e.clientX-this.lastLook.x,e.clientY-this.lastLook.y,true);this.lastLook={x:e.clientX,y:e.clientY};});
    for(const name of ['pointerup','pointercancel','lostpointercapture'])this.lookArea.addEventListener(name,e=>{if(e.pointerId===this.lookId)this.lookId=null;});
    for(const button of document.querySelectorAll('[data-action]')){
      const action=button.dataset.action;
      button.addEventListener('pointerdown',e=>{
        if(!this.active)return;e.preventDefault();e.stopPropagation();capture(button,e.pointerId);this.buttons.set(e.pointerId,action);
        button.classList.add('pressed');
        if(action.startsWith('equip-')||['thermal','flashlight','inspect','atomic','airstrike','rc','drone','thor','antidote','reload','ping','assist','mode','autofire','bandage','mini','slot0','slot1','slot2','slot3','slot4','scope-zoom'].includes(action))this.actions.push(action);
        if(action==='jump'){this.jumpQueued=true;this.crouchToggle=false;}
        if(action==='slide'){this.slideQueued=!!this.airborne||this.params.contextualSlide&&(this.speed||0)>=5.4;if(!this.airborne&&(!this.params.contextualSlide || (this.speed||0)<5.4))this.crouchToggle=!this.crouchToggle;else this.crouchToggle=false;}
        if(action==='sprint'){this.sprintToggle=!this.sprintToggle;this.crouchToggle=false;button.classList.toggle('selected',this.sprintToggle);}
        if(action==='aim'){this.aimToggle=!this.aimToggle;button.classList.toggle('selected',this.aim||this.aimToggle);}
        if(action==='fire'){this.beginFire();this.firePointers.add(e.pointerId);this.fireOrigins??=new Map();this.fireOrigins.set(e.pointerId,{x:e.clientX,y:e.clientY});}
      });
      // Drag on FIRE also aims, freeing a thumb for jump/slide combinations.
      button.addEventListener('pointermove',e=>{
        if(action!=='fire'||!this.firePointers.has(e.pointerId))return;
        const last=this.fireOrigins.get(e.pointerId);this.look(e.clientX-last.x,e.clientY-last.y,true);last.x=e.clientX;last.y=e.clientY;
      });
      const end=e=>{
        const held=this.firePointers.has(e.pointerId);this.buttons.delete(e.pointerId);this.firePointers.delete(e.pointerId);this.fireOrigins?.delete(e.pointerId);if(held)this.endFire(e.type==='pointerup');button.classList.remove('pressed');};
      for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,end);
    }
    // Prevent Safari page gestures while the game owns a multitouch gesture.
    document.querySelector('#touch-controls').addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
  }
  get firing(){return this.fire||this.firePointers.size>0;}
  get aiming(){return !this.remoteMode&&(this.aim||this.aimToggle||(!this.throwableMode&&this.actionADS&&this.preferences?.fireADS&&this.firing));}
  beginFire(){if(!this.firing){this.throwArmed=!!this.throwableMode;this.fireQueued=true;if(!this.throwableMode&&this.actionADS&&this.preferences?.fireADS){this.aim=false;this.aimToggle=false;}}}
  endFire(released){if(this.firing)return;if(!this.throwableMode&&this.actionADS&&this.preferences?.fireADS){this.aim=false;this.aimToggle=false;}if(released&&this.active&&this.throwArmed&&this.throwableMode)this.releaseQueued={yaw:this.yaw,pitch:this.pitch};this.throwArmed=false;}
  look(dx,dy,touch){
    if(!this.active)return;
    const p=this.preferences,source=touch?'touch':'mouse',ads=this.aiming?(p?.[source+'ADS']??0.7):1;
    const scale=(touch?0.0030:0.0018)*this.params.sensitivity*ads*(this.opticSensitivity??1);
    let dyaw=-dx*scale*(p?.[source+'X']??1),dpitch=-dy*scale*(p?.[source+'Y']??1)*(p?.invertY?-1:1);
    this.onLook?.(dyaw,dpitch);
    if(!this.remoteMode&&!this.throwableMode&&this.onAssist&&p?.assist&&(touch||p.assistMouse))[dyaw,dpitch]=this.onAssist(this.yaw,this.pitch,dyaw,dpitch);
    this.yaw+=dyaw;this.pitch=clamp(this.pitch+dpitch,-1.48,1.48);
    this.lookDX=dx;this.lookDY=dy;
  }
  releaseStick(){
    const id=this.joystickId;this.stickCaptured=false;
    this.joystickId=this.stickTouch=this.stickOrigin=this.stickPending=null;
    this.touchMove.x=this.touchMove.z=0;
    if(this.knob)this.knob.style.transform='translate(-50%, -50%)';
    try{if(id!=null&&this.joy.hasPointerCapture(id))this.joy.releasePointerCapture(id);}catch{}
  }
  moveStick(e){
    const c=this.joyCenter;let dx=(e.clientX-c.x)/c.r,dy=(e.clientY-c.y)/c.r;const len=Math.hypot(dx,dy);
    if(len>1){dx/=len;dy/=len;}const mag=Math.min(1,len);
    const mapped=mag<0.12?0:(mag-0.12)/0.88;
    this.touchMove.x=mag?dx*mapped/mag:0;this.touchMove.z=mag?dy*mapped/mag:0;
    const visualScale=this.joy.getBoundingClientRect().width/this.joy.clientWidth||1;
    this.knob.style.transform=`translate(calc(-50% + ${dx*c.r/visualScale}px), calc(-50% + ${dy*c.r/visualScale}px))`;
  }
  sample(consume=true){
    // Some interrupted edge gestures lose capture without delivering the
    // final event. Probe only a previously confirmed capture, never elapsed time.
    if(this.stickCaptured&&this.joystickId!==null&&this.joy.hasPointerCapture&&
       !this.joy.hasPointerCapture(this.joystickId))this.releaseStick();
    const k=this.keys;
    let x=this.touchMove.x+(k.has('KeyD')?1:0)-(k.has('KeyA')?1:0);
    let z=this.touchMove.z+(k.has('KeyS')?1:0)-(k.has('KeyW')?1:0);
    const l=Math.hypot(x,z);if(l>1){x/=l;z/=l;}
    const jump=this.jumpQueued,slide=this.slideQueued;if(consume){this.jumpQueued=false;this.slideQueued=false;}
    const fireRelease=this.releaseQueued;const fireStart=this.fireQueued,actions=consume?this.actions.splice(0):this.actions.slice();if(consume){this.fireQueued=false;this.releaseQueued=null;}
    this.x=x;this.z=z;
    let lift=0;
    if(this.remoteMode){
      let up=k.has('Space')||jump,down=k.has('KeyC')||k.has('ControlLeft')||k.has('ControlRight');
      for(const action of this.buttons.values()){
        if(action==='jump')up=true;
        if(action==='slide')down=true;
      }
      lift=Number(up)-Number(down);
    }
    return {x,z,lift,fireStart,fireRelease,actions,yaw:this.yaw,pitch:this.pitch,jump,slide,
      crouch:this.crouchToggle||k.has('KeyC')||k.has('ControlLeft')||k.has('ControlRight'),
      sprint:this.sprintToggle||k.has('ShiftLeft')||k.has('ShiftRight')||(this.params.autoSprint&&l>0.86),
      walk:k.has('AltLeft')||k.has('AltRight'),aim:this.aiming,fire:this.firing,
      lookDX:this.lookDX,lookDY:this.lookDY};
  }
  clear(){
    this.actions.length=0;this.fireQueued=false;this.releaseQueued=null;this.throwArmed=false;this.fireOrigins?.clear();
    this.opticSensitivity=1;this.keys.clear();this.fire=false;this.aim=false;this.aimToggle=false;this.sprintToggle=false;this.crouchToggle=false;
    this.releaseStick();this.lookId=null;this.firePointers.clear();this.buttons.clear();
    this.jumpQueued=false;this.slideQueued=false;this.lookDX=0;this.lookDY=0;
    document.querySelectorAll('[data-action]').forEach(b=>b.classList.remove('pressed','selected'));
  }
}
