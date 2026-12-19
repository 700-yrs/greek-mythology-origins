import {tutorial} from "./ar-tutorial.js?v=0873";
const $=id=>document.getElementById(id); let statusTimer;const status=(t,brief=false)=>{clearTimeout(statusTimer);const el=$('status');el.style.opacity='1';el.textContent=t;if(brief)statusTimer=setTimeout(()=>{el.style.opacity='0'},2000);};
const defaults={"scale": 1.51, "x": 0, "y": 0, "depth": 0.23, "tilt": 0, "key": 0.01, "edge": 0.25, "spill": 0.74, "loop": true, "safeMin": 0.95, "safeMax": 0.95};let cfg={...defaults};let configs={},selectedKey="zeus",syncStudio=()=>{};const studio=new URLSearchParams(location.search).has('studio');let sound=true, animationPaused=false;let viewer={size:1,x:0,y:0};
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

let studioMask=false;
const LEGACY_GREEN='#20CC37';
const validKeyColor=v=>v===null||typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
function normalizedKeyColor(v,fallback=null){return validKeyColor(v)?(v===null?null:v.toUpperCase()):fallback;}
function keyColorInfo(g,c){
 const color=normalizedKeyColor(c.keyColor,g==='zeus'?LEGACY_GREEN:null);
 const rgb=color?[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255):[0,0,0];
 return {mode:color===null?0:g==='zeus'&&color===LEGACY_GREEN?1:preciseAlgorithm(c)==='clean'?6:preciseAlgorithm(c)==='arbitrary'?5:preciseAlgorithm(c)==='effects'?4:preciseAlgorithm(c)==='precise'?3:2,rgb};
}
function baseConfig(g){return {...defaults,...preciseDefaults,...effectDefaults,...mixDefaults,algorithm:'legacy',...(g.key==='zeus'?{}:{safeMin:.3,safeMax:.9}),keyColor:normalizedKeyColor(g.keyColor,g.key==='zeus'?LEGACY_GREEN:null)};}
let rawPos,rawQuat,rawScale;let worldPoint,camQuat;let ar,THREE,running=false,busy=false,active=null,entries=[];
let ready=false, initFailed=false, preferredSound=true, fadeTimer;
try{preferredSound=localStorage.getItem('webar-sound')!=='off'}catch{}
sound=preferredSound;
function rememberSound(){preferredSound=sound;try{localStorage.setItem('webar-sound',sound?'on':'off')}catch{}$('entrySound').checked=sound;}
function entryState(text,disabled=false,error=''){$('start').textContent=text;$('start').disabled=disabled;$('entryError').textContent=error;$('entryError').hidden=!error;}
function entryMode(on){document.body.classList.toggle('ar-entry',on);document.querySelector('header').hidden=on;$('status').hidden=on;}
function cameraError(e){switch(e.name){case 'NotAllowedError':case 'PermissionDeniedError':return '請至瀏覽器設定允許使用相機，再重新嘗試。';case 'NotFoundError':return '此裝置未偵測到可使用的相機。';case 'NotReadableError':return '請關閉其他正在使用相機的應用程式，再重新嘗試。';default:return '相機啟動失敗，請確認相機權限及裝置狀態後重試。';}}
async function init(){try{
 const gods=await (await fetch('gods.json')).json();
 await Promise.all(gods.map(async g=>{const base=baseConfig(g);let c={...base};try{const r=await fetch('./'+g.key+'-settings.json',{cache:'no-store'});if(r.ok)c={...c,...await r.json()};}catch{}if(studio){try{c={...c,...JSON.parse(localStorage.getItem(g.key+'-studio')||'{}')}}catch{}}c.keyColor=normalizedKeyColor(c.keyColor,base.keyColor);c.tilt=0;c.safeMax=Math.max(c.safeMin,c.safeMax);configs[g.key]=c;}));
 cfg=configs.zeus;if(studio)setupStudio(gods);else setupViewer();

 if(!isSecureContext||!navigator.mediaDevices?.getUserMedia)throw Error('請使用 HTTPS 網址及 Safari 或 Chrome');
 const targetUrl=new URL(GreekAssets.url('./targets/gods.mind'));targetUrl.searchParams.set('rev','09035');
 const targetResponse=await fetch(targetUrl,{cache:'no-store'});if(!targetResponse.ok)throw Error('辨識檔讀取失敗');
 const bytes=new Uint8Array(await targetResponse.arrayBuffer());
 // MindAR v2 MessagePack map: v, dataList. Read array header without decoding feature payload.
 const marker=[168,100,97,116,97,76,105,115,116];let offset=-1;
 for(let i=0;i<Math.min(64,bytes.length-marker.length);i++){if(marker.every((v,j)=>bytes[i+j]===v)){offset=i+marker.length;break;}}
 if(offset<0)throw Error('辨識檔格式無效');const tag=bytes[offset];const view=new DataView(bytes.buffer);const targetCount=(tag&240)===144?tag&15:tag===220?view.getUint16(offset+1):tag===221?view.getUint32(offset+1):0;
 if(!Number.isInteger(targetCount)||targetCount<1||targetCount>gods.length)throw Error('辨識檔目標數量無效');
 const r=await fetch('./targets/gods.mind',{method:'HEAD'});if(!r.ok||(r.headers.get('content-type')||'').includes('text/html'))throw Error('尚未編譯 targets/gods.mind，請依 README 操作');
 THREE=await import('three');rawPos=new THREE.Vector3();rawQuat=new THREE.Quaternion();rawScale=new THREE.Vector3();worldPoint=new THREE.Vector3();camQuat=new THREE.Quaternion();const {MindARThree}=await import('https://cdn.jsdelivr.net/npm/mind-ar@1.2.5/dist/mindar-image-three.prod.js');
 ar=new MindARThree({container:$('camera'),imageTargetSrc:targetUrl.href,maxTrack:1,warmupTolerance:2,missTolerance:2,uiLoading:'no',uiScanning:'no',uiError:'no'});
 for(const g of gods.filter(g=>g.index<targetCount)){const anchor=ar.addAnchor(g.index),pivot=new THREE.Group();pivot.position.set(g.x,g.y,0.015);const stable=new THREE.Group();stable.visible=false;stable.add(pivot);ar.scene.add(stable);const entry={g,anchor,pivot,stable,mesh:null,found:false,t:0,lostAt:null,poseReady:false,lastFrame:0,pendingQuat:new THREE.Quaternion(),pendingCount:0};entries.push(entry);
 anchor.onTargetFound=()=>{if(!running)return;const now=performance.now(),lost=entry.lostAt,changed=active!==entry; if(changed){if(active)resetEntry(active);resetEntry(entry);active=entry;selectedKey=g.key;cfg=configs[g.key];syncStudio();animationPaused=false;}entry.found=true;entry.lostAt=null;entry.poseReady=false;entry.pendingCount=0;if(changed)entry.t=now;const replay=entry.ended&&lost!==null&&now-lost>=1000&&!teaching&&!entry.guideLost;entry.guideLost=false;$('guide').hidden=true;if(replay){restart(entry);return;}syncPause();if(entry.ended)status('動畫播放完畢');else if(animationPaused)status('動畫已暫停');else status(changed?'已辨識：'+g.name:'已恢復辨識',true);ensureAsset(entry);};
 anchor.onTargetLost=()=>{if(!running||!entry.found)return;entry.found=false;entry.lostAt=performance.now();entry.guideLost=teaching;entry.video?.pause();syncPause();status('請重新對準神祇立繪');};
 }
 ready=true;entryState('開始 AR 體驗');status('準備完成');
 }catch(e){console.error('WebAR initialization failed:',e);status(e.message);initFailed=true;entryState('重新載入',false,!isSecureContext?'請使用 HTTPS 網址開啟 AR 體驗。':!navigator.mediaDevices?.getUserMedia?'此瀏覽器不支援相機，請使用 Safari 或 Chrome。':'辨識系統載入失敗，請確認網路連線後重新載入。');}}
