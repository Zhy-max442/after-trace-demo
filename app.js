const root=document.querySelector('#app'), modal=document.querySelector('#modal'), notice=document.querySelector('#notice');
let db, data, messageTimer, category='all', searchTerm='', recordTab='moments', tabArchive='', saveBusy=false;
let focusAfterDialog, capture, visit={plate:'',index:0};
const plates=['T-01','T-02','T-03','T-04'];
const navs=[['home','⌂','首页'],['archives','▤','档案'],['device','◉','设备']];
const legacyUrl='https://zhy-max442.github.io/after-trace-demo/';

let deviceAdapter=null;
function ensureDeviceAdapter(){
  if(deviceAdapter) return deviceAdapter;
  deviceAdapter=AfterTraceDevice.createDeviceAdapter({
    getData:()=>data,
    updateSim:async (mutate)=>{
      await update(next=>{mutate(next.simulated)},{renderAfter:true});
    }
  });
  return deviceAdapter;
}

/* v21: no traveling reflection. Glass is static translucency in CSS.
 * Keep stubs so older call sites (pulseGlass / glassMove) stay harmless. */
function glassShellEl(){return root.querySelector('.shell')}
function glassMove(_xPct){ /* no-op: motion glass removed for phone smoothness + audio hit-testing */ }
function pulseGlass(_xPct=50,_yPct=20,_ms=420){ /* no-op */ }
function glassRest(){ /* no-op */ }

function h(tag, attrs={}, ...children) {
  const el=document.createElement(tag);
  for (const [key,value] of Object.entries(attrs)){
    if(value===null || value===undefined || value===false) continue;
    if(key.startsWith('on') && typeof value==='function') el.addEventListener(key.slice(2),value);
    else if (key==='class') el.className=value;
    else if (value===true) el.setAttribute(key,'');
    else el.setAttribute(key,String(value));
  }
  for (const child of children.flat(Infinity)){
    if (child instanceof Node) el.append(child);
    else if (child!==null && child!==undefined && child!==false) el.append(String(child));
  }
  return el;
}
const p=(txt,css)=>h('p',{class:css},txt);
const button=(text, action, css='secondary', attrs={})=>h('button',{type:'button',class:css,onclick:action,...attrs},text);
const row=(...elements)=>h('div',{class:'button-row'},elements);
const findArchive=(id)=>data.archives.find(a=>a.id===id);
const findMoment=(archive,id)=>archive?.moments.find(m=>m.id===id);
const caption=txt=>h('div',{class:'eyebrow'},txt);
const to=(...parts)=>'#/'+parts.map(encodeURIComponent).join('/');
const go=(...parts)=>{const hash=to(...parts);if(location.hash===hash)return;navGo(hash)};
function route(){
  try { return (location.hash.slice(2)||'home').split('/').map(decodeURIComponent); }
  catch(_) {return ['home']}
}
function say(message){
  clearTimeout(messageTimer);
  notice.textContent=message;
  messageTimer=setTimeout(()=>notice.textContent='',4300);
}
function issue(error){
  console.error(error);
  say(error?.name==='QuotaExceededError'?'此浏览器的存储空间已满，资料尚未保存。':error?.message || '操作未完成。');
}
async function update(change,{renderAfter=true}={}){
  if(saveBusy) throw new Error('正在保存，请稍等。');
  saveBusy=true;
  try {
    data=await libraryTransaction(db,current=>{
      if (!current) throw new Error('未读取到档案。');
      change(current);
      return current;
    });
  } finally {saveBusy=false}
  if(renderAfter) render(false);
}
const SVGNS='http://www.w3.org/2000/svg';
function svgIcon(paths,attrs={}){
  const svg=document.createElementNS(SVGNS,'svg');
  for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',...attrs})) svg.setAttribute(k,v);
  for(const d of paths){const path=document.createElementNS(SVGNS,'path');path.setAttribute('d',d);svg.append(path)}
  return svg;
}
function logoMark(){
  return svgIcon(['M8.5 206.0 V110.0 A97.5 97.5 0 0 1 203.5 110.0 V206.0','M52.5 206.0 V119.0 A53.5 53.5 0 0 1 159.5 119.0 V206.0','M80.5 206.0 V138.5 A26.0 26.0 0 0 1 132.5 138.5 V206.0'],
    {viewBox:'0 0 214 214','stroke-width':'10',class:'logo-mark'});
}
const navIcons={
  home:['M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z'],
  archives:['M4 4h6.5v6.5H4z','M13.5 4H20v6.5h-6.5z','M4 13.5h6.5V20H4z','M13.5 13.5H20V20h-6.5z'],
  device:['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z','M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'],
  stat_disc:['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17z','M12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'],
  stat_sound:['M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z','M15.5 9a4 4 0 0 1 0 6','M18 6.5a7.5 7.5 0 0 1 0 11'],
  stat_plate:['M5 20V11a7 7 0 0 1 14 0v9','M9 20v-8a3 3 0 0 1 6 0v8'],
  stat_volume:['M5 20V12','M10 20V7','M15 20V10','M20 20V4']
};
function logo(){
  return button([logoMark(),h('strong',{},'AFTER TRACE')],()=>go('home'),'brand',{'aria-label':'余迹首页'});
}
function navButton(id, icon, text, active) {
  return button([h('span',{class:'nav-icon','aria-hidden':'true'},navIcons[id]?svgIcon(navIcons[id]):icon),h('span',{},text)],()=>go(id),'nav-button',{'aria-current':active===id?'page':null});
}
function header(title, sub, action, kicker){
  return h('header',{class:'page-head'},h('div',{},kicker&&caption(kicker),h('h1',{},title),sub&&p(sub)),action);
}
function image(media,alt,css=''){
  if (!media) return h('div',{class:'empty-image '+css,'aria-hidden':'true'},svgIcon(['M7 21V11a5 5 0 0 1 10 0v10'],{class:'placeholder-mark','stroke-width':'1.5'}));
  const img=h('img',{class:css,src:mediaUrl(media),alt});
  img.addEventListener('error',()=>img.replaceWith(h('div',{class:'empty-image '+css},'图片无法打开')),{once:true});
  return img;
}

/* ===== v23: back navigation that returns to where the archive was opened =====
 * Each history entry carries {at:{i, origin, parentOk, scroll, hero, tab, tabArchive}}.
 * Opening an archive / moment records the origin page. In-app back buttons call
 * history.back() when the previous entry is the page they should return to, so the
 * in-app button and the phone / browser back button do the same thing. */
