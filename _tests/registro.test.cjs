// node --test _tests/registro.test.cjs
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const {webcrypto} = require('node:crypto');
const script = readFileSync(join(__dirname,'..','registro.js'),'utf8');
const endpoint = 'https://dattaquest-consultacuit.sizedhatch64.chatgpt.site/api/4010';
const tick = () => new Promise(resolve => setImmediate(resolve));
function storage() {
  const values = new Map();
  return {getItem:k=>values.get(k) ?? null, setItem:(k,v)=>values.set(k,v), removeItem:k=>values.delete(k)};
}
function page({name='index', privacy=true, dnt='0', brave=async()=>true, tab=storage(),
               screen={width:1920,height:1080}, local=storage(), status=204, prerendering=false, brands=[], send}={}) {
  const html=readFileSync(join(__dirname,'..',name+'.html'),'utf8');
  assert.match(html,/registro\.js\?v=4/);
  const elements={}, listeners={}, calls=[], timers=[], queries=[];
  const getElementById=id=>html.includes('id="'+id+'"') ? (elements[id]??={}) : null;
  const addEventListener=(name,callback)=>(listeners[name]??=[]).push(callback);
  const document={body:{dataset:{page:name}}, prerendering, readyState:'interactive', getElementById,addEventListener};
  const navigator={
    globalPrivacyControl:privacy,doNotTrack:dnt,brave:{isBrave:brave},
    userAgentData:{brands,getHighEntropyValues:async keys=>{
      queries.push(keys);
      return {model:'Example',fullVersionList:[{brand:'Google Chrome',version:'159.0.0.0'}]};
    }}
  };
  const context={document,navigator,crypto:webcrypto,screen,AbortSignal,
    setTimeout:fn=>timers.push(fn),addEventListener,localStorage:local, sessionStorage:tab,
    fetch:async(url,opts)=>{
      const record={url,body:opts.body && JSON.parse(opts.body),opts};
      calls.push(record);
      if(send) return send(record);
      return {ok:status>=200 && status<300, status, json:async()=>({})};
    }};
  context.window=context;
  const fire=(type,event={})=>(listeners[type]||[]).forEach(fn=>fn({type,...event}));
  const click=(source='file',type='click',button=0,defaultPrevented=false)=>fire(type,{button,defaultPrevented,
    target:{closest:()=>({href:'https://github.com/dattaquest/4010.github.io/releases/download/v4/La4010.apk',
      dataset:{source,tag:'v4',filename:'La4010.apk',assetId:'123'}})}});
  const drain=async()=>{await tick(); while(timers.length) timers.shift()(); await tick()};
  runInNewContext(script,context);
  fire('load');
  return {calls,click,fire,drain,elements,document,queries,tab,local};
}