// Bound the projected video rectangle, not the tracked anchor or its pose.
// The same uniform multiplier is applied on all axes, preserving aspect ratio.
function safeSize(e){
 const camera=ar.camera, mesh=e.mesh, pivot=e.pivot;
 const rect=ar.renderer.domElement.getBoundingClientRect();
 if(rect.width<1||rect.height<1)return;
 const top=document.querySelector('header').getBoundingClientRect();
 const bottom=$('status').getBoundingClientRect();
 const usableW=Math.min(rect.width,document.documentElement.clientWidth)*.94, usableH=Math.max(1,Math.min(rect.bottom,bottom.top)-Math.max(rect.top,top.bottom)-16);
 const factor=1;
 const min=Math.max(.05,Math.min(.95,(Number(cfg.safeMin)||.30)*factor));
 const max=Math.max(min,Math.min(1,(Number(cfg.safeMax)||.90)*factor));
 const base=pivot.scale.x;
 // Fixed envelope measured across the Zeus test clip; retain all original UVs.
 const W=mesh.geometry.parameters.width,H=mesh.geometry.parameters.height;
 const xs=e.g.key==='zeus'?[(-.26)*W,.46*W]:[-.5*W,.5*W],ys=e.g.key==='zeus'?[(-.48)*H,.48*H]:[-.5*H,.5*H];
 const corner=new THREE.Vector3();
 function coverage(f){
  pivot.scale.setScalar(base*f);mesh.updateWorldMatrix(true,false);
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  for(const x of xs)for(const y of ys){
   corner.set(x,y,0).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
   if(corner.z>=-camera.near)return Infinity;
   corner.applyMatrix4(camera.projectionMatrix);
   l=Math.min(l,corner.x);r=Math.max(r,corner.x);b=Math.min(b,corner.y);t=Math.max(t,corner.y);
  }
  return Math.max((r-l)*rect.width/2/usableW,(t-b)*rect.height/2/usableH);
 }
 const natural=coverage(1);if(!Number.isFinite(natural)){pivot.scale.setScalar(base);return;}
 const target=Math.max(min,Math.min(max,natural));
 if(Math.abs(target-natural)<.0001)return;
 let lo=0,hi=natural>target?1:Math.min(20,target/Math.max(natural,.001)*2);
 for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(coverage(mid)>target)hi=mid;else lo=mid;}
 pivot.scale.setScalar(base*lo);
}
function syncSound(){$('sound').textContent=sound?'關閉聲音':'開啟聲音';} 
function canPlay(e){return running&&active===e&&e.found&&!e.ended&&!animationPaused&&!teaching;}
function resetEntry(e){e.token=(e.token||0)+1;e.found=false;e.ended=false;e.fadeOut=null;e.fadeIn=null;e.guideLost=false;e.lostAt=null;e.poseReady=false;e.stable.visible=false;if(e.video){e.video.pause();try{e.video.currentTime=0}catch{}}}
function restart(e){if(!running||teaching||active!==e||!e.found||!e.ended)return;e.ended=false;e.fadeOut=null;e.fadeIn=null;animationPaused=false;e.video.currentTime=0;syncPause();status('正在重新播放',true);play(e);}
async function play(e){if(!e.video||!canPlay(e)||e.playPending)return;const token=e.token;e.playPending=true;const v=e.video;v.muted=!sound;try{try{await v.play()}catch{if(!canPlay(e)||token!==e.token)return;v.muted=true;await v.play();if(canPlay(e)&&token===e.token){sound=false;rememberSound();syncSound();status('已靜音播放，請點擊開啟聲音');}}if(!canPlay(e)||token!==e.token){v.pause();return;}if(e.fadeIn===null||e.fadeIn===undefined)e.fadeIn=performance.now();}catch{if(canPlay(e)&&token===e.token)status('影片播放受限，請點擊開啟聲音重試');}finally{e.playPending=false;if(token!==e.token&&canPlay(e))play(e);}}