let navSeq=0, navReady=false, navPopTarget=null, navRestoring=false;
const navScrolls=new Map();
let heroMemory=0;
function navState(){const st=history.state;return st&&st.at?st.at:null}
function navWrite(patch){
  const st=(history.state&&typeof history.state==='object')?history.state:{};
  const at={...(st.at||{}),...patch};
  try{history.replaceState({...st,at},'')}catch(_){}
  return at;
}
function navSaveView(){
  if(!navReady)return;
  const patch={scroll:window.scrollY};
  if(route()[0]==='home'||!location.hash||location.hash==='#/') patch.hero=heroMemory;
  if(route()[0]==='archive'){patch.tab=recordTab;patch.tabArchive=tabArchive}
  const at=navWrite(patch);
  navScrolls.set(at.i,{scroll:patch.scroll,hero:at.hero,tab:at.tab,tabArchive:at.tabArchive});
}
let navScrollTimer=0;
addEventListener('scroll',()=>{
  if(navScrollTimer||navRestoring)return;
  navScrollTimer=setTimeout(()=>{navScrollTimer=0;if(!navRestoring)navSaveView()},160);
},{passive:true});
function navGo(hash){
  navSaveView();
  const cur=navState();
  navSeq=(cur?cur.i:navSeq)+1;
  const at={i:navSeq,fresh:true};
  /* a newly created archive / moment lands on its page: remember where it was created */
  const dest=hash.slice(2).split('/')[0];
  if(dest==='archive'||dest==='record'){
    const from=route()[0];
    at.origin=from==='archives'?'archives':(from==='archive'||from==='record')?((cur&&cur.origin)||'archives'):'home';
    at.parentOk=true; /* previous entry is the page where it was created */
  }
  try{history.pushState({at},'',hash)}catch(_){location.hash=hash;return}
  render();
}
function openArchive(id){
  const from=route()[0];
  const origin=from==='archives'?'archives':'home';
  recordTab='moments';tabArchive=id;
  navSaveView();
  const cur=navState();
  navSeq=(cur?cur.i:navSeq)+1;
  const hash=to('archive',id);
  try{history.pushState({at:{i:navSeq,fresh:true,origin,parentOk:true}},'',hash)}catch(_){location.hash=hash;return}
  render();
}
function openRecord(aid,mid){
  navSaveView();
  const cur=navState();
  const origin=(cur&&cur.origin)||'archives';
  navSeq=(cur?cur.i:navSeq)+1;
  const hash=to('record',aid,mid);
  try{history.pushState({at:{i:navSeq,fresh:true,origin,parentOk:true}},'',hash)}catch(_){location.hash=hash;return}
  render();
}
function navStepBack(fallback){
  const cur=navState();
  if(cur&&cur.parentOk&&cur.i>0){history.back();return}
  navGo(fallback);
}
function archiveOrigin(){
  const cur=navState();
  return cur&&cur.origin==='home'?'home':'archives';
}
function archiveCard(a){
  const audioCount=audioRows(a).length;
  return button([image(a.cover,a.name+'的档案封面','archive-cover '+a.type),h('span',{class:'card-body'},
    h('span',{class:'card-type'},typeNames[a.type]+(a.sample?' · 公开示例':'')),
    h('strong',{},a.name),h('small',{},a.moments.length+' 条片段'+(audioCount?' · '+audioCount+' 段声音':'')))],
    ()=>openArchive(a.id),'archive-card');
}
function empty(text){return h('div',{class:'empty'},text)}
function greetingWord(){
  const hour=new Date().getHours();
  return hour<5?'夜深了':hour<11?'早上好':hour<13?'中午好':hour<18?'下午好':'晚上好';
}
function heroSlide(a,clone=false){
  const audioCount=audioRows(a).length;
  return h('div',{class:'hero-slide'+(clone?' is-clone':''),'aria-hidden':clone?'true':null},button([
    image(a.cover,a.name+'的档案封面','hero-img '+a.type),
    h('span',{class:'hero-fade'},
      h('span',{class:'pill'},typeEnglish[a.type]+' ARCHIVE'),
      h('strong',{},a.name),
      h('small',{},a.moments.length+' 条片段'+(audioCount?' · '+audioCount+' 段声音':'')+(a.sample?' · 公开示例':'')))
  ],()=>openArchive(a.id),'hero-card',{'aria-label':'打开档案 '+a.name,tabindex:clone?'-1':null}));
}
function heroCarousel(items){
  /* v23: looping carousel. One clone of the last card sits before the first,
   * one clone of the first sits after the last. When a swipe settles on a clone,
   * the scroller jumps silently to the identical real card, so swiping past the
   * last card continues to the first and swiping back past the first continues to the last. */
  const n=items.length;
  const loop=n>1;
  const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scroller=h('div',{class:'hero-scroller'+(loop?' is-loop':''),'aria-label':'档案轮播'});
  const slides=[];
  if(loop) slides.push(heroSlide(items[n-1],true));
  items.forEach(a=>slides.push(heroSlide(a)));
  if(loop) slides.push(heroSlide(items[0],true));
  scroller.append(...slides);
  const offset=loop?1:0;
  const dots=h('div',{class:'hero-dots','aria-label':'轮播位置'});
  const dotButtons=items.map((a,i)=>h('button',{type:'button','aria-label':'第 '+(i+1)+' 份：'+a.name,onclick:()=>goToReal(i)}));
  dots.append(...dotButtons);
  let frame=0, current=-1;
  const centerOf=slide=>slide.offsetLeft+slide.offsetWidth/2-scroller.clientWidth/2;
  function nearest(){
    const mid=scroller.scrollLeft+scroller.clientWidth/2;
    let best=0, bestDist=Infinity;
    slides.forEach((slide,i)=>{const d=Math.abs(slide.offsetLeft+slide.offsetWidth/2-mid);if(d<bestDist){bestDist=d;best=i}});
    return best;
  }
  function realOf(i){ if(!loop) return i; if(i===0) return n-1; if(i===n+1) return 0; return i-1 }
  function jump(i){
    const prev=scroller.style.scrollBehavior;
    scroller.style.scrollBehavior='auto';
    scroller.scrollLeft=centerOf(slides[i]);
    scroller.style.scrollBehavior=prev;
  }
  function scrollToSlide(i){
    scroller.scrollTo({left:centerOf(slides[i]),behavior:reduce()?'auto':'smooth'});
  }
  function goToReal(i){
    /* from a clone, move to the neighbouring real card in the direction of travel */
    const here=nearest();
    if(loop&&here===0&&i===n-1) return scrollToSlide(0);
    if(loop&&here===n+1&&i===0) return scrollToSlide(n+1);
    scrollToSlide(i+offset);
  }
  let settleTimer=0, touching=false;
  function settle(){
    settleTimer=0;
    if(!loop||!scroller.isConnected||touching) return;
    const i=nearest();
    if(Math.abs(centerOf(slides[i])-scroller.scrollLeft)>2) return; /* still moving */
    if(i===0) jump(n);
    else if(i===n+1) jump(1);
    heroMemory=realOf(nearest());
  }
  function scheduleSettle(ms=90){ clearTimeout(settleTimer); settleTimer=setTimeout(settle,ms) }
  function paint(){
    frame=0;
    if(!scroller.isConnected)return;
    const width=scroller.clientWidth||1;
    const mid=scroller.scrollLeft+width/2;
    let best=0, bestDist=Infinity;
    slides.forEach((slide,i)=>{
      const d=slide.offsetLeft+slide.offsetWidth/2-mid;
      const t=Math.min(Math.abs(d)/width,1);
      slide.style.transform='scale('+(1-t*0.08).toFixed(3)+')';
      slide.style.opacity=(1-t*0.28).toFixed(3);
      if(Math.abs(d)<bestDist){bestDist=Math.abs(d);best=i}
    });
    const real=realOf(best);
    if(real!==current){
      current=real;
      heroMemory=real;
      dotButtons.forEach((b,i)=>{b.classList.toggle('on',i===real);b.setAttribute('aria-current',i===real?'true':'false')});
    }
  }
  scroller.addEventListener('scroll',()=>{
    if(!frame)frame=requestAnimationFrame(paint);
    if(loop) scheduleSettle(110);
  },{passive:true});
  scroller.addEventListener('scrollend',()=>{ if(loop) scheduleSettle(0) });
  scroller.addEventListener('touchstart',()=>{touching=true;clearTimeout(settleTimer)},{passive:true});
  const release=()=>{touching=false;if(loop)scheduleSettle(140)};
  scroller.addEventListener('touchend',release,{passive:true});
  scroller.addEventListener('touchcancel',release,{passive:true});
  const start=Math.max(0,Math.min(n-1,heroMemory|0));
  const place=()=>{ if(!scroller.isConnected) return; jump(start+offset); paint() };
  place();
  requestAnimationFrame(place);
  return h('div',{class:'hero-stack'},scroller,loop&&dots);
}
function otherCard(a){
  const audioCount=audioRows(a).length;
  return button([
    h('span',{class:'other-thumb'},image(a.cover,a.name+'的档案封面',a.type)),
    h('span',{class:'badge'},String(a.moments.length).padStart(2,'0')),
    h('strong',{},a.name),
    h('small',{},typeNames[a.type]+' · '+a.moments.length+' 条片段'+(audioCount?' · '+audioCount+' 段声音':''))
  ],()=>openArchive(a.id),'other-card');
}
/* v25: first small card under the carousel lets someone hear 一段喘气声 */
function listenCard(){
  const dogs=findArchive('sample-dogs');
  const breath=dogs&&audioRows(dogs).find(t=>t.recordId==='dog-breath');
  const card=h('div',{class:'other-card listen-card'});
  const status=h('small',{class:'listen-status'},'拉布拉多档案 · 现场收音');
  const playBtn=button('▶ 播放',async()=>{
    if(!breath){status.textContent='这段声音暂时不可用。';return}
    let audio=card.querySelector('audio');
    if(!audio){
      audio=h('audio',{src:mediaUrl(breath.media),preload:'metadata'});
      card.append(audio);
    }
    try{
      if(!audio.paused){audio.pause();playBtn.textContent='▶ 播放';return}
      stopMedia(root);
      await audio.play();
      playBtn.textContent='⏸ 暂停';
      status.replaceChildren('正在听「一段喘气声」 · ',button('在织迹台上体验',()=>go('device'),'listen-link'));
    }catch(_){status.textContent='当前浏览器无法播放，可回档案试听。'}
    audio.onended=()=>{playBtn.textContent='▶ 播放'};
    audio.onpause=()=>{if(audio.ended)return;playBtn.textContent='▶ 播放'};
  },'listen-play');
  card.append(
    h('span',{class:'other-thumb listen-thumb'},dogs?image(dogs.cover,'一段喘气声',dogs.type):h('div',{class:'empty-image'})),
    h('span',{class:'badge'},'听'),
    h('strong',{},'听一段现场录音'),
    h('small',{},'一段喘气声'),
    playBtn,
    status);
  return card;
}
function homeView(){
  const shown=data.archives.filter(a=>a.sample).slice(0,3);
  const archiveItems=shown.length?shown:data.archives.slice(0,3);
  const rest=data.archives.filter(a=>!archiveItems.includes(a));
  const gridItems=rest.length?rest:archiveItems;
  const smallCards=gridItems.length
    ? [listenCard(), ...gridItems.slice(1).map(otherCard)]
    : [listenCard()];
  return h('div',{class:'home'},
    h('p',{class:'home-greet'},greetingWord()+'，',h('b',{},'余迹')),
    h('h1',{class:'home-title'},h('span',{class:'phrase'},'把记忆，'),h('span',{class:'phrase'},'留一份。')),
    p('收下一个人的故事、一段犬吠，或游戏里的一个角色。照片与文字在这里，声音也可以在织迹台上回访。','home-sub'),
    archiveItems.length?heroCarousel(archiveItems):empty('建立一份档案，收下第一张照片或一段录音。'),
    h('section',{class:'section'},h('div',{class:'section-title'},h('h2',{},rest.length?'其他档案':shown.length?'三个档案示例':'最近档案'),button('查看全部',()=>go('archives'),'text-button')),
      h('div',{class:'other-grid stagger'},...smallCards),
      !data.archives.length?button('新建档案',()=>editArchive(),'primary home-more'):null),
    h('div',{class:'home-end-space','aria-hidden':'true'}),
    button([h('span',{class:'glow','aria-hidden':'true'}),
      h('span',{class:'strip-text'},h('b',{},'在桌边再听一次'),h('small',{},'为一份档案绑定迹片，再选择要交给织迹台的录音。'))],()=>go('device'),'device-strip')
  );
}
function archivesView(){
  const grid=h('div',{class:'cards'});
  const filters=h('div',{class:'filters','aria-label':'档案类型'});
  function redraw(){
    for(const btn of filters.children) btn.setAttribute('aria-pressed',String(btn.dataset.type===category));
    const token=searchTerm.trim().toLowerCase();
    const items=data.archives.filter(a=>(category==='all'||a.type===category)&&[a.name,a.context].join(' ').toLowerCase().includes(token));
    grid.replaceChildren(...(items.length?items.map(archiveCard):[empty('这里还没有符合条件的档案。')]));
  }
  for(const [key,label] of [['all','全部'],...Object.entries(typeNames)]){
    const btn=button(label,()=>{category=key;redraw()},'filter',{'data-type':key});
    filters.append(btn);
  }
  const search=h('input',{type:'search',class:'search',placeholder:'搜索档案名称','aria-label':'搜索档案',maxlength:60});
  search.value=searchTerm;
  search.addEventListener('input',()=>{searchTerm=search.value;redraw()});
  redraw();
  return h('section',{},header('档案','收藏照片、文字和愿意回听的声音。',button('＋ 新建档案',()=>editArchive(),'primary')),
    h('div',{class:'search-row'},filters,search),grid,
    button('创建新档案',()=>editArchive(),'primary archives-create'));
}
function sectionBack(label, action){return h('div',{class:'back-row'},button('‹ '+label,action,'text-button'))}
function assetCredit(value){
  if (!value) return null;
  const link=(label,url)=>checkedURL(url)?h('a',{href:url,target:'_blank',rel:'noopener noreferrer'},label):null;
  return h('div',{class:'legal-source'},h('strong',{},value.title),value.author&&h('span',{},value.author),
    h('span',{},value.license&&(link(value.license,value.licenseUrl)||value.license),value.note&&' · '+value.note),
    link('查看原始资料 ↗',value.url));
}
function credits(values){
  if (!values.length) return null;
  return h('details',{class:'media-credit'},h('summary',{},'来源与授权'),values.map(assetCredit));
}
const ICON_PLAY=['M8 5.2v13.6a1 1 0 0 0 1.53.85l10.6-6.8a1 1 0 0 0 0-1.7L9.53 4.35A1 1 0 0 0 8 5.2z'];
const ICON_PAUSE=['M8.5 5v14','M15.5 5v14'];
const ICON_SPEAKER=['M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4z'];
const ICON_WAVES_LOW=['M15 9.8a3 3 0 0 1 0 4.4'];
const ICON_WAVES_HIGH=['M17.6 7.2a6.6 6.6 0 0 1 0 9.6'];
const ICON_MUTE=['M15.5 9.5l5 5','M20.5 9.5l-5 5'];
let playerVolume=1, playerMuted=false;
const livePlayers=new Set();
function applyAllLoudness(){
  for(const other of document.querySelectorAll('audio.at-media')) Loudness.set(other,playerVolume,playerMuted);
  for(const item of [...livePlayers]){ if(item.el.isConnected) item.paintVolume(); else livePlayers.delete(item) }
}
function fmtTime(sec){
  if(!Number.isFinite(sec)||sec<0) return '--:--';
  const t=Math.floor(sec), m=Math.floor(t/60), r=t%60;
  if(t===0&&sec>0) return '0:01'; /* sub-second clips (George bark, 0.3 s) should not read as 0:00 */
  return m+':'+String(r).padStart(2,'0');
}
function paintRange(input,ratio){
  const v=Math.max(0,Math.min(1,Number.isFinite(ratio)?ratio:0));
  input.style.setProperty('--p',(v*100).toFixed(2)+'%');
}
function speakerGlyph(level,muted){
  const paths=[...ICON_SPEAKER];
  if(muted||level<=0) paths.push(...ICON_MUTE);
  else { if(level>0.02) paths.push(...ICON_WAVES_LOW); if(level>0.5) paths.push(...ICON_WAVES_HIGH) }
  return svgIcon(paths,{class:'at-ico','stroke-width':'1.7'});
}
/* v22.1: loudness control that also works on iPhone.
 * iOS Safari ignores writes to HTMLMediaElement.volume (it always reads 1), so the slider
 * would move without changing loudness. When a volume write does not stick, the element is
 * routed once through a Web Audio GainNode and the slider drives the gain instead.
 * Safety: routing happens only inside a user gesture, and the gain path is used only once the
 * AudioContext is confirmed running. Until then (or if Web Audio is missing / routing throws)
 * the element stays connected straight to the output and plays as before. If the context later
 * stops running, the graph output pauses; the next play/slider gesture resumes it, and
 * the statechange hook puts the element back on the gain path once it runs. */
