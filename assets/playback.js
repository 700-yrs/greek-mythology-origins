(()=>{'use strict';
const $=id=>document.getElementById(id), mobile=()=>matchMedia('(max-width:1023px) and (orientation:portrait), (max-width:767px)').matches;
function bar(v,stop,full){const b=document.createElement('div');b.className='playbar';b.innerHTML='<button type="button" class="toggle" aria-label="播放或暫停">▶</button><input class="seek" type="range" min="0" max="1000" value="0" aria-label="播放進度"><output></output><button type="button" class="mute" aria-label="靜音">聲音</button><input class="vol" type="range" min="0" max="1" step=".01" value="1" aria-label="音量">'+(stop?'<button type="button" class="stop">停止</button>':'')+(full?'<button type="button" class="full">全螢幕</button>':'');const q=s=>b.querySelector(s), fmt=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';let dragging=false;function sync(){if(!dragging)q('.seek').value=v.duration?1000*v.currentTime/v.duration:0;q('output').textContent=fmt(v.currentTime)+' / '+fmt(v.duration);q('.toggle').textContent=v.paused?'▶':'Ⅱ';q('.mute').textContent=v.muted?'靜音':'聲音';q('.vol').value=v.volume;}for(const e of ['timeupdate','durationchange','play','pause','volumechange'])v.addEventListener(e,sync);q('.toggle').onclick=()=>v.paused?v.play().catch(()=>{}):v.pause();q('.seek').onpointerdown=()=>dragging=true; q('.seek').oninput=()=>{if(Number.isFinite(v.duration))v.currentTime=v.duration*q('.seek').value/1000};for(const e of ['change','pointerup','pointercancel'])q('.seek').addEventListener(e,()=>{dragging=false;sync()});q('.mute').onclick=()=>v.muted=!v.muted;q('.vol').oninput=()=>{v.volume=+q('.vol').value;v.muted=false};if(stop)q('.stop').onclick=stop;if(full)q('.full').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else if(full.requestFullscreen)full.requestFullscreen().catch(()=>{});else v.webkitEnterFullscreen?.()};b.addEventListener('keydown',e=>e.stopPropagation());sync();return b;}
const intro=$('introVideo'),screen=$('introScreen'),ib=bar(intro,null,screen);ib.classList.add('intro-transport');screen.append(ib);let timer;const reveal=()=>{ib.classList.add('reveal');clearTimeout(timer);if(matchMedia('(hover:none)').matches)timer=setTimeout(()=>{if(!ib.matches(':focus-within'))ib.classList.remove('reveal')},3000)};screen.addEventListener('pointermove',e=>{if(e.pointerType==='touch')return;if(innerHeight-e.clientY<=80||ib.contains(e.target))reveal();else if(!ib.matches(':focus-within'))ib.classList.remove('reveal')});screen.addEventListener('pointerleave',()=>ib.classList.remove('reveal'));intro.addEventListener('click',()=>{if(matchMedia('(hover:none)').matches)reveal()});new MutationObserver(()=>{if(!screen.classList.contains('is-playing'))ib.classList.remove('reveal')}).observe(screen,{attributes:true,attributeFilter:['class']});
const frame=document.querySelector('.stage>.figure'),img=$('figure'),v=document.createElement('video'),canvas=document.createElement('canvas');v.playsInline=true;v.preload='metadata';canvas.className='god-motion';frame.append(canvas);const trigger=document.createElement('button');trigger.type='button';trigger.className='motion-trigger';trigger.innerHTML='<span>▷ 點擊人物・喚醒神祇</span>';frame.append(trigger);const msg=document.createElement('div');msg.className='motion-message';msg.hidden=true;frame.append(msg);let running=false,raf=0,token=0,gl,tex,program,settings={},available=[],source='',checkId=0,failed=false;const preview=new URLSearchParams(location.search).has('motionPreview')&&parent!==window;const overlay=document.createElement('div');overlay.className='god-performance';overlay.hidden=true;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','神祇自我介紹');const close=document.createElement('button');close.className='performance-close';close.type='button';close.textContent='×';close.setAttribute('aria-label','關閉演出');overlay.append(close);document.body.append(overlay);let previousFocus=null;const viewport=document.querySelector('.viewport');const defaults={scale:100,x:0,y:0,key:.01,edge:.25,spill:.74};const key=()=>gods[active].key;/* GALLERY_COLOR_V2: independent gallery settings */ let previewDevice=null;
// Per-god screen color. null = unconfigured / no key; missing Zeus = legacy green.
/* KEY_V3: explicit opt-in; old settings remain legacy. */
const preciseFields=[['tolerance','精準去背容差',.005,.60,.005,.13],['feather','精準邊緣羽化',.004,.30,.004,.08],['choke','邊緣收縮（原片像素）',0,3,.25,.75],['protect','異色前景保護',0,1,.01,.65],['spillRadius','色邊檢查範圍（原片像素）',1,6,.5,3]];
const preciseDefaults=Object.fromEntries(preciseFields.map(([n,l,min,max,step,v])=>[n,v]));
function preciseValues(c){return Object.fromEntries(preciseFields.map(([n,l,min,max,step,v])=>[n,typeof c[n]==='number'&&Number.isFinite(c[n])?Math.max(min,Math.min(max,c[n])):v]));}
/* KEY_V4: opt-in, independent V4 calibration. */
const effectFields=[['fxTolerance','V4 去背容差',.005,.60,.005,.18],['fxFeather','V4 邊緣羽化',.004,.30,.004,.08],['fxChoke','V4 邊緣收縮（原片像素）',0,3,.25,.5],['fxProtect','V4 異色前景保護',0,1,.01,.65],['fxSpillRadius','V4 色邊檢查範圍（原片像素）',1,6,.5,4],['fxSpill','V4 色邊抑制',0,1,.01,1],['fxRecovery','V4 半透明還原強度',0,1,.01,1]];
const effectDefaults=Object.fromEntries(effectFields.map(([n,l,min,max,step,v])=>[n,v]));
function effectValues(c){return Object.fromEntries(effectFields.map(([n,l,min,max,step,v])=>[n,typeof c[n]==='number'&&Number.isFinite(c[n])?Math.max(min,Math.min(max,c[n])):v]));}
/* KEY_V41: arbitrary matte recovery, independent from V4. */
const mixFields=[['mixTolerance','V4.1 去背容差',.005,.60,.005,.14],['mixFeather','V4.1 邊緣羽化',.004,.30,.004,.08],['mixChoke','V4.1 邊緣收縮（原片像素）',0,3,.25,.25],['mixProtect','V4.1 異色前景保護',0,1,.01,.8],['mixSpillRadius','V4.1 色邊檢查範圍（原片像素）',1,6,.5,4],['mixSpill','V4.1 色邊抑制',0,1,.01,1],['mixRecovery','V4.1 半透明還原強度',0,1,.01,1],['mixGuideStrength','V4.1 參考光色引導',0,1,.01,0]];
const mixDefaults={...Object.fromEntries(mixFields.map(([n,l,min,max,step,v])=>[n,v])),mixGuide:null,mixGuard:null};
const cleanHex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toUpperCase():null;
function mixValues(c){return {...Object.fromEntries(mixFields.map(([n,l,min,max,step,v])=>[n,typeof c[n]==='number'&&Number.isFinite(c[n])?Math.max(min,Math.min(max,c[n])):v])),mixGuide:cleanHex(c.mixGuide),mixGuard:cleanHex(c.mixGuard)};}

/* KEY_V42: separate opt-in guide-trajectory cleanup. */
const haloFields=[...mixFields.map(([n,l,min,max,step,v])=>['halo'+n.slice(3),l.replace('V4.1','V4.2'),min,max,step,v]),['haloStrength','V4.2 光暈與粉紅殘留修正',0,1,.01,.85]];
const haloDefaults={...Object.fromEntries(haloFields.map(([n,l,min,max,step,v])=>[n,v])),haloGuide:null,haloGuard:null};
function haloValues(c){
 const old=mixValues(c);
 const fields=Object.fromEntries(haloFields.map(([n,l,min,max,step,v])=>{const x=typeof c[n]==='number'&&Number.isFinite(c[n])?c[n]:n==='haloStrength'?v:old['mix'+n.slice(4)];return [n,Number.isFinite(x)?Math.max(min,Math.min(max,x)):v];}));
 return {...fields,haloGuide:Object.prototype.hasOwnProperty.call(c,'haloGuide')?cleanHex(c.haloGuide):old.mixGuide,haloGuard:Object.prototype.hasOwnProperty.call(c,'haloGuard')?cleanHex(c.haloGuard):old.mixGuard};
}

const preciseAlgorithm=c=>c.algorithm==='clean'?'clean':c.algorithm==='arbitrary'?'arbitrary':c.algorithm==='effects'?'effects':c.algorithm==='precise'?'precise':'legacy';
function mixColorValues(c,mode){
 const f=mode===6?haloValues(c):mixValues(c);
 const rgb=v=>v?[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)/255):[0,0,0];
 return {guideColor:rgb(mode===6?f.haloGuide:mode===5?f.mixGuide:null),guardColor:rgb(mode===6?f.haloGuard:mode===5?f.mixGuard:null)};
}

function shaderValues(c,mode){
 if(mode===6){const f=haloValues(c);return {tolerance:f.haloTolerance,feather:f.haloFeather,choke:f.haloChoke,protect:f.haloProtect,spillRadius:f.haloSpillRadius,spill:f.haloSpill,recovery:f.haloRecovery,guideEnabled:f.haloGuide?1:0,guardEnabled:f.haloGuard?1:0,guideStrength:f.haloGuideStrength,haloClean:f.haloStrength};}

 if(mode===5){const f=mixValues(c);return {tolerance:f.mixTolerance,feather:f.mixFeather,choke:f.mixChoke,protect:f.mixProtect,spillRadius:f.mixSpillRadius,spill:f.mixSpill,recovery:f.mixRecovery,guideEnabled:f.mixGuide?1:0,guardEnabled:f.mixGuard?1:0,guideStrength:f.mixGuideStrength,haloClean:0};}

 if(mode!==4)return {...preciseValues(c),recovery:0,guideEnabled:0,guardEnabled:0,guideStrength:0,haloClean:0};
 const f=effectValues(c);
 return {tolerance:f.fxTolerance,feather:f.fxFeather,choke:f.fxChoke,protect:f.fxProtect,spillRadius:f.fxSpillRadius,spill:f.fxSpill,recovery:f.fxRecovery,guideEnabled:0,guardEnabled:0,guideStrength:0,haloClean:0};
}
function effectSupported(hex){
 if(!hex||!/^#[0-9a-f]{6}$/i.test(hex))return false;
 const x=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),b=x.map(v=>v>=.5?1:0);
 return Math.max(...b)!==Math.min(...b)&&Math.hypot(...x.map((v,i)=>v-b[i]))<=.25;
}

const LEGACY_GREEN='#20CC37';
const validKeyColor=v=>v===null||typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
function normalizedKeyColor(v,fallback=null){return validKeyColor(v)?(v===null?null:v.toUpperCase()):fallback;}
function keyColorInfo(g,c){
 const color=normalizedKeyColor(c.keyColor,g==='zeus'?LEGACY_GREEN:null);
 const rgb=color?[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255):[0,0,0];
 return {mode:color===null?0:g==='zeus'&&color===LEGACY_GREEN?1:preciseAlgorithm(c)==='clean'?6:preciseAlgorithm(c)==='arbitrary'?5:preciseAlgorithm(c)==='effects'?4:preciseAlgorithm(c)==='precise'?3:2,rgb};
}
// Gallery color and tolerance are independent of AR. Defaults are only used for old files.
const fallbackColor=k=>k==='zeus'?LEGACY_GREEN:k==='hera'?'#088FEC':null;
const config=()=>{const k=key(),device=preview&&previewDevice?previewDevice:mobile()?'mobile':'desktop',saved=settings[k]?.[device]||{};return {...defaults,...saved,keyColor:normalizedKeyColor(saved.keyColor,normalizedKeyColor(settings[k]?.keyColor,fallbackColor(k)))};};
async function findMotion(k,fresh=false){
 const shared=settings[k]?.videoSource==='shared';const main=(shared?'ar/videos/':'assets/videos/')+k+'.mp4',backup=(shared?'assets/videos/':'ar/videos/')+k+'.mp4';
 const probe=async path=>{try{return await GreekAssets.probe(path,fresh)}catch{return {state:'unknown'}}};
 const a=await probe(main);if(a.state==='ready')return {path:main,state:a.state};
 const b=await probe(backup);if(b.state==='ready')return {path:backup,state:b.state};
 if(a.state!=='missing')return {path:main,state:'unknown'};
 return {path:backup,state:b.state==='missing'?'missing':'unknown'};
}
const gallerySettingsReady=fetch('assets/motion-settings.json',{cache:'no-store'}).then(r=>r.json()).then(d=>{if(!Object.keys(settings).length&&d&&typeof d==='object')settings=d}).catch(()=>{});

// Viewer-only preferences; independent of AR and author calibration.
const viewKey=()=> 'gallery-performance-view-v1:'+ (mobile()?'portrait':'wide');
const viewDefaults=()=>({scale:mobile()?130:100,x:0,y:0});
let viewPrefs=viewDefaults();
const viewButton=document.createElement('button');viewButton.type='button';viewButton.className='performance-view-button';viewButton.textContent='觀看設定';viewButton.setAttribute('aria-expanded','false');
const viewPanel=document.createElement('section');viewPanel.className='performance-view-panel';viewPanel.hidden=true;viewPanel.setAttribute('aria-label','觀看設定');
viewPanel.innerHTML='<div class="view-heading">觀看設定<button type="button" class="view-done">完成</button></div><label>人物大小 <output></output><input data-view="scale" type="range" min="50" max="250" step="5"></label><label>水平位置 <output></output><input data-view="x" type="range" min="-50" max="50" step="1"></label><label>垂直位置 <output></output><input data-view="y" type="range" min="-50" max="50" step="1"></label><button type="button" class="view-reset">恢復預設</button>';
const viewInputs=[...viewPanel.querySelectorAll('input')];for(const input of viewInputs)input.setAttribute('aria-label',input.parentElement.firstChild.textContent.trim());
function applyView(){for(const input of viewInputs){const k=input.dataset.view;input.value=viewPrefs[k];input.parentElement.querySelector('output').textContent=viewPrefs[k]+'%';}canvas.style.setProperty('--performance-scale',viewPrefs.scale/100);canvas.style.setProperty('--performance-x',viewPrefs.x+'vw');canvas.style.setProperty('--performance-y',viewPrefs.y+'vh');}
function loadView(){viewPrefs=viewDefaults();try{const saved=JSON.parse(localStorage.getItem(viewKey())||'null');if(saved)for(const input of viewInputs){const k=input.dataset.view,n=saved[k];if(typeof n==='number'&&Number.isFinite(n))viewPrefs[k]=Math.max(+input.min,Math.min(+input.max,n));}}catch{}applyView();}
function saveView(){try{localStorage.setItem(viewKey(),JSON.stringify(viewPrefs));}catch{}}
function showView(open){viewPanel.hidden=!open;viewButton.setAttribute('aria-expanded',String(open));if(open)viewInputs[0].focus();else if(!overlay.hidden)viewButton.focus();}
viewButton.onclick=()=>showView(viewPanel.hidden);viewPanel.querySelector('.view-done').onclick=()=>showView(false);viewPanel.querySelector('.view-reset').onclick=()=>{viewPrefs=viewDefaults();applyView();saveView();};for(const input of viewInputs)input.oninput=()=>{viewPrefs[input.dataset.view]=+input.value;applyView();saveView();};
let lastViewKey=viewKey();window.addEventListener('resize',()=>{if(viewKey()!==lastViewKey){lastViewKey=viewKey();loadView();}});

function setup(){if(gl)return;gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true});if(!gl)throw Error('裝置不支援即時去背');const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){uv=vec2((p.x+1.0)/2.0,(1.0-p.y)/2.0);gl_Position=vec4(p,0.,1.);}'));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`precision mediump float;uniform sampler2D videoMap;uniform float key,edge,spill,keyMode;uniform vec3 screenColor;varying vec2 uv;uniform vec2 keyTexel;uniform float tolerance,feather,choke,protect,spillRadius,maskView,recovery,haloClean,guideEnabled,guardEnabled,guideStrength;uniform vec3 guideColor,guardColor;
vec3 chroma(vec3 rgb){return rgb-vec3(dot(rgb,vec3(0.3333333)));}
float customAlpha(vec3 c,vec3 screen,float key,float edge){
 vec3 d=c-screen;
 float luma=dot(d,vec3(0.3333333));
 float lumWeight=mix(1.0,0.35,smoothstep(0.02,0.20,length(chroma(screen))));
 float dist=length(vec3(length(chroma(d)),luma*lumWeight,0.0));
 float inner=0.055+clamp(key,0.0,0.5)*0.65;
 return smoothstep(inner,inner+max(0.015,clamp(edge,0.0,0.5)*0.50),dist);
}
vec3 customDespill(vec3 c,vec3 screen,float a,float spill){
 vec3 axis=chroma(screen);
 float len=length(axis);
 if(len<0.015)return c;
 axis/=len;
 float excess=max(0.0,dot(chroma(c),axis));
 float amount=excess*(1.0-a)*clamp(spill,0.0,1.0);
 return clamp(c-axis*amount,0.0,1.0);
}