test('GPC en Brave registra las dos páginas, botón, archivo, botón central y notas sin servicios externos',async()=>{
  const local=storage();
  const old={id:webcrypto.randomUUID(),expires:Date.now()+86400000};
  local.setItem('la4010:visitor',JSON.stringify(old));
  const a=page({local,status:201});
  await a.drain();
  a.click('primary'); a.fire('pagehide');
  const b=page({name:'releases',local,tab:a.tab,status:201});
  await b.drain();
  b.click(); b.click('file','auxclick',1); b.click('notes'); b.click('file','auxclick',2); b.click('file','click',0,true);
  await b.drain();
  const calls=a.calls.concat(b.calls);
  assert.deepEqual(calls.map(c=>[c.body.page,c.body.action,c.body.source]),[
    ['index','visit','page'],['index','download','primary'],['releases','visit','page'],
    ['releases','download','file'],['releases','download','file'],['releases','github','notes']]);
  assert.ok(calls.every(c=>c.url===endpoint && c.opts.keepalive && c.opts.credentials==='omit' &&
    c.body.version===3 && c.body.client.brand==='Brave' && Object.keys(c.body.client).length===3 &&
    c.body.client.width===1920 && c.body.client.height===1080));
  assert.equal(a.queries.length+b.queries.length,0);
  assert.equal(new Set(calls.map(c=>c.body.visitor)).size,1);
  assert.equal(new Set(calls.map(c=>c.body.id)).size,6);
  assert.equal(new Set(calls.map(c=>c.body.view)).size,2);
  assert.equal(calls[3].body.filename,'La4010.apk');
  assert.equal(calls[3].body.assetId,123);
  assert.notEqual(calls[0].body.visitor,old.id);
  assert.equal(JSON.parse(local.getItem('la4010:visitor')).id,old.id);
  const other=page({local});
  await other.drain();
  assert.notEqual(other.calls[0].body.visitor,calls[0].body.visitor);
  assert.equal(a.elements['privacy-normal'].hidden,true);
  assert.equal(a.elements['privacy-session'].hidden,false);
  assert.match(a.elements['privacy-info'].textContent,/recibió/);
});
test('GPC no basta para identificar Brave y una API ausente o rechazada no frena la visita',async()=>{
  for (const brave of [null,async()=>false,async()=>{throw Error('unavailable')}]){
    const p=page({brave});await p.drain();
    assert.deepEqual(p.calls[0].body.client,{width:1920,height:1080});
  }
  const branded=page({brave:null,brands:[{brand:'Brave'}]});await branded.drain();
  assert.equal(branded.calls[0].body.client.brand,'Brave');
});
test('DNT y desactivación voluntaria prevalecen, también al volver atrás',async()=>{
  for(const privacy of [true,false]){
    const local=storage();
    local.setItem('la4010:off','1');
    for(const p of [page({privacy,dnt:'1'}),page({privacy,local})]){
      await p.drain(); p.click();p.fire('pagehide');p.fire('pageshow',{persisted:true});
      assert.equal(p.calls.length+p.queries.length,0);
      assert.equal(p.elements['privacy-off'].checked,true);
    }
  }
  const p=page();await p.drain();
  const box=p.elements['privacy-off'];
  assert.equal(box.disabled,false);
  box.checked=true;box.onchange();p.click();assert.equal(p.calls.length,1);
  assert.equal(p.tab.getItem('la4010:tab'),null);
  box.checked=false;box.onchange();await p.drain();
  assert.equal(p.calls.length,2);
  assert.notEqual(p.calls[0].body.visitor,p.calls[1].body.visitor);
  p.local.setItem('la4010:off','1');p.fire('storage',{key:'la4010:off'});p.click();
  assert.equal(p.calls.length,2);
});
test('El flujo habitual conserva su identificador y la medición de pantalla',async()=>{
  const p=page({privacy:false,brave:null});await p.drain();
  assert.equal(p.calls[0].body.version,2);
  assert.equal(p.calls[0].body.client.width,1920);
  assert.equal(p.calls[0].body.client.brand,'Google Chrome');
  const q=page({privacy:false,local:p.local});await q.drain();
  assert.equal(q.calls[0].body.visitor,p.calls[0].body.visitor);
  assert.equal(q.calls[0].body.client.brand,'Brave');
  assert.equal(q.calls[0].body.client.browserVersion,undefined);
});
test('Pestaña precargada, clic rápido y vuelta desde caché no duplican la primera visita',async()=>{
  const p=page({prerendering:true});await p.drain(); assert.equal(p.calls.length,0);
  p.document.prerendering=false;p.fire('prerenderingchange');p.click();p.fire('pagehide');await p.drain();
  p.fire('pageshow',{persisted:true});await p.drain();
  assert.deepEqual(p.calls.map(c=>c.body.action),['visit','download','visit']);
  assert.notEqual(p.calls[2].body.view,p.calls[0].body.view);
});
test('Un bloqueo de red o de almacenamiento no impide usar los enlaces ni provoca reintentos externos',async()=>{
  const deny=()=>{throw Error('denied')};
  const storageDenied={getItem:deny,setItem:deny,removeItem:deny};
  for (const p of [page({status:503}),page({tab:storageDenied,local:storageDenied,send:deny})]) {
    await p.drain();p.click();await p.drain();
    assert.match(p.elements['privacy-info'].textContent,/No se pudo confirmar/);
    assert.equal(p.calls.length,2);
    assert.ok(p.calls.every(c=>c.url===endpoint && c.body.visitor===p.calls[0].body.visitor));
  }
});
module.exports=page;

