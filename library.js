const LIMIT = 20 * 1024 * 1024;
const TOTAL = 150 * 1024 * 1024;
const DB_NAME = 'after-trace-library';
const mimeTypes = {
  jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',gif:'image/gif',webp:'image/webp',
  mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',ogg:'audio/ogg',oga:'audio/ogg',wav:'audio/wav',
  flac:'audio/flac',weba:'audio/webm',opus:'audio/ogg',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime'
};
const mediaMime = name => mimeTypes[name?.split('.').pop().toLowerCase()];
const urlPool = new Map();
function mediaUrl(media) {
  if (!media) return '';
  if (media.key) return globalThis.inlineAssets?.[media.key] || 'assets/'+media.key;
  if (!urlPool.has(media.blob)) urlPool.set(media.blob, URL.createObjectURL(media.blob));
  return urlPool.get(media.blob);
}
function releaseMediaUrls() {
  for (const url of urlPool.values()) URL.revokeObjectURL(url);
  urlPool.clear();
}
function identifyMedia(media) {
  return media?.type || mediaMime(media?.name || media?.key) || '';
}
function fromFile(file, accepted='') {
  const detected=file.type?.split(';')[0];
  const type=Object.values(mimeTypes).includes(detected)?detected:mediaMime(file.name);
  if (!type || !Object.values(mimeTypes).includes(type) || (accepted && !type.startsWith(accepted+'/'))) {
    throw new Error('请选择支持的图片、音频或视频文件。推荐 JPG、PNG、MP3、WAV、MP4。');
  }
  if (!file.size || file.size>LIMIT) throw new Error('单个文件应大于 0 字节且小于 20 MB。');
  return { name:file.name.slice(0,140), type, blob:file };
}
const uuid = () => crypto.randomUUID();
const emptyDevice = () => ({bindings:{}, queue:[], volume:65});
const newLibrary = () => ({version:2, archives:structuredClone(demos), simulated:emptyDevice()});
const keyOf = (archiveId,recordId,index) => [archiveId,recordId,index].join('/');
function audioRows(archive) {
  if (!archive) return [];
  return archive.moments.flatMap(moment=>moment.media
    .map((media,index)=>({id:keyOf(archive.id,moment.id,index),archiveId:archive.id,recordId:moment.id,title:moment.title,source:media.source,media}))
    .filter(row=>identifyMedia(row.media).startsWith('audio/')));
}
function dropRecordCopies(data, archiveId, recordId) {
  data.simulated.queue = data.simulated.queue.filter(item => item.archiveId !== archiveId || (recordId && item.recordId !== recordId));
}
function extractArchive(data,id){
  return {...data,archives:data.archives.filter(a=>a.id===id),simulated:emptyDevice()};
}
function openLibrary() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>request.result.createObjectStore('library');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('档案正在被另一窗口升级，请关闭其他窗口。'));
  });
}
function libraryTransaction(db, modify) {
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('library',modify?'readwrite':'readonly');
    const store=tx.objectStore('library');
    const request=store.get('root');
    let value, fail;
    request.onsuccess=()=>{
      value=request.result;
      if (!modify) return;
      try {
        value=modify(value);
        store.put(value,'root');
      } catch (error) {
        fail=error;
        tx.abort();
      }
    };
    tx.oncomplete=()=>resolve(value);
    tx.onabort=()=>reject(fail || tx.error || new Error('未能保存档案。'));
    tx.onerror=()=>reject(fail || tx.error);
  });
}
async function migratePrevious(){
  const data=newLibrary();
  let previous;
  try { previous=JSON.parse(localStorage.getItem('at-demo-v1')||'null'); } catch (_) { return data; }
  if (!Array.isArray(previous?.archives)) return data;
  const oldExamples={"momo":{"name":"Momo","relation":"家里的狗","about":"金毛，2014 年 8 月从昌平一户人家抱回来，那年两个月大。不爱叫，爱趴在人脚背上睡，怕吸尘器，听见塑料袋响就跑来厨房。最后两年后腿不太行，下楼要抱。","period":"2014.08 - 2026.08","tagline":"下雨天会把鼻子伸进每个水坑","moments":{"m1":{"title":"沙发那只绿靠枕","story":"下午三点多太阳照到沙发，它就把下巴搁在那只绿靠枕上。靠枕边上被它咬过一个洞，一直没补。","place":"家里","date":"2026-04-17","audioTitle":"喘气声，录得有点糊"},"m2":{"title":"到家第一天","story":"在玄关转了两圈，尿在了鞋垫上。","place":"玄关","date":"2014-08-12","audioTitle":""},"m3":{"title":"6 月 3 号，下雨","story":"绕小区东门走了一圈，每个水坑都要闻。回来没擦脚就上了沙发，被我妈骂。","place":"小区步道","date":"2021-06-03","audioTitle":"门口叫了一声"},"m4":{"title":"客厅，抢袜子","story":"手机竖着拍的，十几秒。","place":"客厅","date":"2025-12-01","audioTitle":""}}},"grandma":{"name":"外婆","relation":"外婆","about":"1952 年生在杭州拱宸桥边，纺织厂干到退休。来人先往厨房领，说话慢，打牌快。2024 年冬天走的。","period":"1952 - 2024","tagline":"桂花糖要放一夜才好吃","moments":{"g1":{"title":"桂花糖","story":"每年九月院里桂花开了她就摘一搪瓷盆，拌糖装进辣酱瓶。说要少放糖，每次都放多。","place":"厨房","date":"2019-09-12","audioTitle":"边做饭边哼越剧"},"g2":{"title":"压在相册里的信","story":"信纸是厂里的稿纸，有两个错别字。最后一句：天冷多穿件。","place":"书桌","date":"2016-02-08","audioTitle":""},"g3":{"title":"针线盒","story":"铁皮饼干盒改的，里面有扣子、线、一截红绳和一张 1998 年的粮票。","place":"卧室","date":"2011-05-20","audioTitle":""}}},"aster":{"name":"Aster","relation":"游戏里的固定队友","about":"Aster 是我在游戏里玩了五年的角色，奶妈。停服前把截图和聊天记录导了出来，放在这里。","period":"2020.03 - 2025.11","tagline":"每晚十二点上线","moments":{"a1":{"title":"最后一次组队","story":"停服前一晚，队长在频道里打了句「明天见」。后来没有明天了。","place":"公会大厅","date":"2025-11-02","audioTitle":"大厅提示音"},"a2":{"title":"角色立绘","story":"染了三次才定下这身灰绿，花了 400 金。","place":"角色面板","date":"2022-07-18","audioTitle":""},"a3":{"title":"通宵副本","story":"打到早上六点没过，最后一个人掉线了。","place":"世界 Boss","date":"2021-01-09","audioTitle":"结算铃声"}}}};
  const changed = (value, original, fields)=>!original || fields.some(key=>(value[key]??'')!==original[key]);
  const privateRecords=previous.archives.map(a=>({
    ...a,moments:(Array.isArray(a.moments)?a.moments:[]).filter(m=>!a.seeded || changed(m,oldExamples[a.id]?.moments?.[m.id],['title','story','date','place','audioTitle']) || [m.photo,m.audio,m.video].some(v=>typeof v==='string'&&v.startsWith('idb:')))
  })).filter(a=>!a.seeded || a.moments.length || a.cover?.startsWith('idb:') || changed(a,oldExamples[a.id],['name','relation','about','period','tagline']));
  if (!privateRecords.length) return data;
  const available=await indexedDB.databases?.();
  let oldDB;
  if (available?.some(x=>x.name==='after-trace-demo') || !available) {
    oldDB=await new Promise(resolve=>{
      const request=indexedDB.open('after-trace-demo');
      request.onupgradeneeded=()=>request.transaction.abort();
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>resolve(null);
    });
  }
  async function oldMedia(ref){
    if (!oldDB?.objectStoreNames.contains('media') || typeof ref!=='string' || !ref.startsWith('idb:')) return null;
    const blob=await new Promise(resolve=>{
      const r=oldDB.transaction('media').objectStore('media').get(ref.slice(4));
      r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);
    });
    const type=blob instanceof Blob ? blob.type.split(';')[0] : '';
    if (!type || !blob.size || !Object.values(mimeTypes).includes(type)) return null;
    const suffix=Object.keys(mimeTypes).find(ext=>mimeTypes[ext]===type);
    return {name:'迁移媒体.'+suffix,type,blob};
  }
  try {
    for (const a of privateRecords){
      const moments=[];
      for (const m of a.moments){
        const media=(await Promise.all([m.photo,m.audio,m.video].map(oldMedia))).filter(Boolean);
        moments.push({id:uuid(),title:String(m.title||'已有片段'),date:String(m.date||''),story:[m.story,m.place].filter(Boolean).join('\n'),media,sources:[]});
      }
      data.archives.push({id:uuid(),type:typeNames[a.type]?a.type:'human',name:String(a.name||'已有档案'),context:String(a.relation||''),period:String(a.period||''),about:String(a.about||''),cover:await oldMedia(a.cover),moments,sample:false});
    }
  } finally { oldDB?.close(); }
  return data;
}