float preciseDistance(vec3 c){
 vec3 sc=chroma(screenColor), cc=chroma(c), d=c-screenColor;
 float sat=length(sc);
 float lum=dot(d,vec3(0.3333333));
 float dist=length(vec2(length(cc-sc),lum*mix(1.0,0.38,smoothstep(0.03,0.22,sat))));
 // Different-hue saturated foreground is harder to remove, even near the threshold.
 float hueDiff=0.0;
 if(sat>0.025 && length(cc)>0.04) hueDiff=1.0-clamp(dot(cc,sc)/(length(cc)*sat),0.0,1.0);
 return dist+protect*hueDiff*min(length(cc),0.5)*0.6;
}
float preciseAlpha(vec3 c){
 return smoothstep(tolerance,tolerance+max(0.004,feather),preciseDistance(c));
}
float neighborMin(vec2 pos,float radius){
 vec2 d=keyTexel*radius;
 float a=preciseAlpha(texture2D(videoMap,pos+vec2(d.x,0.0)).rgb);
 a=min(a,preciseAlpha(texture2D(videoMap,pos-vec2(d.x,0.0)).rgb));
 a=min(a,preciseAlpha(texture2D(videoMap,pos+vec2(0.0,d.y)).rgb));
 a=min(a,preciseAlpha(texture2D(videoMap,pos-vec2(0.0,d.y)).rgb));
 return a;
}
void preciseKey(vec2 pos,inout vec3 c,out float a){
 float original=preciseAlpha(c);
 a=original;
 if(choke>0.0){
   float n=neighborMin(pos,max(1.0,choke));
   a=mix(original,min(original,n),min(choke,1.0));
 }
 // Look beyond the semi-transparent pixels: a coloured opaque contour can also spill.
 float nearAlpha=neighborMin(pos,max(1.0,spillRadius));
 float zone=max(1.0-original,(1.0-nearAlpha)*0.90);
 vec3 axis=chroma(screenColor);
 float len=length(axis);
 if(len>0.025 && spill>0.0){
   axis/=len;
   vec3 cc=chroma(c);
   float excess=max(0.0,dot(cc,axis));
   float alignment=excess/max(length(cc),0.001);
   float hueGate=smoothstep(0.12+protect*0.35,0.85,alignment);
   c=clamp(c-axis*excess*zone*hueGate*spill,0.0,1.0);
 }
}