const Loudness=(()=>{
  const Ctx=globalThis.AudioContext||globalThis.webkitAudioContext;
  let ctx=null, ctxBroken=false, volumeIgnored=null;
  const routed=new WeakMap();
  const pending=new WeakMap();
  const failed=new WeakSet();
  const desired=new WeakMap();
  const hooks=new Map();
  function context(){
    if(ctx||ctxBroken||!Ctx) return ctx;
    try{
      ctx=new Ctx();
      ctx.addEventListener('statechange',()=>{ for(const fn of [...hooks.values()]) try{fn()}catch(_){} });
    }catch(_){ctxBroken=true;ctx=null}
    return ctx;
  }
  function elementVolumeIgnored(el){
    if(volumeIgnored!==null) return volumeIgnored;
    const ua=navigator.userAgent||'';
    const ios=/iP(hone|ad|od)/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    let stuck=false;
    try{
      const before=el.volume, probe=before>0.5?0.5:0.75;
      el.volume=probe; stuck=Math.abs(el.volume-probe)>0.001; el.volume=before;
    }catch(_){stuck=true}
    volumeIgnored=ios||stuck;
    return volumeIgnored;
  }
  function want(el){ return desired.get(el)||{volume:playerVolume,muted:playerMuted} }
  function applyDirect(el){
    const d=want(el);
    try{el.volume=d.volume}catch(_){}
    try{el.muted=d.muted}catch(_){}
  }
  function activate(el,r){
    if(routed.get(el)===r) return;
    try{
      r.source.disconnect();
      r.source.connect(r.gain);
      r.gain.connect(ctx.destination);
      const d=want(el);
      r.gain.gain.value=d.muted?0:d.volume;
      routed.set(el,r);
      try{el.volume=1}catch(_){}
      try{el.muted=false}catch(_){}
    }catch(_){ deactivate(el,r) }
  }
  function deactivate(el,r){
    if(routed.get(el)!==r) return;
    routed.delete(el);
    try{r.source.disconnect()}catch(_){}
    try{r.source.connect(ctx.destination)}catch(_){}
    applyDirect(el);
  }
  async function route(el){
    const c=context();
    if(!c||failed.has(el)) return;
    /* Capture the element only once the context is running; otherwise it would play silently. */
    if(c.state!=='running'){
      try{ await Promise.race([c.resume(), new Promise(res=>setTimeout(res,1500))]) }catch(_){}
    }
    if(c.state!=='running') return; /* try again on the next gesture */
    let r;
    try{
      const source=c.createMediaElementSource(el);
      const gain=c.createGain();
      r={source,gain};
      source.connect(c.destination);
    }catch(_){ failed.add(el); return }
    hooks.set(el,()=>{ if(c.state==='running') activate(el,r); else deactivate(el,r) });
    if(c.state!=='running'){
      try{ await Promise.race([c.resume(), new Promise(res=>setTimeout(res,1500))]) }catch(_){}
    }
    if(c.state==='running') activate(el,r);
  }
  function prepare(el){
    if(!el) return;
    if(routed.has(el)){
      if(ctx&&ctx.state!=='running'){ try{ctx.resume().catch(()=>{})}catch(_){} }
      return;
    }
    if(failed.has(el)||!elementVolumeIgnored(el)) return;
    if(!pending.has(el)) pending.set(el, route(el).catch(()=>{failed.add(el)}).finally(()=>{ if(!hooks.has(el)) pending.delete(el) }));
    else { const c=context(); if(c&&c.state!=='running'){ try{c.resume().catch(()=>{})}catch(_){} } }
    return pending.get(el);
  }
  function set(el,volume,muted){
    desired.set(el,{volume,muted});
    const r=routed.get(el);
    if(r&&ctx&&ctx.state==='running'){
      const target=muted?0:volume;
      try{ r.gain.gain.setTargetAtTime(target, ctx.currentTime, 0.015) }catch(_){ r.gain.gain.value=target }
    } else applyDirect(el);
  }
  return {prepare,set};
})();

/* v22: custom player inspired by Apple's Control Center / Now Playing.
 * The real <audio> stays in the DOM (no controls, visually clipped) and is driven by these controls. */
function customAudioPlayer(el,label,failed){
  const name=label||'录音';
  el.controls=false;
  el.className='at-media';
  el.setAttribute('aria-hidden','true');
  el.tabIndex=-1;
  Loudness.set(el,playerVolume,playerMuted);

  const playIcon=svgIcon(ICON_PLAY,{class:'at-ico at-ico-play',fill:'currentColor',stroke:'none'});
  const pauseIcon=svgIcon(ICON_PAUSE,{class:'at-ico at-ico-pause','stroke-width':'3.2'});
  const toggle=h('button',{type:'button',class:'at-play','aria-label':'播放 '+name},playIcon,pauseIcon);

  const seek=h('input',{type:'range',class:'at-range at-seek',min:0,max:1000,step:1,value:0,'aria-label':'播放进度：'+name});
  const cur=h('span',{class:'at-time at-cur'},'0:00');
  const dur=h('span',{class:'at-time at-dur'},'--:--');
  const progress=h('div',{class:'at-progress'},seek,h('div',{class:'at-times','aria-hidden':'true'},cur,dur));

  const muteBtn=h('button',{type:'button',class:'at-mute','aria-label':'静音'});
  const vol=h('input',{type:'range',class:'at-range at-vol',min:0,max:100,step:1,value:Math.round(playerVolume*100),'aria-label':'音量'});
  const loud=h('span',{class:'at-loud','aria-hidden':'true'},speakerGlyph(1,false));
  const volumeRow=h('div',{class:'at-volume'},muteBtn,vol,loud);

  const ui=h('div',{class:'at-player'},h('div',{class:'at-main'},toggle,progress),volumeRow);
  let scrubbing=false;

  function duration(){return Number.isFinite(el.duration)?el.duration:0}
  function paintSeek(){
    const d=duration();
    const t=scrubbing?Number(seek.value)/1000*d:el.currentTime;
    if(!scrubbing) seek.value=String(d?Math.round(el.currentTime/d*1000):0);
    seek.disabled=!d;
    paintRange(seek,d?t/d:0);
    cur.textContent=fmtTime(t||0);
    dur.textContent=d?fmtTime(d):'--:--';
    seek.setAttribute('aria-valuetext',fmtTime(t||0)+' / '+(d?fmtTime(d):'--:--'));
  }
  function paintState(){
    const playing=!el.paused&&!el.ended;
    ui.classList.toggle('is-playing',playing);
    toggle.setAttribute('aria-label',(playing?'暂停 ':'播放 ')+name);
  }
  function paintVolume(){
    /* Paint from the shared player state: on iPhone el.volume always reads 1. */
    const level=playerMuted?0:playerVolume;
    vol.value=String(Math.round(playerVolume*100));
    paintRange(vol,level);
    muteBtn.replaceChildren(speakerGlyph(playerVolume,playerMuted));
    muteBtn.setAttribute('aria-pressed',String(playerMuted));
    muteBtn.setAttribute('aria-label',playerMuted?'取消静音':'静音');
    vol.setAttribute('aria-valuetext',Math.round(level*100)+'%');
    ui.classList.toggle('is-muted',level<=0);
  }
  livePlayers.add({el,paintVolume});

  toggle.addEventListener('click',()=>{
    if(!el.paused){el.pause();return}
    Loudness.prepare(el);
    if(el.ended) try{el.currentTime=0}catch(_){}
    const attempt=el.play();
    if(attempt&&attempt.catch) attempt.catch(error=>{
      if(error&&error.name==='AbortError') return;
      failed.replaceChildren('暂时无法播放此声音。',button('重新加载',()=>{failed.replaceChildren();el.load()},'text-button small-button'));
    });
  });
  seek.addEventListener('pointerdown',()=>{scrubbing=true;ui.classList.add('is-scrubbing')});
  const endScrub=()=>{ if(!scrubbing)return; scrubbing=false; ui.classList.remove('is-scrubbing'); applySeek(); paintSeek() };
  seek.addEventListener('pointerup',endScrub);
  seek.addEventListener('pointercancel',endScrub);
  seek.addEventListener('change',endScrub);
  function applySeek(){
    const d=duration();
    if(!d)return;
    try{el.currentTime=Number(seek.value)/1000*d}catch(_){}
  }
  seek.addEventListener('input',()=>{ui.classList.add('is-scrubbing');scrubbing=true;applySeek();paintSeek()});

  vol.addEventListener('input',()=>{
    const v=Math.max(0,Math.min(1,Number(vol.value)/100));
    playerVolume=v; playerMuted=false;
    Loudness.prepare(el);
    applyAllLoudness();
  });
  muteBtn.addEventListener('click',()=>{
    if(playerMuted||playerVolume===0){ playerMuted=false; if(playerVolume===0) playerVolume=0.6 }
    else playerMuted=true;
    Loudness.prepare(el);
    applyAllLoudness();
  });

  for(const ev of ['loadedmetadata','durationchange','timeupdate','seeked']) el.addEventListener(ev,paintSeek);
  for(const ev of ['play','pause','ended','playing']) el.addEventListener(ev,paintState);
  el.addEventListener('volumechange',paintVolume);
  el.addEventListener('emptied',()=>{paintSeek();paintState()});
  paintSeek(); paintState(); paintVolume();
  return ui;
}
function playControl(media, video=false, label=''){
  const el=h(video?'video':'audio',{preload:'metadata',src:mediaUrl(media),playsinline:'',controlslist:'nodownload'});
  if(video) el.controls=true;
  el.setAttribute('playsinline','');
  el.setAttribute('webkit-playsinline','');
  const failed=h('div',{class:'error',role:'alert'});
  el.addEventListener('error',()=>failed.replaceChildren('暂时无法读取此文件。',button('重新加载',()=>{failed.replaceChildren();el.load()},'text-button small-button')));
  el.addEventListener('play',()=>{failed.textContent='';for(const other of document.querySelectorAll('audio, video')) if(other!==el) other.pause()});
  if(video) return h('div',{class:'audio-shell is-video'},el,failed);
  return h('div',{class:'audio-shell is-custom'},el,customAudioPlayer(el,label,failed),failed);
}
function userDownload(m){
  return h('a',{href:mediaUrl(m),download:m.name || '余迹媒体',class:'muted'},'保存此文件');
}
function deviceCopyRow(track){
  const queued=data.simulated.queue.some(x=>x.id===track.id);
  return button(queued?'已加入模拟织迹台':'加入模拟织迹台',()=>syncDialog(track.archiveId,[track.id]),'secondary small-button',{disabled:queued});
}
function audioBlock(track){
  return h('article',{class:'block audio-block'},h('h3',{},track.title),playControl(track.media,false,track.title),
    row(deviceCopyRow(track),userDownload(track.media)),credits(track.source?[track.source]:[]));
}
function recordLine(a,m){
  const photo=m.media.find(x=>identifyMedia(x).startsWith('image/'));
  const tags=[...new Set(m.media.map(x=>({image:'照片',audio:'录音',video:'视频'}[identifyMedia(x).split('/')[0]])))].filter(Boolean);
  return button([image(photo,m.title),h('span',{class:'label'},h('strong',{},m.title),
      h('small',{},[m.date,tags.length?tags.join(' / '):'文字'].filter(Boolean).join(' · '))),h('span',{'aria-hidden':'true'},'›')],
    ()=>openRecord(a.id,m.id),'record-line');
}
function archiveView(a,restore=null){
  const ids=[['moments','记忆片段'],['audio','声音'],['timeline','时间线'],['details','关于档案']];
  if(restore&&restore.tab&&restore.tabArchive===a.id){tabArchive=a.id;recordTab=restore.tab}
  else if(tabArchive!==a.id){tabArchive=a.id;recordTab='moments'}
  const content=h('div',{class:'records'});
  const tabs=h('div',{class:'tabs','aria-label':'档案内容'});
  function show(){
    for(const btn of tabs.children)btn.setAttribute('aria-pressed',String(btn.dataset.tab===recordTab));
    if(recordTab==='details'){
      content.replaceChildren(h('section',{class:'block'},h('h2',{},a.name),a.about&&p(a.about),a.period&&p(a.period,'muted'),
        a.cover?.source&&credits([a.cover.source]),row(button('导出这个档案',()=>downloadBackup(a.id),'secondary small-button'),
          button('删除这个档案',()=>deleteArchiveDialog(a),'danger small-button'))));
      return;
    }
    if(recordTab==='audio'){
      const tracks=audioRows(a);
      content.replaceChildren(...(tracks.length?tracks.map(audioBlock):[empty('这份档案还没有音频。可以新增片段并上传或录一段声音。')]));
      return;
    }
    const records=recordTab==='timeline'?[...a.moments].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')):a.moments;
    content.replaceChildren(...(records.length?records.map(m=>recordLine(a,m)):[empty('这份档案是空的，添加第一条片段。')]));
  }
  for(const [id,name] of ids) tabs.append(button(name,()=>{recordTab=id;show();navSaveView()},'tab',{'data-tab':id}));
  show();
  const origin=archiveOrigin();
  return h('section',{},sectionBack(origin==='home'?'首页':'全部档案',()=>navStepBack(origin==='home'?'#/home':'#/archives')),
    h('div',{class:'archive-head'},h('div',{},caption(typeNames[a.type]+(a.sample?' / 公开示例':'')),h('h1',{},a.name),
      p([a.context,a.period].filter(Boolean).join(' · '),'muted'),row(button('＋ 添加片段',()=>editMoment(a),'primary'),button('编辑档案',()=>editArchive(a)))),
      image(a.cover,a.name+'的封面',a.type)),tabs,content);
}
function recordView(a,m){
  return h('section',{class:'record-page'},sectionBack(a.name,()=>navStepBack(to('archive',a.id))),
    header(m.title,m.date,button('编辑片段',()=>editMoment(a,m)),typeNames[a.type]+' / 档案片段'),
    m.story&&p(m.story,'record-story'),
    m.media.map((asset,index)=>{
      const kind=identifyMedia(asset).split('/')[0];
      if(kind==='audio')return audioBlock({id:keyOf(a.id,m.id,index),archiveId:a.id,recordId:m.id,title:m.title,source:asset.source,media:asset});
      return h('article',{class:'block'},kind==='image'?image(asset,m.title,'record-photo'):playControl(asset,true),
        credits(asset.source?[asset.source]:[]),userDownload(asset));
    }),credits(m.sources||[]),
    button('删除片段',()=>confirmDialog('删除这条片段？','片段和与它关联的模拟织迹台录音会被移除。',async()=>{
      await update(next=>{const archive=next.archives.find(x=>x.id===a.id);archive.moments=archive.moments.filter(x=>x.id!==m.id);dropRecordCopies(next,a.id,m.id)},{renderAfter:false});
      go('archive',a.id);say('片段已删除。');
    }),'text-button'));
}
function stopMedia(scope=document){
  for(const player of scope.querySelectorAll('audio,video')) player.pause();
}
function showDialog(title, build, desc='', {lightDismiss=false}={}){
  modal.classList.toggle('light-dismiss',!!lightDismiss);
  if(!lightDismiss) modal.classList.remove('bright-dialog');
  if(!modal.open) focusAfterDialog=document.activeElement;
  stopMedia(modal);
  const titleEl=h('h2',{id:'dialog-header'},title);
  modal.setAttribute('aria-labelledby','dialog-header');
  const content=h('div');
  modal.replaceChildren(h('div',{class:'modal-top'},titleEl,button('关闭',()=>modal.close(),'text-button small-button')),
    desc&&p(desc,'modal-note'),content);
  build(content);
  if(!modal.open) modal.showModal();
}
/* v23: control panels (灯光亮度 / 扬声器) close when tapping the page outside them, including above.
 * Forms keep the explicit 关闭 button so an outside tap cannot throw away typed input. */