const savedLabel = DateTime => new Intl.DateTimeFormat('zh-CN',{dateStyle:'medium',timeStyle:'short'}).format(new Date(DateTime));
const backupName = name => (name || '完整档案').replace(/[\\/:*?"<>|]/g,'-').slice(0,50);
function startDownload(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function packageArchive(data) {
  const zip=new JSZip();
  const exported={version:2, archives:[], simulated:data.simulated};
  let index=0, size=0;
  async function file(media) {
    if (!media) return null;
    let blob=media.blob;
    if (!blob){
      const response=await fetch(mediaUrl(media));
      if (!response.ok) throw new Error('无法将 '+media.name+' 读入备份。');
      blob=await response.blob();
    }
    size+=blob.size;
    if (size>TOTAL) throw new Error('完整资料超过 150 MB。可分开导出单个档案。');
    const path='media/'+(++index);
    zip.file(path,blob);
    return {path,name:media.name,type:identifyMedia(media),source:media.source};
  }
  for (const a of data.archives) {
    const moments=[];
    for (const m of a.moments) moments.push({...m,media:await Promise.all(m.media.map(file))});
    exported.archives.push({...a,cover:await file(a.cover),moments});
  }
  zip.file('after-trace.json',JSON.stringify({format:'after-trace-portable',exportedAt:new Date().toISOString(),...exported},null,2));
  const sourceText=Object.values(mediaSources).map(s=>[s.title,s.author,s.license,s.url,s.licenseUrl,s.note].filter(Boolean).join(' | ')).join('\n');
  zip.file('素材来源.txt',sourceText);
  const gplResponse=await fetch(globalThis.inlineAssets?.['Wesnoth-GPL-2.0.txt'] || 'lib/Wesnoth-GPL-2.0.txt');
  if (gplResponse.ok) zip.file('Wesnoth-GPL-2.0.txt',await gplResponse.text());
  return zip.generateAsync({type:'blob',compression:'STORE'});
}
function checkedText(value,length=6000){
  if (typeof value!=='string') return '';
  return value.slice(0,length);
}
const checkedURL = value => typeof value==='string' && /^https:\/\//.test(value) ? value : '';
function checkedCredit(value){
  if (!value || typeof value!=='object') return null;
  return {title:checkedText(value.title,280),author:checkedText(value.author,280),license:checkedText(value.license,120),url:checkedURL(value.url),licenseUrl:checkedURL(value.licenseUrl),note:checkedText(value.note,500)};
}
async function restorePackage(inputFile) {
  if (inputFile.size>TOTAL+3*1024*1024) throw new Error('备份包超过 153 MB。');
  const zip=await JSZip.loadAsync(inputFile);
  const entries=Object.values(zip.files).filter(entry=>!entry.dir);
  if (entries.length>1500 || entries.some(e=>!Number.isFinite(e._data.uncompressedSize)) || entries.reduce((sum,e)=>sum+e._data.uncompressedSize,0)>TOTAL+3*1024*1024) throw new Error('备份包或媒体超过可恢复大小。');
  const manifestFile=zip.file('after-trace.json');
  if (!manifestFile || manifestFile._data.uncompressedSize>3*1024*1024) throw new Error('未找到余迹备份清单。');
  const manifest=JSON.parse(await manifestFile.async('string'));
  if (manifest.format!=='after-trace-portable' || manifest.version!==2 || !Array.isArray(manifest.archives) || manifest.archives.length>500) throw new Error('备份格式不受支持。');
  const archiveIds=new Set();
  const ids=new Set();
  async function media(item){
    if (item===null) return null;
    if (!item || !/^media\/[1-9]\d*$/.test(item.path) || !Object.values(mimeTypes).includes(item.type)) throw new Error('备份内有无法识别的媒体。');
    const entry=zip.file(item.path);
    if (!entry || !entry._data.uncompressedSize || entry._data.uncompressedSize>TOTAL) throw new Error('备份中的媒体文件不完整。');
    return {name:checkedText(item.name,140),type:item.type,source:checkedCredit(item.source),blob:new Blob([await entry.async('uint8array')],{type:item.type})};
  }
  const data={version:2,archives:[],simulated:emptyDevice()};
  for (const a of manifest.archives) {
    const id=checkedText(a.id,80);
    if (!id || archiveIds.has(id) || !/^[\w-]+$/.test(id) || !typeNames[a.type] || !Array.isArray(a.moments) || a.moments.length>500) throw new Error('档案资料有误。');
    archiveIds.add(id);
    const moments=[];
    for(const m of a.moments){
      const momentId=checkedText(m.id,80), scoped=id+'/'+momentId;
      if (!momentId || ids.has(scoped) || !/^[\w-]+$/.test(momentId) || !Array.isArray(m.media) || m.media.length>10) throw new Error('档案片段资料有误。');
      ids.add(scoped);
      moments.push({id:momentId,title:checkedText(m.title,100),date:checkedText(m.date,45),story:checkedText(m.story),media:(await Promise.all(m.media.map(media))).filter(Boolean),sources:Array.isArray(m.sources)?m.sources.map(checkedCredit).filter(Boolean).slice(0,10):[]});
    }
    data.archives.push({id,type:a.type,name:checkedText(a.name,60),context:checkedText(a.context,90),period:checkedText(a.period,60),about:checkedText(a.about),sample:a.sample===true,cover:await media(a.cover??null),moments});
  }
  const device=manifest.simulated;
  if (device){
    const validPlate=/^T-0[1-4]$/;
    for (const [plate,id] of Object.entries(device.bindings||{})) if(validPlate.test(plate)&&archiveIds.has(id)) data.simulated.bindings[plate]=id;
    const rows=data.archives.flatMap(audioRows);
    for (const item of Array.isArray(device.queue)?device.queue:[]){
      const row=rows.find(r=>r.id===item.id);
      if (row && !data.simulated.queue.some(i=>i.id===row.id)) data.simulated.queue.push({...row,media:undefined});
    }
    if(Number.isFinite(device.volume)) data.simulated.volume=Math.min(100,Math.max(0,device.volume));
  }
  return data;
}