void effectKey(vec2 pos,inout vec3 c,out float a){
 vec3 original=c;
 preciseKey(pos,c,a);
 // Recovery accepts near-saturated RGB/CMY mattes; arbitrary and achromatic mattes use V3.
 vec3 ideal=step(vec3(0.5),screenColor);
 float low=min(ideal.r,min(ideal.g,ideal.b)), high=max(ideal.r,max(ideal.g,ideal.b));
 if(high-low<0.5 || length(screenColor-ideal)>0.25) return;
 // Conservatively require ALL high-screen channels to dominate ALL low-screen channels.
 vec3 highChannels=mix(vec3(1.0),original,ideal);
 vec3 lowChannels=original*(1.0-ideal);
 float hi=min(highChannels.r,min(highChannels.g,highChannels.b));
 float lo=max(lowChannels.r,max(lowChannels.g,lowChannels.b));
 float dominance=hi-lo;
 float gate=smoothstep(mix(0.012,0.05,protect),mix(0.12,0.20,protect),dominance);
 float w=gate*clamp(recovery,0.0,1.0);
 if(gate<=0.0 && recovery>=0.9999){c=original;return;}
 // At zero recovery reproduce V3 exactly. Otherwise keep non-screen-hue foreground color.
 vec3 baseColor=mix(c,original,(1.0-gate)*clamp(recovery,0.0,1.0));
 // Lower bound on alpha from a compositing equation against ideal saturated background.
 // Snap near-pure compressed mattes to ideal values so +/- 1 code value does not inflate opacity.
 vec3 bound=mix(original,1.0-original,ideal);
 float minAlpha=clamp(max(bound.r,max(bound.g,bound.b)),0.0,1.0);
 float newAlpha=min(a,minAlpha);
 vec3 restored=clamp((original-(1.0-minAlpha)*ideal)/max(minAlpha,0.004),0.0,1.0);
 // Blend premultiplied contributions, then convert back to straight color.
 vec3 premul=mix(baseColor*a,restored*newAlpha,w);
 a=mix(a,newAlpha,w);
 c=a>0.0001?clamp(premul/a,0.0,1.0):vec3(0.0);
}