let backdropDown=false;
function outsideDialog(e){
  if(e.target!==modal) return false;
  const r=modal.getBoundingClientRect();
  return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
}
modal.addEventListener('pointerdown',e=>{ backdropDown=modal.open&&modal.classList.contains('light-dismiss')&&outsideDialog(e) });
modal.addEventListener('click',e=>{
  const wasDown=backdropDown; backdropDown=false;
  if(wasDown&&modal.open&&modal.classList.contains('light-dismiss')&&outsideDialog(e)) modal.close();
});
modal.addEventListener('close',()=>{
  modal.classList.remove('light-dismiss','bright-dialog');
  stopMedia(modal);
  if(capture?.state==='recording') capture.stop();
  capture?.stream.getTracks().forEach(t=>t.stop());
  capture=null;
  visit={plate:'',index:0};
  modal.replaceChildren();
  if(focusAfterDialog?.isConnected) focusAfterDialog.focus();
});
function filePick(inputEl, emptyText='未选择文件'){
  const pick=button('选择文件',()=>inputEl.click(),'secondary small-button file-pick-btn');
  const name=h('span',{class:'file-pick-name'},emptyText);
  inputEl.classList.add('file-native');
  inputEl.setAttribute('tabindex','-1');
  inputEl.setAttribute('aria-hidden','true');
  inputEl.addEventListener('change',()=>{
    const names=[...(inputEl.files||[])].map(f=>f.name);
    name.textContent=names.length?names.join('、'):emptyText;
    name.classList.toggle('has-file',names.length>0);
  });
  return h('span',{class:'file-pick'},pick,name,inputEl);
}
function field(label, control){return h('label',{class:'field'},label,control)}
function input(type,val='',options={}){
  const node=h('input',{type,...options});
  if(type!=='file') node.value=val;
  return node;
}
function selectField(values, current=''){
  const node=h('select',{},values.map(([key,label])=>h('option',{value:key},label)));
  node.value=current||values[0]?.[0]||'';
  return node;
}
function formActions(form,label, action){
  const output=h('p',{class:'error',role:'alert'});
  const save=h('button',{type:'submit',class:'primary'},label);
  form.append(output,h('div',{class:'edit-footer'},button('取消',()=>modal.close()),save));
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    output.textContent='';
    save.disabled=true;
    try {await action()}
    catch(error){output.textContent=error.message || '未保存，请尝试重试。'}
    finally {save.disabled=false}
  });
}
function editArchive(archive){
  showDialog(archive?'编辑档案':'新建档案',target=>{
    const form=h('form');
    const name=input('text',archive?.name,{required:true,maxlength:60});
    const type=selectField(Object.entries(typeNames),archive?.type);
    const context=input('text',archive?.context,{maxlength:90});
    const period=input('text',archive?.period,{maxlength:60});
    const about=h('textarea',{maxlength:6000},archive?.about||'');
    const cover=input('file','',{accept:'image/jpeg,image/png,image/webp,image/gif'});
    const remove=h('input',{type:'checkbox'});
    form.append(field('名称',name),field('类型',type),field('关系或作品名（选填）',context),field('时间范围（选填）',period),
      field('档案说明（选填）',about),field('封面照片（选填）',filePick(cover,'未选择照片')));
    if(archive?.cover)form.append(h('label',{},remove,'清除封面'));
    formActions(form,'保存档案',async()=>{
      if(!name.value.trim())throw new Error('请填写档案名称。');
      const id=archive?.id||uuid();
      const fields={name:name.value.trim(),type:type.value,context:context.value.trim(),period:period.value.trim(),about:about.value.trim(),
        cover:cover.files[0]?fromFile(cover.files[0],'image'):remove.checked?null:archive?.cover||null};
      await update(next=>{
        if(archive){
          const current=next.archives.find(x=>x.id===id);
          if(!current)throw new Error('这份档案已在另一个窗口删除。');
          Object.assign(current,fields);
        }else next.archives.unshift({id,...fields,moments:[],sample:false});
      },{renderAfter:false});
      modal.close();recordTab='moments';
      if(route()[1]===id)render(false);else go('archive',id);
      say('档案已保存。');
    });
    target.append(form);
  });
}
function microphone(target, onRecording){
  const message=p('可从文件上传，也可在支持录音的浏览器直接录制。','modal-note');
  const recordButton=button('开始录音',async()=>{
    if(capture?.state==='recording'){capture.stop();return}
    if(!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder){
      message.textContent='当前浏览器无法录音，可以选择一个现有的音频文件。';
      return;
    }
    recordButton.disabled=true;
    const formStillOpen=()=>modal.open&&target.isConnected;
    let stream;
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true});
      if(!formStillOpen()){stream.getTracks().forEach(t=>t.stop());return}
      const types=['audio/webm;codecs=opus','audio/mp4'];
      const mimeType=types.find(type=>MediaRecorder.isTypeSupported(type));
      const rec=new MediaRecorder(stream,mimeType?{mimeType}:undefined);
      const chunks=[];
      capture=rec;
      rec.addEventListener('dataavailable',event=>{if(event.data.size)chunks.push(event.data)});
      const timeout=setTimeout(()=>{if(rec.state==='recording') rec.stop()},60000);
      rec.addEventListener('stop',()=>{
        clearTimeout(timeout);
        stream.getTracks().forEach(t=>t.stop());
        if(capture===rec)capture=null;
        if(!formStillOpen())return;
        recordButton.textContent='重新录一段';
        const actual=(rec.mimeType || chunks[0]?.type || '').split(';')[0];
        const audioType=actual==='video/webm'?'audio/webm':actual;
        if(!chunks.length || !audioType){message.textContent='没有录到声音，请重试。';return}
        const ext=audioType==='audio/mp4'?'m4a':audioType==='audio/ogg'?'ogg':'webm';
        const file=new Blob(chunks,{type:audioType});
        onRecording({name:'我的录音.'+ext, type:audioType, blob:file});
        message.textContent='录音已完成。试听后保存片段。';
      },{once:true});
      rec.addEventListener('error',()=>{clearTimeout(timeout);stream.getTracks().forEach(t=>t.stop());capture=null;recordButton.textContent='开始录音';message.textContent='录音中断，请重试。'},{once:true});
      rec.start();
      recordButton.textContent='停止录音';
      message.textContent='正在录音，最长 60 秒。';
    } catch (_) {
      stream?.getTracks().forEach(t=>t.stop());
      message.textContent='无法使用麦克风，请允许权限或上传音频文件。';
    } finally{recordButton.disabled=false}
  },'secondary small-button');
  target.append(recordButton,message);
}
function editMoment(archive,moment){
  showDialog(moment?'编辑片段':'添加记忆片段',target=>{
    const form=h('form');
    const title=input('text',moment?.title,{required:true,maxlength:100});
    const date=input('text',moment?.date,{maxlength:45,placeholder:'例如 2026-03-08 或 1996'});
    const story=h('textarea',{maxlength:6000},moment?.story||'');
    const files=input('file','',{multiple:true,accept:'image/jpeg,image/png,image/webp,image/gif,audio/*,video/mp4,video/webm,video/quicktime'});
    const kept=new Set(moment?.media.map((_,i)=>i)||[]);
    let recording=null;
    const recordArea=h('div');
    const preview=h('div');
    microphone(recordArea,result=>{
      recording=result;
      preview.replaceChildren(playControl(recording,false,'我的录音'),button('取消这段录音',()=>{recording=null;stopMedia(preview);preview.replaceChildren()},'text-button small-button'));
    });
    form.append(field('标题',title),field('日期（选填）',date),field('记录（选填）',story));
    if(moment?.media.length)form.append(h('div',{class:'checklist'},h('strong',{},'保留的媒体'),
       moment.media.map((media,i)=>{const check=h('input',{type:'checkbox',checked:true,onchange:e=>e.target.checked?kept.add(i):kept.delete(i)});
       return h('label',{},check,media.name)})));
    form.append(field('添加照片、声音或视频（单个文件 20 MB 内）',filePick(files)),recordArea,preview);
    formActions(form,'保存片段',async()=>{
      if(capture?.state==='recording')throw new Error('先停止录音再保存。');
      if(!title.value.trim())throw new Error('请填写片段标题。');
      const appended=Array.from(files.files, f=>fromFile(f));
      if(recording)appended.push(recording);
      const old=moment?.media||[];
      const all=[...old.filter((_,i)=>kept.has(i)),...appended];
      if(all.length>10)throw new Error('单个片段最多可保存 10 个媒体文件。');
      if(!story.value.trim()&&!all.length)throw new Error('添加一段文字、照片、声音或视频。');
      const id=moment?.id||uuid();
      let unsynced=false;
      await update(next=>{
        const a=next.archives.find(x=>x.id===archive.id);
        if(!a)throw new Error('档案已被删除。');
        const item={id,title:title.value.trim(),date:date.value.trim(),story:story.value.trim(),media:all,sources:moment?.sources||[]};
        if(moment){
          if(!a.moments.some(x=>x.id===id))throw new Error('片段已被删除。');
          if(kept.size!==old.length){
            unsynced=next.simulated.queue.some(q=>q.archiveId===a.id&&q.recordId===id);
            dropRecordCopies(next,a.id,id);
          }else{
            for(const copy of next.simulated.queue)if(copy.archiveId===a.id&&copy.recordId===id)copy.title=item.title;
          }
          a.moments=a.moments.map(x=>x.id===id?item:x);
        } else a.moments.unshift(item);
      },{renderAfter:false});
      modal.close();
      if(route()[2]===id)render(false);else go('record',archive.id,id);
      say(unsynced?'片段已保存。变更过的录音需要重新同步。':'片段已保存。');
    });
    target.append(form);
  });
}
function confirmDialog(title, description, action){
  showDialog(title,target=>{
    const status=h('p',{class:'error',role:'alert'});
    const yes=button('确认',async()=>{
      yes.disabled=true;
      try{await action();modal.close()}
      catch(error){status.textContent=error.message;yes.disabled=false}
    },'danger');
    target.append(status,h('div',{class:'edit-footer'},button('取消',()=>modal.close()),yes));
  },description);
}
function deleteArchiveDialog(archive){
  confirmDialog('删除「'+archive.name+'」？','它的片段、模拟设备副本和迹片关联会一并删除。可以先导出档案。',async()=>{
    await update(next=>{
      next.archives=next.archives.filter(a=>a.id!==archive.id);
      for(const key of plates)if(next.simulated.bindings[key]===archive.id)delete next.simulated.bindings[key];
      dropRecordCopies(next,archive.id);
    },{renderAfter:false});
    go('archives');say('档案和它的模拟设备记录已删除。');
  });
}
function selectedArchiveFor(plate){return findArchive(data.simulated.bindings[plate])}
const deviceQueue=()=>data.simulated.queue.map(item=>audioRows(findArchive(item.archiveId)).find(audio=>audio.id===item.id)).filter(Boolean);
/* v25: first bound plate that has an archive, and default archive for recording pickers */
function firstBoundKey(){return plates.find(key=>selectedArchiveFor(key))||''}
function defaultRecordArchiveId(preferred=''){
  const eligible=data.archives.filter(a=>audioRows(a).length);
  if(preferred&&eligible.some(a=>a.id===preferred)) return preferred;
  for(const key of plates){
    const a=selectedArchiveFor(key);
    if(a&&eligible.some(e=>e.id===a.id)) return a.id;
  }
  return eligible[0]?.id||'';
}
function saveBinding(plate, archiveId){
  return update(next=>{
    if(!plates.includes(plate)||!next.archives.some(a=>a.id===archiveId))throw new Error('迹片或档案已不可用。');
    for(const key of plates) if(next.simulated.bindings[key]===archiveId)delete next.simulated.bindings[key];
    next.simulated.bindings[plate]=archiveId;
  });
}
function bindDialog(plate='',archiveId='',after){ discsPanel(plate,archiveId,after) }
function syncDialog(archiveId='',initial=[]){ recordingsPanel(archiveId,initial) }
/* v24: 记忆碟片 panel. Same glass sheet as 灯光亮度. Manage plates: choose a plate, bind / change / unbind an archive. */
function discsPanel(plate='',archiveId='',after){
  let sel=plates.includes(plate)?plate:(plates.find(k=>!selectedArchiveFor(k))||plates[0]);
  let chosen=archiveId||selectedArchiveFor(sel)?.id||'';
  let confirmUnbind=false;
  showDialog('迹片',target=>{
    const body=h('div',{class:'dp'});
    target.append(body);
    function draw(){
      const bound=selectedArchiveFor(sel);
      const boundCount=plates.filter(k=>selectedArchiveFor(k)).length;
      const nodes=[h('p',{class:'dp-lead'},boundCount+' / '+plates.length+' 张已绑定档案')];
      nodes.push(h('div',{class:'dp-plates',role:'radiogroup','aria-label':'迹片'},plates.map(key=>{
        const a=selectedArchiveFor(key);
        return h('button',{type:'button',class:'dp-plate'+(key===sel?' is-selected':''),role:'radio','aria-checked':String(key===sel),'data-plate':key,
          onclick:()=>{ if(sel!==key){sel=key;chosen=selectedArchiveFor(key)?.id||archiveId||'';confirmUnbind=false} draw() }},
          h('span',{class:'dp-disc'+(a?' is-bound':''),'aria-hidden':'true'}),
          h('strong',{},key),
          h('small',{},a?a.name:'未绑定'));
      })));
      if(!data.archives.length){
        nodes.push(h('p',{class:'dp-note'},'先建立一份档案，再回来绑定迹片。'));
      }else{
        nodes.push(h('p',{class:'dp-label'},sel+' 对应档案'));
        nodes.push(h('div',{class:'dp-list',role:'radiogroup','aria-label':'对应档案'},data.archives.map(a=>{
          const on=chosen===a.id;
          const other=plates.find(k=>k!==sel&&selectedArchiveFor(k)?.id===a.id);
          return h('button',{type:'button',class:'dp-choice'+(on?' is-selected':''),role:'radio','aria-checked':String(on),'data-archive':a.id,
            onclick:()=>{chosen=a.id;confirmUnbind=false;draw()}},
            image(a.cover,a.name+'封面','dp-thumb'),
            h('span',{class:'dp-text'},h('b',{},a.name),other&&h('small',{},'已在 '+other)),
            h('span',{class:'dp-radio','aria-hidden':'true'}));
        })));
        const note=chosen&&bound&&bound.id!==chosen?'保存后会替换 '+sel+' 当前关联的档案。':bound?'选另一份档案可以更换。':'保存后，可以为这份档案选择要同步的录音。';
        nodes.push(h('p',{class:'dp-note'},note));
      }
      const err=h('p',{class:'error',role:'alert'});
      nodes.push(err);
      const actions=h('div',{class:'dp-actions'});
      if(bound){
        if(confirmUnbind){
          actions.append(button('取消',()=>{confirmUnbind=false;draw()},'dp-text'),
            button('确认解绑 '+sel,async()=>{
              try{await adapterUnbind(sel);confirmUnbind=false;chosen='';say('迹片已解绑。');draw()}
              catch(e){err.textContent=e.message||'未解绑，请重试。'}
            },'dp-danger'));
        }else actions.append(button('解绑 '+sel,()=>{confirmUnbind=true;draw()},'dp-text'));
      }
      if(data.archives.length){
        const same=bound&&bound.id===chosen;
        const label=after?'绑定并返回':bound?(same?'已绑定':'更换'):'绑定';
        actions.append(button(label,async e=>{
          if(!chosen){err.textContent='请先选择一份档案。';return}
          try{
            await saveBinding(sel,chosen);
            say('已绑定 '+sel+'。');
            if(after){after();return}
            draw();
          }catch(ex){err.textContent=ex.message||'未保存，请重试。'}
        },'primary dp-main',{disabled:!!(same&&!after)}));
      }
      nodes.push(actions);
      body.replaceChildren(...nodes);
    }
    draw();
  },'',{lightDismiss:true});
  modal.classList.add('bright-dialog','panel-dialog');
}
function adapterUnbind(key){ return ensureDeviceAdapter().unbindPlate(key) }
/* v24: 设备录音 panel. Same glass sheet as 灯光亮度. Choose recordings for the playback menu and manage the menu. */
function recordingsPanel(archiveId='',initial=[]){
  const eligible=data.archives.filter(a=>audioRows(a).length);
  let pick=defaultRecordArchiveId(archiveId);
  const selection=new Set(initial);
  let pendingRemove='';
  let choosingArchive=false;
  showDialog('设备录音',target=>{
    const body=h('div',{class:'dp'});
    target.append(body);
    function draw(){
      const queue=deviceQueue();
      const nodes=[h('p',{class:'dp-lead'},queue.length?'播放菜单里有 '+queue.length+' 段声音':'播放菜单还是空的')];
      if(!eligible.length){
        nodes.push(h('p',{class:'dp-note'},'档案里还没有声音。'));
      }else{
        const a=findArchive(pick);
        const boundPlate=plates.find(key=>selectedArchiveFor(key)?.id===a?.id);
        if(choosingArchive){
          nodes.push(h('p',{class:'dp-label'},'选择档案'));
          nodes.push(h('div',{class:'dp-chips',role:'radiogroup','aria-label':'选择档案'},eligible.map(x=>
            h('button',{type:'button',class:'dp-chip'+(x.id===pick?' is-selected':''),role:'radio','aria-checked':String(x.id===pick),'data-archive':x.id,
              onclick:()=>{pick=x.id;pendingRemove='';choosingArchive=false;draw()}},x.name))));
          nodes.push(h('p',{class:'dp-note'},'选好档案后，会显示它的录音。'));
        }else{
          nodes.push(h('div',{class:'dp-arch-row'},
            h('div',{class:'dp-arch-meta'},
              a?image(a.cover,a.name+'封面','dp-thumb'):null,
              h('span',{class:'dp-text'},
                h('b',{},a?.name||'未选择档案'),
                h('small',{},boundPlate?'已绑定迹片 '+boundPlate:'这份档案还没有绑定迹片'))),
            button('切换档案',()=>{choosingArchive=true;draw()},'dp-link')));
          const context=h('p',{class:'dp-note'},boundPlate?'选择想在织迹台回访的录音。':'请先给这份档案绑定一张迹片。');
          if(!boundPlate&&a)context.append(' ',button('现在绑定',()=>discsPanel('',a.id,()=>recordingsPanel(a.id,[...selection])),'dp-link'));
          nodes.push(context);
          if(a){
            nodes.push(h('div',{class:'dp-list'},audioRows(a).map(track=>{
              const exists=data.simulated.queue.some(x=>x.id===track.id);
              const on=exists||selection.has(track.id);
              return h('button',{type:'button',class:'dp-choice dp-track'+(on?' is-selected':'')+(exists?' is-done':''),role:'checkbox','aria-checked':String(on),
                'aria-disabled':exists?'true':null,'data-track':track.id,
                onclick:()=>{ if(exists)return; selection.has(track.id)?selection.delete(track.id):selection.add(track.id); draw() }},
                h('span',{class:'dp-text'},h('b',{},track.title),exists&&h('small',{},'已在播放菜单')),
                h('span',{class:'dp-check','aria-hidden':'true'},on?'✓':''));
            })));
          }
        }
      }
      const err=h('p',{class:'error',role:'alert'});
      if(eligible.length&&!choosingArchive){
        nodes.push(err);
        const count=audioRows(findArchive(pick)).filter(x=>selection.has(x.id)&&!data.simulated.queue.some(q=>q.id===x.id)).length;
        nodes.push(h('div',{class:'dp-actions'},button(count?'加入播放菜单 · '+count+' 段':'加入播放菜单',async()=>{
          try{
            if(!plates.some(key=>selectedArchiveFor(key)?.id===pick))throw new Error('请先绑定对应迹片。');
            const rows=audioRows(findArchive(pick)).filter(x=>selection.has(x.id)&&!data.simulated.queue.some(q=>q.id===x.id));
            if(!rows.length)throw new Error('请选择尚未加入的录音。');
            const snapshots=await Promise.all(rows.map(async item=>{
              if(!item.media.blob){
                const response=await fetch(mediaUrl(item.media));
                if(!response.ok)throw new Error('无法读取录音文件。');
                await response.arrayBuffer();
              }
              return {id:item.id,archiveId:item.archiveId,recordId:item.recordId,title:item.title};
            }));
            await update(next=>{
              const live=next.archives.find(x=>x.id===pick);
              if(!plates.some(key=>next.simulated.bindings[key]===pick)||snapshots.some(r=>!audioRows(live).some(x=>x.id===r.id)))throw new Error('档案或录音有变更，请重新选择。');
              for(const copy of snapshots)if(!next.simulated.queue.some(item=>item.id===copy.id))next.simulated.queue.push(copy);
            });
            for(const s of snapshots)selection.delete(s.id);
            say('已加入 '+snapshots.length+' 段声音到播放菜单。');
            draw();
          }catch(ex){err.textContent=ex.message||'未加入，请重试。'}
        },'primary dp-main')));
      }
      if(queue.length){
        nodes.push(h('p',{class:'dp-label'},'播放菜单'));
        nodes.push(h('div',{class:'dp-list'},queue.map(item=>{
          const confirming=pendingRemove===item.id;
          return h('div',{class:'dp-choice dp-queued'},
            h('span',{class:'dp-text'},h('b',{},item.title),h('small',{},findArchive(item.archiveId)?.name||'')),
            confirming
              ? h('span',{class:'dp-inline'},button('取消',()=>{pendingRemove='';draw()},'dp-link'),
                  button('确认移除',async()=>{ try{await ensureDeviceAdapter().removeFromQueue(item.id);pendingRemove='';say('已移除。');draw()}catch(ex){err.textContent=ex.message} },'dp-danger small'))
              : button('移除',()=>{pendingRemove=item.id;draw()},'dp-link',{'aria-label':'移除 '+item.title}));
        })));
      }
      nodes.push(h('p',{class:'dp-foot'},'照片与文字继续保存在档案。'));
      body.replaceChildren(...nodes);
    }
    draw();
  },'',{lightDismiss:true});
  modal.classList.add('bright-dialog','panel-dialog');
}
function unplug(){
  stopMedia(modal);visit={plate:'',index:0};
}
function deviceDialog(){
  /* v25: empty state offers 用示例听一次 without writing demo bindings into saved state.
   * During the example, title shows 模拟体验; only the selected plate lights. */
  let demo=false;
  let demoPlate='';
  let demoIndex=0;
  const demoArchiveId='sample-dogs';
  function demoTracks(){
    const a=findArchive(demoArchiveId);
    const order=['dog-barks','dog-george','dog-breath'];
    return audioRows(a).filter(t=>order.includes(t.recordId)).sort((x,y)=>order.indexOf(x.recordId)-order.indexOf(y.recordId));
  }
  function setTitle(){
    const el=modal.querySelector('#dialog-header');
    if(!el) return;
    el.replaceChildren();
    el.append('试用织迹台');
    if(demo) el.append(' ',h('span',{class:'demo-badge'},'模拟体验'));
  }
  showDialog('试用织迹台',target=>{
    const lamp=h('div',{class:'lamp','aria-hidden':'true'},
      ...plates.map((key)=>h('i',{'data-plate':key})));
    const lampLabel=h('p',{class:'lamp-label','aria-live':'polite'});
    const state=h('div',{'aria-live':'polite'});
    const panel=h('div');
    const buttons=h('div');
    target.append(lamp,lampLabel,state,panel,buttons);
    function lightPlates(activeKey){
      const on=Boolean(activeKey);
      lamp.classList.toggle('lit',on);
      for(const i of lamp.children){
        i.classList.toggle('is-on',on&&i.dataset.plate===activeKey);
      }
      if(activeKey){
        const name=demo
          ? (findArchive(demoArchiveId)?.name||'拉布拉多的声音档案')
          : (selectedArchiveFor(activeKey)?.name||'');
        const short=name.replace(/的声音档案$/,'');
        lampLabel.replaceChildren(h('strong',{},activeKey+' · '+short));
      }else lampLabel.replaceChildren();
    }
    function refresh(message=''){
      stopMedia(panel);
      setTitle();
      panel.replaceChildren();buttons.replaceChildren();
      if(demo){
        const archive=findArchive(demoArchiveId);
        const tracks=demoTracks();
        const plate=demoPlate||'';
        lightPlates(plate);
        if(!plate){
          state.replaceChildren(p(message||'示例：插入 T-01，看它亮起，再按旋钮听犬吠。'));
          buttons.append(row(
            button('插入 T-01 · 拉布拉多',()=>{demoPlate='T-01';demoIndex=0;refresh()},'primary'),
            button('结束示例',()=>{demo=false;demoPlate='';demoIndex=0;unplug();refresh()},'secondary')));
          return;
        }
        const track=tracks[demoIndex]||tracks[0];
        state.replaceChildren(p(message||('已插入 '+plate+' / '+(archive?.name||'拉布拉多'))));
        if(!track){
          panel.append(empty('示例声音不可用。'));
          buttons.append(button('结束示例',()=>{demo=false;demoPlate='';demoIndex=0;refresh()},'secondary'));
          return;
        }
        const player=h('audio',{src:mediaUrl(track.media),preload:'metadata'});
        player.volume=ensureDeviceAdapter().status().volume/100;
        const error=p('','error');
        const toggle=button('按压 · 播放',async()=>{
          if(!player.paused){player.pause();return}
          try{await player.play()}catch(_){error.textContent='此音频无法在当前浏览器播放，可回档案下载。'}
        },'primary');
        player.onplay=()=>{toggle.textContent='按压 · 暂停';stopMedia(root)};
        player.onpause=()=>toggle.textContent='按压 · 播放';
        player.onended=()=>toggle.textContent='按压 · 播放';
        panel.append(h('div',{class:'block'},h('small',{},(demoIndex+1)+' / '+tracks.length),h('h3',{},track.title),player,error));
        buttons.append(h('div',{class:'edit-footer'},
          button('取出迹片',()=>{demoPlate='';demoIndex=0;stopMedia(panel);refresh('已取出示例迹片。')}),
          button('旋转 · 下一段',()=>{demoIndex=(demoIndex+1)%tracks.length;refresh()},'secondary',{disabled:tracks.length<2}),
          toggle,
          button('结束示例',()=>{demo=false;demoPlate='';demoIndex=0;stopMedia(panel);refresh()},'text-button')));
        return;
      }
      const archive=selectedArchiveFor(visit.plate);
      const tracks=deviceQueue().filter(t=>t.archiveId===archive?.id);
      lightPlates(archive?visit.plate:'');
      state.replaceChildren(p(message|| (archive?'已插入 '+visit.plate+' / '+archive.name:'等待插片。选一张已绑定的迹片。')));
      if(!archive){
        const usable=plates.filter(key=>selectedArchiveFor(key));
        if(usable.length){
          buttons.append(row(...usable.map(key=>button('插入 '+key+' · '+selectedArchiveFor(key).name,()=>{visit={plate:key,index:0};refresh()},'primary'))));
        }else{
          buttons.append(row(
            button('用示例听一次',()=>{demo=true;demoPlate='';demoIndex=0;refresh()},'primary'),
            button('绑定我的迹片',()=>bindDialog('','',deviceDialog),'secondary')));
        }
        return;
      }
      const track=tracks[visit.index];
      if(!track){
        panel.append(empty('这份档案没有同步的声音。'));
        buttons.append(row(button('去选择录音',()=>{unplug();syncDialog(archive.id)},'primary'),
          button('取出迹片',()=>{unplug();refresh('已取出迹片，灯槽熄灭。')})));
        return;
      }
      const player=h('audio',{src:mediaUrl(track.media),preload:'metadata'});
      player.volume=ensureDeviceAdapter().status().volume/100;
      const error=p('','error');
      const toggle=button('按压 · 播放',async()=>{
        if(!player.paused){player.pause();return}
        try{await player.play()}catch(_){error.textContent='此音频无法在当前浏览器播放，可回档案下载。'}
      },'primary');
      player.onplay=()=>{toggle.textContent='按压 · 暂停';stopMedia(root)};
      player.onpause=()=>toggle.textContent='按压 · 播放';
      player.onended=()=>toggle.textContent='按压 · 播放';
      panel.append(h('div',{class:'block'},h('small',{},(visit.index+1)+' / '+tracks.length),h('h3',{},track.title),player,error));
      buttons.append(h('div',{class:'edit-footer'},button('取出迹片',()=>{unplug();refresh('已取出迹片，声音停止。')}),
        button('旋转 · 下一段',()=>{visit.index=(visit.index+1)%tracks.length;refresh()},'secondary',{disabled:tracks.length<2}),toggle));
    }
    refresh();
  },'插片点灯，转动选段，按压播放，取出后停止。');
}
function statTile(icon,value,label,note){
  return h('div',{class:'stat-tile'},h('div',{class:'stat-top'},svgIcon(navIcons[icon]),h('em',{},value)),h('b',{},label),h('small',{},note));
}
function bentoCard({icon, value, title, note, onClick, track}){
  const body=[
    h('span',{class:'bento-top'},svgIcon(navIcons[icon]||navIcons.device),h('em',{},value)),
    h('b',{},title),
    note&&h('em',{},note),
    track!=null&&h('div',{class:'mini-track','aria-hidden':'true'},h('i',{style:'--v:'+Math.max(0,Math.min(1,track))}))
  ];
  if(onClick) return button(body,onClick,'bento-card');
  return h('div',{class:'bento-card'},...body);
}
const ICON_SUN=['M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z','M12 2.6v2.2','M12 19.2v2.2','M2.6 12h2.2','M19.2 12h2.2','M5.4 5.4 7 7','M17 17l1.6 1.6','M5.4 18.6 7 17','M17 7l1.6-1.6'];
/* v23: Apple Control Center style vertical brightness control.
 * Tall rounded glass column, warm fill rising from the bottom, drag up/down (or tap) to set.
 * Glass is transparent and still: no traveling reflection. While the finger drags, the glass
 * only becomes a touch clearer and the fill edge softens; on release it settles back. */