async function ensureAsset(e, fresh=false){if(e.mesh&&!fresh){e.assetState='ready';syncPause();if(canPlay(e))play(e);return;}const token=e.token; e.assetState='checking';syncPause();const valid=()=>running&&active===e&&e.found&&e.token===token;try{const r=await GreekAssets.probe('./videos/'+e.g.key+'.mp4',fresh);if(!valid())return;if(r.state==='missing'){e.assetState='missing';status('已辨識：'+e.g.name+'，動畫尚未提供');return}if(r.state!=='ready')throw Error('無法確認素材');e.assetState='loading';syncPause();if(!e.mesh)status('正在載入神祇動畫…');await load(e);if(!valid())return;e.assetState='ready';if(e.ended)status('動畫播放完畢');else if(animationPaused)status('動畫已暫停');else status('已辨識：'+e.g.name,true);if(canPlay(e))play(e)}catch(err){if(valid()){e.assetState='error';if(!e.mesh&&e.video){e.video.pause();e.video.removeAttribute('src');e.video.load();e.video=null;}status('動畫載入失敗，請重試')}}finally{if(valid())syncPause()}}
async function load(e){if(e.mesh)return;if(e.loading)return e.loading;
 e.loading=(async()=>{
 const v=document.createElement('video');v.muted=true;v.defaultMuted=true;v.playsInline=true;v.setAttribute('playsinline','');v.loop=studio&&configs[e.g.key].loop;v.preload='auto';e.video=v;v.addEventListener('ended',()=>{if(!running||active!==e||!v.ended||e.ended)return;e.ended=true;e.fadeOut=performance.now();e.endOpacity=e.mesh?.material.uniforms.fade.value??1;syncPause();if(e.found)status('動畫播放完畢');});
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('影片載入逾時')),20000);v.onloadeddata=()=>{clearTimeout(timer);resolve()};v.onerror=()=>{clearTimeout(timer);reject(Error('請確認 videos/'+e.g.key+'.mp4 存在且可播放'))};v.src=GreekAssets.url('./videos/'+e.g.key+'.mp4');v.load();});
 const tex=new THREE.VideoTexture(v);tex.colorSpace=THREE.SRGBColorSpace;
 const color=keyColorInfo(e.g.key,configs[e.g.key]);
 const mat=new THREE.ShaderMaterial({uniforms:{videoMap:{value:tex},fade:{value:0},key:{value:configs[e.g.key].key},edge:{value:configs[e.g.key].edge},spill:{value:configs[e.g.key].spill},keyMode:{value:color.mode},screenColor:{value:new THREE.Vector3(...color.rgb)},keyTexel:{value:new THREE.Vector2(1/v.videoWidth,1/v.videoHeight)},maskView:{value:0},...Object.fromEntries(Object.entries(shaderValues(configs[e.g.key],color.mode)).map(([n,value])=>[n,{value}])),...Object.fromEntries(Object.entries(mixColorValues(configs[e.g.key],color.mode)).map(([n,value])=>[n,{value:new THREE.Vector3(...value)}]))},transparent:true,depthWrite:false,side:THREE.DoubleSide,
 vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`uniform sampler2D videoMap;uniform float fade;uniform float key;uniform float edge;uniform float spill;uniform float keyMode;uniform vec3 screenColor;varying vec2 vUv;uniform vec2 keyTexel;uniform float tolerance,feather,choke,protect,spillRadius,maskView,recovery,haloClean,guideEnabled,guardEnabled,guideStrength;uniform vec3 guideColor,guardColor;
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

void main(){vec3 c=texture2D(videoMap,vUv).rgb;float a=1.0;
if(keyMode==1.0){float excess=c.g-max(c.r,c.b);a=1.0-smoothstep(key,key+edge,excess);c.g=mix(c.g,min(c.g,max(c.r,c.b)),(1.0-a)*spill);}
else if(keyMode==2.0){a=customAlpha(c,screenColor,key,edge);c=customDespill(c,screenColor,a,spill);}
else if(keyMode==3.0){preciseKey(vUv,c,a);}
else if(keyMode==4.0){effectKey(vUv,c,a);}
else if(keyMode==5.0){arbitraryKey(vUv,c,a);}
else if(keyMode==6.0){cleanKey(vUv,c,a);}
if(maskView>0.5){gl_FragColor=vec4(vec3(a),1.0);return;}
// VideoTexture samples are sRGB-encoded in this custom shader (Three r160).
// Key in video color space, then decode once before output conversion.
c=mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(vec3(0.04045),c));
gl_FragColor=vec4(c,a*fade);
#include <colorspace_fragment>
}`});
 const h=e.g.h*1.20,w=h*v.videoWidth/v.videoHeight;e.mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);e.mesh.position.y=h*0.40;e.pivot.add(e.mesh);e.t=performance.now();
 })();try{await e.loading}finally{e.loading=null;}}