float alphaBound(vec3 c,vec3 s){
 vec3 positive=(c-s)/max(vec3(0.04),1.0-s);
 vec3 negative=(s-c)/max(vec3(0.04),s);
 vec3 bound=max(positive,negative);
 return clamp(max(bound.r,max(bound.g,bound.b)),0.0,1.0);
}
float hueMatch(vec3 c,vec3 k){
 vec3 a=chroma(c),b=chroma(k);
 return dot(a,b)/max(length(a)*length(b),0.0001);
}
void arbitraryKey(vec2 pos,inout vec3 c,out float a){
 vec3 original=c;
 preciseKey(pos,c,a);
 if(recovery<=0.0) return;
 vec3 s=screenColor;
 vec3 delta=original-s;
 float dist=length(delta);
 // Optional user-selected foreground hue overrides color reconstruction only for confidently opaque pixels.
 if(guardEnabled>0.5 && a>=0.995 && dist>0.09){
   float h=hueMatch(original,guardColor);
   vec3 gp=vec3(guardColor.r-guardColor.g,guardColor.r-guardColor.b,guardColor.g-guardColor.b);
   vec3 sp=vec3(s.r-s.g,s.r-s.b,s.g-s.b);
   vec3 cp=vec3(original.r-original.g,original.r-original.b,original.g-original.b);
   vec3 opposed=step(gp*sp,vec3(-0.002))*step(vec3(0.0015),gp*cp);
   float orderGuard=max(opposed.r,max(opposed.g,opposed.b));
   if(length(chroma(original))>0.045 && ((h>0.93 && h>hueMatch(original,s)+0.025)||orderGuard>0.5)){c=original;a=1.0;return;}
 }
 float bound=alphaBound(original,s);
 float sat=length(chroma(s));
 float alignment=hueMatch(original,s);
 // For an achromatic matte use neutral-color proximity instead of undefined hue.
 float hueGate=sat>0.035?smoothstep(mix(0.65,0.86,protect),0.98,alignment):1.0-smoothstep(0.035,0.16,length(chroma(original)));
 float generic=hueGate*(1.0-smoothstep(0.42,0.70,dist));
 float gs=guideEnabled>0.5?clamp(guideStrength,0.0,1.0):0.0;
 vec3 baseColor=a>=0.999?original:c;
 // V4.1 generic mode: infer a feasible opacity and unmix only near the key hue.
 float genericW=generic*(1.0-gs)*recovery;
 float genericA=min(a,bound);
 vec3 genericColor=clamp((original-(1.0-bound)*s)/max(bound,0.004),0.0,1.0);
 vec3 premul=mix(baseColor*a,genericColor*genericA,genericW);
 float outA=mix(a,genericA,genericW);
 // Guide mode uses a user-selected effect color as a compositing trajectory, not a global tint.
 // This distinguishes gold glow from dark red fabric even when the matte is pink.
 if(gs>0.0){
   vec3 dir=guideColor-s;
   float denom=dot(dir,dir);
   if(denom>0.012){
    float t=clamp(dot(delta,dir)/denom,0.0,1.0);
    float residual=length(delta-t*dir);
    if(a>=0.999 && t>=0.88 && residual<0.13){c=original;return;}
    float w=smoothstep(0.035,0.10,t)*(1.0-smoothstep(0.035,0.13,residual))*(1.0-smoothstep(0.84,0.99,t))*gs*recovery;
    float ma=max(t,bound);
    vec3 restored=clamp((original-(1.0-ma)*s)/max(ma,0.004),0.0,1.0);
    premul=mix(premul,restored*ma,w);
    outA=mix(outA,ma,w);
   }
 }
 a=outA;c=a>0.0001?clamp(premul/a,0.0,1.0):vec3(0.0);
}