const ICON_VOLUME_COL=['M11 5 6.5 9H3v6h3.5L11 19V5z','M15.1 9.2a4 4 0 0 1 0 5.6','M17.8 6.5a7.8 7.8 0 0 1 0 11'];
const ICON_VOLUME_COL_MUTED=['M11 5 6.5 9H3v6h3.5L11 19V5z','M15.5 9.5l5 5','M20.5 9.5l-5 5'];
/* v24: the same vertical glass column also serves 扬声器 volume.
 * opts: {label, icon, iconLow, save(value), lowBelow} */
function verticalBrightness(adapter, initial, onLive, opts={}){
  const label=opts.label||'灯光亮度';
  const iconPaths=opts.icon||ICON_SUN;
  const saveValue=opts.save||(v=>adapter.setBrightness(v).then(()=>refreshBrightnessCards(v)));
  let value=Math.max(0,Math.min(100,Math.round(initial)));
  const fill=h('div',{class:'vb-fill','aria-hidden':'true'});
  const pct=h('output',{class:'vb-pct'},value+'%');
  const icon=h('span',{class:'vb-icon','aria-hidden':'true'},svgIcon(iconPaths,{'stroke-width':'1.7'}));
  const col=h('div',{class:'vb-col',role:'slider',tabindex:'0','aria-label':label,'aria-orientation':'vertical',
    'aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':String(value),'aria-valuetext':value+'%'},
    fill,h('span',{class:'vb-glass','aria-hidden':'true'}),icon,pct);
  function paint(){
    col.style.setProperty('--v',String(value));
    pct.textContent=value+'%';
    col.setAttribute('aria-valuenow',String(value));
    col.setAttribute('aria-valuetext',value+'%');
    col.classList.toggle('is-low',value<(opts.lowBelow??22));
    if(opts.iconLow){
      const want=value===0;
      if(col.dataset.iconState!==String(want)){ col.dataset.iconState=String(want); icon.replaceChildren(svgIcon(want?opts.iconLow:iconPaths,{'stroke-width':'1.7'})) }
    }
    onLive?.(value);
  }
  function fromY(clientY){
    const r=col.getBoundingClientRect();
    const ratio=1-(clientY-r.top)/Math.max(1,r.height);
    return Math.round(Math.max(0,Math.min(1,ratio))*100);
  }
  let dragging=false, activeId=null, saveTimer=0, lastSaved=value;
  function save(){
    clearTimeout(saveTimer); saveTimer=0;
    if(value===lastSaved) return;
    lastSaved=value;
    Promise.resolve().then(()=>saveValue(value)).catch(issue);
  }
  function scheduleSave(){ clearTimeout(saveTimer); saveTimer=setTimeout(save,260) }
  col.addEventListener('pointerdown',e=>{
    if(e.button!==undefined&&e.button!==0) return;
    dragging=true; activeId=e.pointerId;
    try{col.setPointerCapture(e.pointerId)}catch(_){}
    col.classList.add('is-dragging');
    value=fromY(e.clientY); paint();
    e.preventDefault();
  });
  col.addEventListener('pointermove',e=>{
    if(!dragging||e.pointerId!==activeId) return;
    const next=fromY(e.clientY);
    if(next!==value){value=next;paint();scheduleSave()}
  });
  const end=e=>{
    if(!dragging||(e&&e.pointerId!==activeId)) return;
    dragging=false; activeId=null;
    col.classList.remove('is-dragging');
    col.classList.add('is-settling');
    setTimeout(()=>col.classList.remove('is-settling'),420);
    save();
  };
  col.addEventListener('pointerup',end);
  col.addEventListener('pointercancel',end);
  col.addEventListener('lostpointercapture',end);
  col.addEventListener('keydown',e=>{
    const step=e.shiftKey?10:5;
    let next=value;
    if(e.key==='ArrowUp'||e.key==='ArrowRight') next=value+step;
    else if(e.key==='ArrowDown'||e.key==='ArrowLeft') next=value-step;
    else if(e.key==='Home') next=0;
    else if(e.key==='End') next=100;
    else if(e.key==='PageUp') next=value+10;
    else if(e.key==='PageDown') next=value-10;
    else return;
    e.preventDefault();
    value=Math.max(0,Math.min(100,next)); paint(); save();
  });
  paint();
  return {col, get value(){return value}, flush:save};
}
function refreshBrightnessCards(v){
  for(const card of root.querySelectorAll('.bento-card')){
    if(!card.textContent.includes('灯光亮度')) continue;
    const em=card.querySelector('.bento-top em');
    if(em) em.textContent=v+'%';
    const bar=card.querySelector('.mini-track i');
    if(bar) bar.style.setProperty('--v',String(v/100));
  }
  const quiet=root.querySelector('.device-quiet');
  if(quiet){
    const labels=[...quiet.querySelectorAll('label.field')];
    const lab=labels.find(l=>l.textContent.trim().startsWith('灯光亮度'));
    const range=lab&&lab.querySelector('input[type=range]');
    const out=lab&&lab.querySelector('output');
    if(range&&document.activeElement!==range) range.value=String(v);
    if(out) out.textContent=v+'%';
  }
}
function controlSheet(kind){
  const adapter=ensureDeviceAdapter();
  const st=adapter.status();
  const isBright=kind==='brightness';
  if(isBright){
    let control=null;
    showDialog('灯光亮度',target=>{
      control=verticalBrightness(adapter,st.brightness);
      target.append(h('div',{class:'vb-wrap'},control.col,
        p('上下拖动调节暖光亮度','vb-hint'),
        button('完成',()=>modal.close(),'primary vb-done')));
    },'',{lightDismiss:true});
    modal.classList.add('bright-dialog');
    modal.addEventListener('close',()=>control?.flush(),{once:true});
    return;
  }
  /* v24: speaker volume uses the same vertical glass control as brightness */
  let control=null;
  showDialog('扬声器音量',target=>{
    control=verticalBrightness(adapter,st.volume,null,{label:'扬声器音量',icon:ICON_VOLUME_COL,iconLow:ICON_VOLUME_COL_MUTED,lowBelow:0,
      save:v=>adapter.setVolume(v).then(()=>refreshVolumeCards(v))});
    control.col.classList.add('vb-volume');
    target.append(h('div',{class:'vb-wrap'},control.col,
      p('上下拖动调节扬声器音量','vb-hint'),
      button('完成',()=>modal.close(),'primary vb-done')));
  },'',{lightDismiss:true});
  modal.classList.add('bright-dialog');
  modal.addEventListener('close',()=>control?.flush(),{once:true});
}
function refreshVolumeCards(v){
  for(const card of root.querySelectorAll('.bento-card')){
    if(!card.textContent.includes('扬声器')) continue;
    const em=card.querySelector('.bento-top em');
    if(em) em.textContent=v<30?'低':v<70?'中':'高';
    const note=[...card.querySelectorAll('em')].find(e=>e.textContent.startsWith('音量'));
    if(note) note.textContent='音量 '+v+'%';
    const bar=card.querySelector('.mini-track i');
    if(bar) bar.style.setProperty('--v',String(v/100));
  }
  const quiet=root.querySelector('.device-quiet');
  if(quiet){
    const lab=[...quiet.querySelectorAll('label.field')].find(l=>l.textContent.trim().startsWith('扬声器音量'));
    const range=lab&&lab.querySelector('input[type=range]');
    const out=lab&&lab.querySelector('output');
    if(range&&document.activeElement!==range) range.value=String(v);
    if(out) out.textContent=v+'%';
  }
}
function deviceView(){
  const adapter=ensureDeviceAdapter();
  const st=adapter.status();
  const queue=deviceQueue();
  const boundKey=firstBoundKey();
  const boundArch=boundKey?selectedArchiveFor(boundKey):null;
  const pickId=boundArch?.id||'';
  const nextLabel=!st.boundCount?'绑定迹片':!st.queueCount?('为 '+boundKey+' 选择录音'):'试用织迹台';
  const nextAction=!st.boundCount?()=>bindDialog():!st.queueCount?()=>syncDialog(pickId):()=>deviceDialog();
  const openRecordings=()=>syncDialog(pickId);
  const deviceHead=h('section',{class:'device-hero'},
    h('div',{class:'device-hero-media'},
      image(fixture('trace-one.jpg'),'织迹台产品实渲：四张拱形迹片、长底座和右侧旋钮'),
      h('span',{class:'device-callout device-callout-slot'},'插片处'),
      h('span',{class:'device-callout device-callout-knob'},'旋钮')),
    h('div',{class:'device-info'},
      h('p',{class:'device-pitch'},'在手机里选好声音，插上这张迹片就能听。'),
      p(st.boundCount+' 张已绑定 · '+st.queueCount+' 段声音已准备'),
      p('插入迹片，旋转选段，按压播放。取出迹片，结束回访。','muted'),
      row(button(nextLabel,nextAction,'primary'), nextLabel!=='试用织迹台'&&button('试用织迹台',()=>deviceDialog(),'secondary'))));

  const first=queue[0];
  const firstArch=first&&findArchive(first.archiveId);
  const now=h('section',{class:'device-now'},
    firstArch?image(firstArch.cover,firstArch.name+'封面','thumb'):h('div',{class:'thumb empty-image','aria-hidden':'true'}),
    h('div',{class:'meta'},
      h('b',{},first?first.title:'还没有可播放的声音'),
      h('small',{},first?(firstArch?.name||''):'绑定迹片并选择录音后，可在这里试听')),
    button(first?'▶':'＋', first?()=>deviceDialog():openRecordings,'play',{'aria-label':first?'试用织迹台':'选择录音'}));

  function makeBento(){
    return h('div',{class:'bento'},
      bentoCard({icon:'stat_disc',value:st.boundCount+' / '+st.plateCount+' 张',title:'迹片',note:st.boundCount+' 张已绑定档案',onClick:()=>bindDialog()}),
      bentoCard({icon:'stat_volume',value:st.brightness+'%',title:'灯光亮度',note:'暖光',track:st.brightness/100,onClick:()=>controlSheet('brightness')}),
      bentoCard({icon:'stat_sound',value:st.volume<30?'低':st.volume<70?'中':'高',title:'扬声器',note:'音量 '+st.volume+'%',track:st.volume/100,onClick:()=>controlSheet('volume')}),
      bentoCard({icon:'stat_plate',value:st.queueCount+' 段',title:'设备录音',note:st.queueCount?'已加入播放菜单':'还没有同步',onClick:openRecordings}));
  }
  const bento=makeBento();
  const bentoWide=makeBento();

  const binding=h('section',{class:'block'},h('h2',{},'迹片'),p('每张迹片对应一份档案。','muted'),
    plates.map(key=>{
      const a=selectedArchiveFor(key);
      return h('div',{class:'plate-row'},h('div',{},h('strong',{},key),p(a?.name||'未绑定','muted')),
        row(button(a?'更换':'绑定',()=>bindDialog(key),'secondary small-button'),
          a&&button('解绑',()=>confirmDialog('解绑 '+key+'？','档案和已加入的录音依然可在 App 中查看。',async()=>{
            await adapter.unbindPlate(key);say('迹片已解绑。');
          }),'text-button small-button')));
    }));

  const tray=h('section',{class:'block'},h('h2',{},'播放菜单'),p('已准备在织迹台上回访的声音。','muted'),
    queue.length?h('ul',{class:'tray-list'},queue.map(item=>h('li',{},h('div',{},h('strong',{},item.title),h('small',{},findArchive(item.archiveId)?.name)),
      button('移除',()=>confirmDialog('从播放菜单移除？','原始录音仍可在档案里听。',async()=>{
        await adapter.removeFromQueue(item.id);say('已移除。');
      }),'text-button small-button',{'aria-label':'移除 '+item.title})))):p('还没有声音。','modal-note'),
    row(button('选择录音',openRecordings,'secondary small-button'),button('试用织迹台',()=>deviceDialog(),'primary small-button')));

  const volSlider=input('range',String(st.volume),{min:0,max:100});
  const volOut=h('output',{},st.volume+'%');
  volSlider.oninput=()=>volOut.textContent=volSlider.value+'%';
  volSlider.onchange=()=>adapter.setVolume(Number(volSlider.value)).catch(issue);
  const brightSlider=input('range',String(st.brightness),{min:0,max:100});
  const brightOut=h('output',{},st.brightness+'%');
  brightSlider.oninput=()=>brightOut.textContent=brightSlider.value+'%';
  brightSlider.onchange=()=>adapter.setBrightness(Number(brightSlider.value)).catch(issue);

  const quiet=h('details',{class:'block device-quiet'},h('summary',{},'设备设置'),
    field('扬声器音量',h('span',{class:'range-row'},volSlider,volOut)),
    field('灯光亮度',h('span',{class:'range-row'},brightSlider,brightOut)));

  /* v25: wide desktop projection keeps product + playback side by side */
  const phoneStack=h('div',{class:'device-phone-stack'},deviceHead, now, bento, h('div',{class:'device-work'},binding,tray), quiet);
  const wideLeft=h('div',{class:'device-wide-left'},
    h('div',{class:'device-wide-media'},
      image(fixture('trace-one.jpg'),'织迹台产品实渲：四张拱形迹片、长底座和右侧旋钮'),
      h('span',{class:'device-callout device-callout-slot'},'插片处'),
      h('span',{class:'device-callout device-callout-knob'},'旋钮')),
    h('p',{class:'device-pitch device-pitch-wide'},'在手机里选好声音，插上这张迹片就能听。'));
  const wideRight=h('div',{class:'device-wide-right'},
    h('div',{class:'device-wide-status'},
      h('small',{},'当前档案'),
      h('b',{},boundArch?boundArch.name:(firstArch?firstArch.name:'还没有绑定迹片')),
      h('small',{},boundKey?(boundKey+(first?(' · '+first.title):' · 尚未选择录音')):(first?first.title:'绑定迹片并选择录音后，可在这里试听'))),
    h('section',{class:'device-now device-now-wide'},
      firstArch?image(firstArch.cover,firstArch.name+'封面','thumb'):(boundArch?image(boundArch.cover,boundArch.name+'封面','thumb'):h('div',{class:'thumb empty-image','aria-hidden':'true'})),
      h('div',{class:'meta'},
        h('b',{},first?first.title:(boundArch?'为 '+boundKey+' 选择录音':'还没有可播放的声音')),
        h('small',{},first?(firstArch?.name||''):(boundArch?(boundArch.name+' · 已绑定 '+boundKey):'绑定迹片并选择录音后，可在这里试听'))),
      button(first?'▶':(boundArch?'＋':'＋'), first?()=>deviceDialog():(boundArch?openRecordings:()=>bindDialog()),'play',{'aria-label':first?'试用织迹台':(boundArch?'选择录音':'绑定迹片')})),
    h('div',{class:'device-wide-actions'},
      row(button(nextLabel,nextAction,'primary'), button('试用织迹台',()=>deviceDialog(),'secondary')),
      bentoWide));
  const wideLayout=h('div',{class:'device-wide-layout'},wideLeft,wideRight);

  return h('div',{class:'device-page'},header('织迹台','声音与灯光主机 · 安排迹片和录音，准备一次桌边回访。',null,'DEVICE'),
    wideLayout, phoneStack);
}
async function downloadBackup(archiveId){
  say('正在打包照片、音频和档案。');
  try{
    const snapshot=await libraryTransaction(db);
    const archive=archiveId?snapshot.archives.find(a=>a.id===archiveId):null;
    if(archiveId&&!archive)throw new Error('档案已删除。');
    const file=await packageArchive(archive?extractArchive(snapshot,archive.id):snapshot);
    startDownload(file,'余迹-'+backupName(archive?.name)+'-'+new Date().toISOString().slice(0,10)+'.zip');
    say('备份已生成。');
  }catch(error){issue(error)}
}
function restoreDialog(){
  showDialog('从 ZIP 恢复',target=>{
    const form=h('form');
    const picker=input('file','',{accept:'.zip,application/zip'}); /* v22: required dropped; hidden native input cannot show validation, submit checks pending */
    const preview=h('div',{class:'block'},'还没有选择备份文件。');
    let pending, attempt=0;
    picker.onchange=async()=>{
      const current=++attempt;
      pending=null;
      if(!picker.files[0]){preview.textContent='还没有选择备份文件。';return}
      preview.textContent='正在检查清单和媒体内容。';
      try{
        const restored=await restorePackage(picker.files[0]);
        if(current!==attempt)return;
        pending=restored;
        const count=restored.archives.reduce((n,a)=>n+a.moments.length,0);
        preview.textContent='可恢复 '+restored.archives.length+' 份档案、'+count+' 条片段。';
      }catch(error){if(current===attempt)preview.textContent=/[\u4e00-\u9fff]/.test(error?.message||'')?error.message:'这不是余迹备份 ZIP，请重新选择。';}
    };
    const consent=input('checkbox','',{required:true});
    form.append(field('选择余迹 ZIP 备份',filePick(picker,'未选择备份文件')),preview,h('label',{class:'field'},h('span',{class:'check-line'},consent,h('span',{},'确认用这份备份替换当前本机档案'))));
    formActions(form,'恢复备份',async()=>{
      if(!pending)throw new Error('请先选择通过检查的余迹备份。');
      const replacement=pending;
      await update(next=>Object.assign(next,replacement));
      modal.close();say('档案和媒体已恢复。');
    });
    target.append(form);
  },'恢复会替换这个浏览器当前的档案。需要保留现状时，请先下载备份。');
}
function backupView(){
  const shareUrl=/^https?:/.test(location.protocol)?new URL(location.pathname,location.origin).href:legacyUrl;
  const fieldUrl=input('url',shareUrl,{readonly:true,'aria-label':'当前网站地址'});
  const links=h('section',{class:'block'},h('h2',{},'复制网站链接'),
    p('链接打开余迹网站。本机保存的私人档案可通过备份文件另行带走。'),field('网站地址',fieldUrl),
    button('复制网站链接',async()=>{try{await navigator.clipboard.writeText(shareUrl);say('地址已复制。')}catch(_){fieldUrl.select();say('网址已选中，可手动复制。')}}));
  return h('div',{},header('数据与备份','你添加的档案和媒体存储在此浏览器，可带走一份完整副本。'),
    h('div',{class:'backup-grid'},
      h('section',{class:'block'},h('h2',{},'下载完整备份'),p('ZIP 内含实际照片、录音、视频和档案信息。可在另一浏览器恢复。'),
        row(button('下载备份 ZIP',()=>downloadBackup(),'primary'))),
      h('section',{class:'block'},h('h2',{},'恢复档案'),p('打开先前下载的余迹 ZIP，核对档案和媒体后恢复。'),
        row(button('选择并恢复 ZIP',restoreDialog)))),links);
}
function sourcesView(){
  return h('div',{},header('资料来源','三套公开示例的出处。实际作品与文件授权见对应资料页。'),
    ...Object.values(mediaSources).map(assetCredit),h('section',{class:'block'},h('h2',{},'文本与原始资料'),
      assetCredit(credit('The Story of My Life','Helen Keller','https://www.gutenberg.org/ebooks/2397')),
      assetCredit(credit('The Story of My Life, Version 2','George Cooney · LibriVox','https://librivox.org/the-story-of-my-life-by-helen-keller-2/')),
      h('p',{},h('a',{href:globalThis.inlineAssets?.['Wesnoth-GPL-2.0.txt']||'lib/Wesnoth-GPL-2.0.txt',download:'GPL-2.0.txt'},'保存 GPL v2 许可文本'))));
}
const routeDepth=section=>section==='record'?2:(section==='archive'||section==='backup'||section==='sources')?1:0;
let lastRoute=null;
let lastNavIndex=null;
function transitionClass(section){
  const depth=routeDepth(section);
  let kind='anim-tab';
  if(lastRoute){
    const prevDepth=routeDepth(lastRoute.section);
    if(depth>prevDepth)kind='anim-push';
    else if(depth<prevDepth)kind='anim-back';
    else if(lastRoute.section===section&&lastRoute.id===route()[1])kind='';
  }
  lastRoute={section,id:route()[1]};
  return kind;
}
function restoreScroll(y){
  navRestoring=true;
  const apply=()=>window.scrollTo(0,y);
  apply();
  requestAnimationFrame(()=>{apply();requestAnimationFrame(()=>{apply();
    /* images may still be loading and change the page height */
    const imgs=[...root.querySelectorAll('img')].filter(i=>!i.complete);
    let left=imgs.length;
    if(left) for(const img of imgs) img.addEventListener('load',()=>{ if(--left<=0) apply() },{once:true});
    setTimeout(()=>{apply();navRestoring=false},imgs.length?420:60);
  })});
}
function render(moveFocus=true, restore=null){
  if(!data)return;
  stopMedia(root);releaseMediaUrls();
  const [section,id,recordId]=route();
  const archive=findArchive(id), moment=findMoment(archive,recordId);
  let active=section, content;
  if(section==='archive'||section==='record'){
    active='archives';
    content=(section==='archive'&&archive)?archiveView(archive,restore):moment?recordView(archive,moment):h('div',{},header('资料找不到了'),button('返回档案',()=>go('archives')));
  } else if(section==='archives')content=archivesView();
  else if(section==='device')content=deviceView();
  else if(section==='backup')content=backupView();
  else if(section==='sources')content=sourcesView();
  else {active='home';content=homeView()}
  document.body.classList.toggle('page-device', section==='device');
  const main=h('main',{class:'main '+transitionClass(section),id:'main',tabindex:-1},content);
  const side=h('aside',{class:'side'},logo(),h('nav',{'aria-label':'主导航'},navs.map(n=>navButton(...n,active))),
    h('div',{class:'foot-nav'},p('档案保存在此浏览器','local-note')));
  /* v24: top-right 来源 / 备份 entries removed */
  const mobileHeader=h('header',{class:'mobile-top'},logo());
  const navIndex=navs.findIndex(n=>n[0]===active);
  const mobileNav=h('nav',{class:'mobile-nav','aria-label':'手机导航','data-active':String(navIndex),style:'--i:'+Math.max(navIndex,0)},
    h('span',{class:'nav-indicator','aria-hidden':'true'}),navs.map(n=>navButton(...n,active)));
  const tabChanged=navIndex>=0&&lastNavIndex!==null&&lastNavIndex>=0&&lastNavIndex!==navIndex;
  if(tabChanged){
    mobileNav.style.setProperty('--i',String(lastNavIndex));
    requestAnimationFrame(()=>requestAnimationFrame(()=>mobileNav.style.setProperty('--i',String(navIndex))));
  }
  if(navIndex>=0)lastNavIndex=navIndex;
  const shell=h('div',{class:'shell'},side,mobileHeader,main,mobileNav);
  root.replaceChildren(shell);
  if(tabChanged) pulseGlass(50 + (navIndex-1)*28, 88, 480);
  if(restore){
    if(typeof restore.hero==='number' && active==='home'){ /* heroMemory already set before render */ }
    restoreScroll(restore.scroll||0);
    if(moveFocus) main.focus({preventScroll:true});
  }
  else if(moveFocus){window.scrollTo(0,0);main.focus({preventScroll:true})}
}