async function start(event){if(!event?.isTrusted||!ready||!ar||busy||running)return;busy=true;entryState('正在啟動相機…',true);syncSound();status('正在啟動相機…');try{running=true;await ar.start();animationPaused=false;syncPause();entryMode(false);$('welcome').classList.add('ar-leaving');fadeTimer=setTimeout(()=>{$('welcome').hidden=true;$('welcome').classList.remove('ar-leaving');},matchMedia('(prefers-reduced-motion: reduce)').matches?0:400);$('stop').hidden=false;$('sound').hidden=false;if(!studio)$('studioToggle').hidden=false;$('guide').hidden=!!active;status(active?'辨識成功：'+active.g.name:'請對準神祇立繪');ar.renderer.setAnimationLoop(()=>{const now=performance.now();const e=active;if(e){
 if(!e.found&&e.lostAt!==null&&now-e.lostAt>=180){e.stable.visible=false;e.poseReady=false;e.video?.pause();$('guide').hidden=false;}
 else {
 if(e.found&&e.anchor.group.visible){
 e.anchor.group.updateWorldMatrix(true,false);e.anchor.group.matrixWorld.decompose(rawPos,rawQuat,rawScale);
 const valid=[...rawPos.toArray(),...rawQuat.toArray(),...rawScale.toArray()].every(Number.isFinite)&&rawScale.x>0&&rawScale.y>0&&rawScale.z>0;
 if(valid){const dt=Math.min(50,Math.max(1,now-e.lastFrame));const t=Math.max(0,Math.min(1,(now-e.t)/1300)),k=1-Math.pow(1-t,3);
 // Transform the actual attachment point, not the video orientation.
 worldPoint.set(e.g.x+cfg.x+(studio?0:viewer.x),e.g.y+cfg.y+(studio?0:viewer.y),.015+cfg.depth*k).applyMatrix4(e.anchor.group.matrixWorld);
 const size=(rawScale.x+rawScale.y+rawScale.z)/3;
 if(!e.poseReady){e.stable.position.copy(worldPoint);e.stable.scale.setScalar(size);e.poseReady=true;}
 else {const a=1-Math.exp(-dt/100);e.stable.position.lerp(worldPoint,1-Math.exp(-dt/180));e.stable.scale.lerp(rawScale.setScalar(size),a);}
 e.lastFrame=now;
 ar.camera.getWorldQuaternion(camQuat);e.stable.quaternion.copy(camQuat);
 }else{e.poseReady=false;}
 }
 e.stable.visible=e.found&&e.anchor.group.visible&&e.poseReady&&!!e.mesh&&(!e.ended||now-e.fadeOut<400);
 if(e.mesh){const t=Math.max(0,Math.min(1,(now-e.t)/1300)),k=1-Math.pow(1-t,3);e.pivot.position.set(0,0,0);e.pivot.rotation.set(0,0,0);e.pivot.scale.setScalar(cfg.scale*(1+.12*k));if(e.stable.visible){safeSize(e);if(!studio)e.pivot.scale.multiplyScalar(viewer.size);}for(const n of ['key','edge','spill'])e.mesh.material.uniforms[n].value=cfg[n];const color=keyColorInfo(e.g.key,cfg);e.mesh.material.uniforms.keyMode.value=color.mode;e.mesh.material.uniforms.screenColor.value.set(...color.rgb);for(const [n,val] of Object.entries(shaderValues(cfg,color.mode)))e.mesh.material.uniforms[n].value=val;for(const [n,val] of Object.entries(mixColorValues(cfg,color.mode)))e.mesh.material.uniforms[n].value.set(...val);e.mesh.material.uniforms.maskView.value=studio&&studioMask?1:0;e.mesh.material.uniforms.fade.value=e.ended?Math.max(0,(e.endOpacity??1)*(1-(now-e.fadeOut)/400)):e.fadeIn==null?0:Math.min(1,(now-e.fadeIn)/400);}
 }}ar.renderer.render(ar.scene,ar.camera);});}catch(e){running=false;active=null;for(const entry of entries)resetEntry(entry);try{ar.stop()}catch{}status('相機啟動失敗：'+e.message);entryMode(true);entryState('重新嘗試',false,cameraError(e));}finally{busy=false;if(document.hidden)stop();}}