void cleanKey(vec2 pos,inout vec3 c,out float a){
 vec3 original=c;
 arbitraryKey(pos,c,a);
 if(haloClean<=0.0 || recovery<=0.0)return;
 vec3 s=screenColor, delta=original-s;
 float dist=length(delta);
 // Suppress near-matte noise without expanding the entire key threshold.
 float noise=1.0-smoothstep(0.018,0.045,dist);
 if(noise>=0.999){a=0.0;c=vec3(0.0);return;}
 float strength=clamp(haloClean*recovery,0.0,1.0);
 float rawAlpha=preciseAlpha(original);
 // A guide is only used for a credible matte-to-light trajectory.
 if(guideEnabled>0.5 && guideStrength>0.0){
  vec3 dir=guideColor-s;float den=dot(dir,dir);
  if(den>0.025){
   float t=clamp(dot(delta,dir)/den,0.0,1.0);
   vec3 residue=delta-dir*t;float err=length(residue);
   // Keep known opaque clothing and bright light endpoints. A distant cloth hue is not a valid light guide.
   float guardDistance=length(original-guardColor);
   bool cloth=guardEnabled>0.5 && rawAlpha>=0.995 && guardDistance<0.29 && hueMatch(original,guardColor)>0.92;
   bool endpoint=rawAlpha>=0.995 && t>=0.92;
   float w=(1.0-smoothstep(0.055,0.125,err))*smoothstep(0.025,0.085,t)*(1.0-smoothstep(0.86,0.96,t))*strength*guideStrength;
   vec3 conflict=max(-delta*step(vec3(0.035),dir),delta*step(vec3(0.035),-dir));
   bool opposing=rawAlpha>=0.995 && max(conflict.r,max(conflict.g,conflict.b))>0.035;
   if(cloth || endpoint || opposing)w=0.0;
   if(w>0.0){
    // Reconstruct premultiplied light directly, constrain residual chroma rather than tinting the entire video.
    vec3 bounded=clamp(residue/max(t,0.12),vec3(-0.075),vec3(0.075));
    vec3 restored=clamp(guideColor+bounded*0.35,0.0,1.0);
    float ma=t;
    vec3 premul=mix(c*a,restored*ma,w);
    a=mix(a,ma,w);
    c=a>0.0001?clamp(premul/a,0.0,1.0):vec3(0.0);
   }
  }
 }
 // Only attenuate pixels that closely resemble the actual sampled backdrop.
 a*=1.0-noise*strength;
}