/* v23: browser / phone back and forward */
function navPop(){
  if(modal.open)modal.close();
  let st=navState();
  if(!st){
    /* entry created outside our navigation (typed hash, old link) */
    navSeq+=1;
    st=navWrite({i:navSeq});
  }
  navSeq=Math.max(navSeq,st.i);
  const saved=navScrolls.get(st.i)||st;
  const sec=route()[0];
  if(sec==='home'||!location.hash) heroMemory=typeof saved.hero==='number'?saved.hero:heroMemory;
  render(true,{scroll:saved.scroll||0,hero:saved.hero,tab:saved.tab,tabArchive:saved.tabArchive});
}
addEventListener('popstate',()=>{ navPopTarget=location.hash; navPop(); });
addEventListener('hashchange',()=>{
  if(navPopTarget!==null){
    const same=navPopTarget===location.hash;
    navPopTarget=null;
    if(same){ if(modal.open)modal.close(); return }
  }
  if(modal.open)modal.close();
  navPop();
});
async function start(){
  try {
    db=await openLibrary();
    data=await libraryTransaction(db);
    if(!data){
      const initial=await migratePrevious();
      data=await libraryTransaction(db,current=>current||initial);
    }
    const updatedAssets={'dogs-breathing.mp3':'dogs-breathing-preview.mp3','wesnoth-theme.ogg':'wesnoth-preview.ogg'};
    if(data.archives.some(a=>a.moments.some(m=>m.media.some(x=>Object.hasOwn(updatedAssets,x.key))))){
      data=await libraryTransaction(db,current=>{
        for(const a of current.archives)for(const m of a.moments){
          m.media=m.media.map(x=>Object.hasOwn(updatedAssets,x.key)?fixture(updatedAssets[x.key]):x);
          if(m.id==='dog-breath')m.story=m.story.replace('原录音约 15 秒。','站内试听保留开头约 7 秒，来源页可听完整录音。');
          if(m.id==='wesnoth-audio'&&!m.story.includes('站内保存'))m.story=m.story.replace('对应主菜单场景。','对应主菜单场景。站内保存开头片段，完整音频见来源。');
        }
        return current;
      });
    }
    if(!navState()) navWrite({i:0});
    navReady=true;
    render(false);
  }catch(error){
    root.replaceChildren(h('main',{class:'main'},header('无法打开本机档案'),p('请允许浏览器保存网站数据后重新打开。'),p(error.message,'error'),button('重试',()=>location.reload())));
  }
}
start();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(error=>console.warn('离线缓存暂未建立',error));
}