const ipify = 'https://api.ipify.org?format=json';
function reply({url,body}) {
  if (url===endpoint) return {ok:true,status:body.action==='visit'?202:204};
  if (url===ipify) return {ok:true,status:200,json:async()=>({ip:'1.1.1.1'})};
  throw Error('unexpected service');
}

test('GPC e IPv6: consulta opcional en la pestaña, sin compartir identidad con ipify', async()=>{
  const p=page({send:reply,screen:{width:393,height:852}});
  await p.drain();
  assert.equal(p.calls.length,1);
  assert.equal(p.calls[0].body.ipv4Mode,'ipify-opt-in');
  assert.equal(p.calls[0].body.client.width,393);
  assert.equal(p.elements['privacy-ipv4'].hidden,false);
  const opt=p.elements['ipv4-opt-in'];
  assert.equal(opt.checked,false);
  opt.checked=true;opt.onchange();await p.drain();
  assert.deepEqual(p.calls.map(c=>c.url),[endpoint,ipify,endpoint]);
  const {opts}=p.calls[1];
  assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer');
  assert.equal(opts.body,undefined);assert.equal(opts.redirect,'error');
  assert.deepEqual(p.calls[2].body,{action:'ipv4',ipv4:'1.1.1.1',ipv4Mode:'ipify-opt-in',
    version:3,view:p.calls[0].body.view,visitor:p.calls[0].body.visitor});
  const q=page({send:reply,name:'releases',tab:p.tab});
  await q.drain();
  assert.deepEqual(q.calls.map(c=>c.url),[endpoint,ipify,endpoint]);
  assert.notEqual(p.calls[2].body.view,q.calls[2].body.view);
  const box=q.elements['privacy-off'];
  box.checked=true;box.onchange();
  assert.equal(p.tab.getItem('la4010:tab-ipv4'),null);
  const other=page({send:reply});
  await other.drain();assert.equal(other.calls.length,1);
});

test('Cancelar el permiso antes de recibir la IPv4 impide que se envíe al panel',async()=>{
  let resolve;
  const p=page({send:c=>c.url===ipify?new Promise(done=>{resolve=done}):reply(c)});
  await p.drain();
  const opt=p.elements['ipv4-opt-in'];
  opt.checked=true;opt.onchange();await p.drain();
  opt.checked=false;opt.onchange();resolve(reply({url:ipify}));await p.drain();
  assert.equal(p.calls.length,2);
  assert.equal(p.tab.getItem('la4010:tab-ipv4'),null);
});

test('Sin pantalla accesible o sin IPv4 siguen funcionando los eventos y los enlaces',async()=>{
  for (const screen of [null, {get width(){throw Error('denied')}}, {width:1,height:0}]) {
    const p=page({screen,send:c=>c.url===ipify?Promise.reject(Error('blocked')):reply(c)});
    await p.drain();
    const opt=p.elements['ipv4-opt-in'];
    opt.checked=true;opt.onchange();await p.drain();
    p.click();await p.drain();
    assert.deepEqual(p.calls.filter(c=>c.url===endpoint).map(c=>c.body.action),['visit','download']);
    assert.deepEqual(p.calls[0].body.client,{brand:'Brave'});
    assert.match(p.elements['ipv4-info'].textContent,/IPv6/);
  }
});

test('Con IPv4 recibida y GPC no se solicita una segunda dirección. El flujo v2 mantiene ipify en IPv6',async()=>{
  const p=page({status:204});
  await p.drain();assert.equal(p.calls.length,1);
  const q=page({privacy:false,send:reply});await q.drain();
  assert.deepEqual(q.calls.map(c=>c.url),[endpoint,ipify,endpoint]);
  assert.equal(q.calls[2].body.version,2);
  assert.equal(q.calls[2].body.ipv4,'1.1.1.1');
});