function stop(){if(!running)return;lesson.close(false);running=false;animationPaused=false;syncPause();active=null;ar.renderer.setAnimationLoop(null);try{ar.stop()}catch{}for(const e of entries){resetEntry(e);e.anchor.group.visible=false;} clearTimeout(fadeTimer);$('welcome').classList.remove('ar-leaving');$('welcome').hidden=false;entryMode(true);$('stop').hidden=true;$('sound').hidden=true;if(!studio)$('studioToggle').hidden=true;$('studioToggle').setAttribute('aria-expanded','false');$('studio').hidden=true;sound=preferredSound;syncSound();for(const e of entries)if(e.video)e.video.muted=true;$('guide').hidden=true;entryState('開始 AR 體驗');status('相機已停止');}
$('sound').onclick=()=>{if(teaching)return;sound=!sound;rememberSound();syncSound();if(active?.video){active.video.muted=!sound;if(canPlay(active)&&active.video.paused)play(active);}};
function setupViewer(){
 const panel=$('studio'),toggle=$('studioToggle');toggle.textContent='觀看設定';panel.classList.add('viewer-panel');panel.setAttribute('aria-label','個人觀看設定');
 const position=()=>{if(panel.hidden)return;const header=document.querySelector('header').getBoundingClientRect(),footer=$('status').getBoundingClientRect();const bottom=Math.max(0,window.innerHeight-footer.top+8);panel.style.setProperty('--panel-bottom',bottom+'px');panel.style.setProperty('--viewer-max-height',Math.max(0,footer.top-header.bottom-16)+'px');};
 const show=open=>{panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));if(open)position();};
 window.addEventListener('resize',position);window.visualViewport?.addEventListener('resize',position);if(typeof ResizeObserver!=='undefined'){const observer=new ResizeObserver(position);observer.observe(document.querySelector('header'));observer.observe($('status'));}
 toggle.addEventListener('click',()=>show(panel.hidden));
 panel.replaceChildren();const title=document.createElement('strong');title.textContent='個人觀看設定';panel.append(title);
 const note=document.createElement('p');note.textContent='以展館設定為基準，結束後再次開始仍保留設定。';panel.append(note);
 const syncs=[];
 for(const [key,label,min,max,step] of [['size','角色大小',.25,2,.05],['x','左右位置',-1,1,.01],['y','上下位置',-1,1,.01]]){
  const row=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input');input.type='range';Object.assign(input,{min,max,step});row.append(label,' ',out,input);panel.append(row);
  const sync=()=>{input.value=viewer[key];out.textContent=key==='size'?Math.round(viewer[key]*100)+'%':(viewer[key]>0?'+':'')+viewer[key].toFixed(2);};input.oninput=()=>{viewer[key]=Number(input.value);sync();};syncs.push(sync);sync();
 }
 const reset=document.createElement('button');reset.textContent='恢復展館設定';reset.onclick=()=>{viewer={size:1,x:0,y:0};syncs.forEach(f=>f());};
 const close=document.createElement('button');close.textContent='完成';close.onclick=()=>{show(false);toggle.focus({preventScroll:true});};panel.append(reset,close);
}
function setupStudio(gods){const panel=$('studio');$('studioToggle').hidden=false;$('studioToggle').onclick=()=>panel.hidden=!panel.hidden;
 const fields=[['scale','大小',.3,3,.01],['safeMin','安全最小比例',.1,.95,.01],['safeMax','安全最大比例',.4,1,.01],['x','左右',-.8,.8,.01],['y','上下',-.8,.8,.01],['depth','深度',0,.8,.01],['key','去背門檻',0,.5,.01],['edge','邊緣柔化',.01,.5,.01],['spill','色邊抑制',0,1,.01],...preciseFields,...effectFields,...mixFields,...haloFields];
 const controls=[];
 // Color picker + exact HEX; empty is intentional no-key mode.
 const colorRow=document.createElement('div'),colorLabel=document.createElement('label'),picker=document.createElement('input'),hex=document.createElement('input'),hint=document.createElement('small'),disable=document.createElement('button');
 picker.type='color';picker.setAttribute('aria-label','色幕選色');picker.style.cssText='width:48px;height:32px;padding:2px;vertical-align:middle;';
 hex.type='text';hex.placeholder='#RRGGBB';hex.maxLength=7;hex.autocomplete='off';hex.spellcheck=false;hex.setAttribute('aria-label','色幕 HEX 色碼');hex.style.cssText='width:100px;max-width:100%;';
 disable.type='button';disable.textContent='不去背';hint.style.display='block';hint.setAttribute('aria-live','polite');
 colorLabel.textContent='色幕顏色 ';colorLabel.append(picker,hex);colorRow.append(colorLabel,disable,hint);panel.insertBefore(colorRow,$('studioActions'));
 const algoRow=document.createElement('label'),algo=document.createElement('select');
 algo.setAttribute('aria-label','去背演算法');algo.add(new Option('原版（相容既有設定）','legacy'));algo.add(new Option('精準版 V3','precise'));algo.add(new Option('半透明特效還原 V4','effects'));algo.add(new Option('任意色幕半透明還原 V4.1','arbitrary'));algo.add(new Option('光暈與殘色修復 V4.2','clean'));algoRow.append('去背演算法 ',algo);panel.insertBefore(algoRow,$('studioActions'));
 const maskRow=document.createElement('label'),mask=document.createElement('input');mask.type='checkbox';maskRow.append(mask,' 黑白遮罩預覽（不儲存）');panel.insertBefore(maskRow,$('studioActions'));mask.onchange=()=>studioMask=mask.checked;
 algo.onchange=()=>{cfg.algorithm=algo.value;Object.assign(cfg,preciseValues(cfg),effectValues(cfg),mixValues(cfg),haloValues(cfg));controls.forEach(f=>f());};
 controls.push(()=>{algo.value=preciseAlgorithm(cfg);algo.disabled=selectedKey==='zeus'&&cfg.keyColor===LEGACY_GREEN;});
 
 function syncColor(){hex.value=cfg.keyColor||'';picker.value=cfg.keyColor||'#000000';hex.removeAttribute('aria-invalid');const mode=keyColorInfo(selectedKey,cfg).mode;hint.textContent=mode===0?'未設定色幕，不移除背景':mode===1?'宙斯原始綠幕演算法':mode===6?'V4.2：限制色彩重建的範圍，改善光暈及殘色':mode===5?'V4.1：任意色幕還原；可選光色引導與前景保護色':mode===4?(effectSupported(cfg.keyColor)?'V4：還原混入色幕的半透明特效；保護非色幕色相':'V4：此色幕非近飽和 RGB/CMY，暫使用 V3 去背核心') :mode===3?'精準版：先校正容差／羽化，再微調收縮與色邊':'自訂色幕原版：可切換精準版';}
 function setColor(v){cfg.keyColor=v;controls.forEach(f=>f());}
 picker.oninput=()=>setColor(picker.value.toUpperCase());
 hex.onchange=()=>{const v=hex.value.trim();if(!v){setColor(null);return;}if(/^#?[0-9a-f]{6}$/i.test(v)){setColor(('#'+v.replace(/^#/,'' )).toUpperCase());return;}hex.setAttribute('aria-invalid','true');hint.textContent='請輸入六位 HEX，例如 #088FEC（尚未套用）';};
 disable.onclick=()=>setColor(null);controls.push(syncColor);syncColor();
 for(const [n,label] of [['mixGuide','V4.1 參考光色 HEX（選填）'],['mixGuard','V4.1 前景保護色 HEX（選填）'],['haloGuide','V4.2 參考光色 HEX（選填）'],['haloGuard','V4.2 前景保護色 HEX（選填）']]){
  const row=document.createElement('label'),inp=document.createElement('input');inp.type='text';inp.placeholder='#RRGGBB 或留白';inp.maxLength=7;inp.style.cssText='width:130px;max-width:100%';row.append(label,' ',inp);panel.insertBefore(row,$('studioActions'));
  const synced=()=>{row.hidden=keyColorInfo(selectedKey,cfg).mode!==(n.startsWith('halo')?6:5);row.style.display=row.hidden?'none':'';inp.value=cleanHex(n.startsWith('halo')?haloValues(cfg)[n]:cfg[n])||'';};controls.push(synced);
  inp.onchange=()=>{const t=inp.value.trim();if(t&&!/^#?[0-9a-f]{6}$/i.test(t)){inp.value=cleanHex(cfg[n])||'';return;}cfg[n]=t?('#'+t.replace(/^#/,'')).toUpperCase():null;synced();};synced();
 }
 
 for(const [n,label,min,max,step] of fields){const row=document.createElement('label'),out=document.createElement('output'),input=document.createElement('input');input.type='range';Object.assign(input,{min,max,step,value:cfg[n]});row.append(label,' ',out,input);panel.insertBefore(row,$('studioActions'));const num=document.createElement('input');num.type='number';num.setAttribute('aria-label',label+' 數值');Object.assign(num,{min,max,step});num.style.cssText='width:78px;max-width:100%;margin-left:6px';row.append(num);input.setAttribute('aria-label',label);const isPrecise=n in preciseDefaults,isEffect=n in effectDefaults,isMix=n in mixDefaults,isHalo=n in haloDefaults;const sync=()=>{const m=keyColorInfo(selectedKey,cfg).mode,chosen=selectedKey==='zeus'&&cfg.keyColor===LEGACY_GREEN?'legacy':preciseAlgorithm(cfg);row.hidden=isHalo?chosen!=='clean':isMix?chosen!=='arbitrary':isEffect?chosen!=='effects':isPrecise?chosen!=='precise':(['effects','arbitrary','clean'].includes(chosen)&&['key','edge','spill'].includes(n))||(chosen==='precise'&&['key','edge'].includes(n));row.style.display=row.hidden?'none':'';const value=isHalo?haloValues(cfg)[n]:isMix?mixValues(cfg)[n]:isEffect?effectValues(cfg)[n]:isPrecise?preciseValues(cfg)[n]:cfg[n];input.value=value;num.value=value;out.textContent=Number(value).toFixed(3).replace(/0+$/,'').replace(/\.$/,'')};const change=value=>{if(!Number.isFinite(value)){sync();return;}cfg[n]=Math.max(min,Math.min(max,value));if(n==='safeMin'&&cfg.safeMin>cfg.safeMax)cfg.safeMax=cfg.safeMin;if(n==='safeMax'&&cfg.safeMax<cfg.safeMin)cfg.safeMin=cfg.safeMax;controls.forEach(f=>f())};input.oninput=()=>change(Number(input.value));num.onchange=()=>change(num.value.trim()===''?NaN:Number(num.value));controls.push(sync);sync();}
 const loop=$('loop');loop.checked=cfg.loop;loop.onchange=()=>{cfg.loop=loop.checked;for(const e of entries)if(e.g.key===selectedKey&&e.video)e.video.loop=cfg.loop;}; const title=panel.querySelector('strong');syncStudio=()=>{title.textContent=gods.find(g=>g.key===selectedKey).name+' WebAR Studio';controls.forEach(f=>f());loop.checked=cfg.loop;$('studioNote').textContent='目前校正：'+selectedKey+'；匯出後放入 ar/ 資料夾。';};syncStudio();
 $('reset').onclick=()=>{cfg=configs[selectedKey]=baseConfig(gods.find(g=>g.key===selectedKey));controls.forEach(f=>f());loop.checked=cfg.loop;loop.onchange();};
 $('save').onclick=()=>{try{localStorage.setItem(selectedKey+'-studio',JSON.stringify(cfg));$('studioNote').textContent='已儲存在本裝置的調整模式';}catch{$('studioNote').textContent='儲存失敗，請使用匯出';}};
 $('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=selectedKey+'-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};}
$('entrySound').checked=preferredSound;$('entrySound').onchange=()=>{sound=$('entrySound').checked;rememberSound();syncSound();};
function requestStart(event){if(!event?.isTrusted)return;if(initFailed){location.reload();return;}if(!ready||busy||running)return;sound=preferredSound;start(event);}
let teaching=false;const lesson=tutorial({begin(){if(!running||teaching)return false;teaching=true;for(const e of entries){if(!e.found)e.guideLost=true;e.video?.pause();}return true;},end(resume){teaching=false;if(resume&&running&&active){if(!active.found){active.lostAt=performance.now();active.guideLost=false;}if(canPlay(active))play(active);}}});
$('start').onclick=requestStart;$('liveHelp').onclick=()=>lesson.open();$('endExperience').onclick=()=>stop();function syncPause(){const b=$('stop');b.textContent=['error','missing'].includes(active?.assetState)?'重新載入':active?.ended?'重新播放':animationPaused?'繼續播放':'暫停動畫';b.disabled=!running||!active?.found||['checking','loading'].includes(active?.assetState);b.setAttribute('aria-pressed',String(animationPaused&&!active?.ended));}
$('stop').onclick=()=>{if(!running||teaching||!active?.found)return;if(['error','missing'].includes(active.assetState)){ensureAsset(active,true);return;}if(['checking','loading','missing'].includes(active.assetState))return;if(active.ended){restart(active);return;}animationPaused=!animationPaused;syncPause();if(animationPaused){active.video?.pause();status('動畫已暫停');}else{status('');play(active);}};document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});addEventListener('pagehide',stop);const oldHelp=$('museumHelp');if(oldHelp){new MutationObserver(()=>{const copy=oldHelp.querySelector('.mh-copy');if(copy?.textContent.includes('開啟聲音並開始'))copy.textContent='在歡迎卷軸選擇聲音設定，再點擊開始 AR 體驗。';}).observe(oldHelp,{subtree:true,childList:true});}entryMode(true);$('welcome').hidden=lesson.artMode;if(!lesson.artMode)init();