void main(){vec3 c=texture2D(videoMap,uv).rgb;float a=1.0;vec3 restored=c;
if(keyMode==1.0){vec3 screen=vec3(0.125,0.800,0.216);float excess=max(0.0,c.g-max(c.r,c.b));float ratio=clamp(excess/0.584,0.0,1.0);float low=0.008+key*0.045;float high=0.89+key*0.12;float m=clamp((ratio-low)/(high-low),0.0,1.0);float soft=smoothstep(0.0,1.0,m);m=mix(m,soft,clamp(edge,0.0,0.5));a=1.0-m;restored=clamp((c-m*screen)/max(a,0.015),0.0,1.0);float gcap=max(restored.r,restored.b);restored.g=mix(restored.g,min(restored.g,gcap),spill);}
else if(keyMode==2.0){a=customAlpha(c,screenColor,key,edge);restored=customDespill(c,screenColor,a,spill);}
else if(keyMode==3.0){preciseKey(uv,restored,a);}
else if(keyMode==4.0){effectKey(uv,restored,a);}
else if(keyMode==5.0){arbitraryKey(uv,restored,a);}
else if(keyMode==6.0){cleanKey(uv,restored,a);}
if(maskView>0.5){gl_FragColor=vec4(vec3(a),1.0);return;}
gl_FragColor=vec4(restored*a,a);}
`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('去背初始化失敗');gl.useProgram(program);const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);for(const n of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,n,gl.CLAMP_TO_EDGE);for(const n of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,n,gl.LINEAR);}
function draw(){if(!running)return;try{if(v.readyState>=2){const c=config();canvas.width!==v.videoWidth&&(canvas.width=v.videoWidth);canvas.height!==v.videoHeight&&(canvas.height=v.videoHeight);gl.viewport(0,0,canvas.width,canvas.height);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,v);for(const n of ['key','edge','spill'])gl.uniform1f(gl.getUniformLocation(program,n),n==='edge'?Math.max(.001,c[n]):c[n]);const color=keyColorInfo(key(),c);gl.uniform1f(gl.getUniformLocation(program,'keyMode'),color.mode);gl.uniform3fv(gl.getUniformLocation(program,'screenColor'),color.rgb);for(const [n,val] of Object.entries(shaderValues(c,color.mode)))gl.uniform1f(gl.getUniformLocation(program,n),val);for(const [n,val] of Object.entries(mixColorValues(c,color.mode)))gl.uniform3fv(gl.getUniformLocation(program,n),val);gl.uniform2f(gl.getUniformLocation(program,'keyTexel'),1/v.videoWidth,1/v.videoHeight);gl.uniform1f(gl.getUniformLocation(program,'maskView'),0);gl.disable(gl.BLEND);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);canvas.style.transform=preview?`translate(${c.x}px,${c.y}px) scale(${c.scale/100})`:'translate(var(--performance-x,0vw),var(--performance-y,0vh)) scale(var(--performance-scale,1))';frame.classList.add('motion-playing');if(!preview){img.classList.add('performance-portrait-hidden');overlay.classList.add('has-frame');}}raf=requestAnimationFrame(draw)}catch(e){stop();notice('影片去背失敗')}}
function notice(t){msg.textContent=t;msg.hidden=false;setTimeout(()=>msg.hidden=true,2500)}function stop(){token++;running=false;cancelAnimationFrame(raf);v.pause();v.removeAttribute('src');v.load();frame.classList.remove('motion-playing');img.classList.remove('performance-portrait-hidden');mb.hidden=true;trigger.hidden=!available.includes(key());if(!overlay.hidden){overlay.hidden=true;showView(false);overlay.classList.remove('has-frame');viewport.inert=false;document.body.classList.remove('performance-open');previousFocus?.focus();previousFocus=null;}}const mb=bar(v,null,null);mb.classList.add('motion-bar');mb.hidden=true;frame.append(mb);if(!preview){overlay.append(canvas,mb,viewButton,viewPanel);loadView();close.onclick=stop;overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();if(!viewPanel.hidden)showView(false);else stop();}if(e.key==='Tab'){const a=[...overlay.querySelectorAll('button,input')].filter(x=>!x.disabled&&!x.closest('[hidden]'));if(!a.length)return;if(e.shiftKey&&document.activeElement===a[0]){e.preventDefault();a.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===a.at(-1)){e.preventDefault();a[0].focus()}}});}async function update(){const id=++checkId,k=key();available=[];failed=false;stop();trigger.hidden=true;trigger.innerHTML='<span>▷ 點擊人物・喚醒神祇</span>';await gallerySettingsReady;const r=await findMotion(k);if(id!==checkId||key()!==k)return;source=r.path;failed=r.state==='unknown';available=r.state==='missing'?[]:[k];trigger.hidden=!available.length;if(failed)trigger.innerHTML='<span>重新載入</span>';}trigger.onclick=async()=>{if(running)return;const id=++token;try{if(failed){const r=await findMotion(key(),true);if(id!==token)return;if(r.state!=='ready')throw Error('素材讀取失敗');source=r.path;failed=false;}trigger.innerHTML='<span>▷ 點擊人物・喚醒神祇</span>';setup();v.src=GreekAssets.url(source);v.muted=false;await v.play();if(id!==token)return;running=true;trigger.hidden=true;mb.hidden=false;if(!preview){previousFocus=trigger;loadView();overlay.hidden=false;viewport.inert=true;document.body.classList.add('performance-open');close.focus();}draw()}catch(e){if(id===token){stop();failed=true;trigger.innerHTML='<span>重新載入</span>';notice('影片暫時無法播放')}}};v.addEventListener('ended',stop);v.addEventListener('error',()=>{if(running){stop();failed=true;trigger.innerHTML='<span>重新載入</span>';notice('影片載入失敗')}});let down;trigger.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY]);trigger.addEventListener('click',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])>20){e.stopImmediatePropagation();e.preventDefault()}},true);new MutationObserver(update).observe($('god-name'),{childList:true});$('introReplay').addEventListener('click',stop);document.addEventListener('gallery-ar-open',stop);let guideState=null;document.addEventListener('gallery-guide-start',()=>{guideState={token,resume:!v.paused&&!v.ended};v.pause()});document.addEventListener('gallery-guide-end',()=>{const saved=guideState;guideState=null;if(saved?.resume&&saved.token===token&&running&&!v.ended)v.play().catch(()=>{})});v.addEventListener('play',()=>{if(guideState)v.pause()});window.addEventListener('message',e=>{if(preview&&e.origin===location.origin&&e.source===parent&&e.data?.type==='motion-settings'){settings=e.data.settings;previewDevice=['desktop','mobile'].includes(e.data.device)?e.data.device:null;}});update();
if(new URLSearchParams(location.search).has('motionPreview')&&parent!==window){screen.hidden=true;intro.pause();window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&e.data?.type==='motion-select')select(e.data.index)});}
})();