/* v24: press / drag response for the 记忆碟片 and 设备录音 glass panels.
 * While a finger is down inside the panel, the sheet lifts slightly and the glass turns clearer,
 * like the brightness column while dragging. Dragging down from the top area of the panel pulls the
 * sheet with the finger; releasing past a short distance closes it, otherwise it settles back.
 * Touch is tracked with touch events, because the browser cancels pointer events once a touch turns into a scroll. */
(()=>{
  let active=false, startY=0, startX=0, pull=false, dy=0, pulling=false;
  const isPanel=()=>modal.open&&modal.classList.contains('panel-dialog');
  const begin=(x,y,target)=>{
    active=true; startY=y; startX=x; dy=0; pulling=false;
    const r=modal.getBoundingClientRect();
    pull=modal.scrollTop<=0 && (y-r.top)<Math.max(72,r.height*0.22) && !(target instanceof Element && target.closest('button,a,input'));
    modal.classList.add('is-pressed');
  };
  const move=(x,y,e)=>{
    if(!active||!isPanel()||!pull) return;
    dy=y-startY;
    if(dy>6&&Math.abs(x-startX)<Math.abs(dy)){
      pulling=true;
      if(e&&e.cancelable) e.preventDefault();
      modal.classList.add('is-pulled');
      modal.style.transform='translateY('+Math.min(dy,220)*0.85+'px)';
    }
  };
  const release=()=>{
    if(!active) return;
    active=false;
    modal.classList.remove('is-pressed');
    if(pulling){
      pulling=false;
      modal.classList.remove('is-pulled');
      const close=dy>90;
      modal.style.transition='transform .32s cubic-bezier(.22,1,.36,1),opacity .3s ease';
      if(close){
        modal.style.transform='translateY(60px)'; modal.style.opacity='0';
        setTimeout(()=>{ modal.close(); modal.style.transition=''; modal.style.transform=''; modal.style.opacity='' },180);
      }else{
        modal.style.transform='';
        setTimeout(()=>{ modal.style.transition='' },340);
      }
    }
  };
  modal.addEventListener('touchstart',e=>{ if(isPanel()&&e.touches.length===1) begin(e.touches[0].clientX,e.touches[0].clientY,e.target) },{passive:true});
  modal.addEventListener('touchmove',e=>{ if(e.touches.length===1) move(e.touches[0].clientX,e.touches[0].clientY,e) },{passive:false});
  modal.addEventListener('touchend',release);
  modal.addEventListener('touchcancel',release);
  modal.addEventListener('pointerdown',e=>{ if(e.pointerType!=='touch'&&isPanel()&&e.target!==modal) begin(e.clientX,e.clientY,e.target) });
  modal.addEventListener('pointermove',e=>{ if(e.pointerType!=='touch') move(e.clientX,e.clientY,null) });
  modal.addEventListener('pointerup',e=>{ if(e.pointerType!=='touch') release() });
  modal.addEventListener('close',()=>{ active=false; pulling=false; modal.classList.remove('panel-dialog','is-pressed','is-pulled'); modal.style.transform=''; modal.style.opacity=''; modal.style.transition='' });
})();
