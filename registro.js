(() => {
  'use strict';
  const endpoint = 'https://dattaquest-consultacuit.sizedhatch64.chatgpt.site/api/4010';
  const page = document.body.dataset.page;
  const key = 'la4010:visitor';
  const optKey = 'la4010:off';
  const privacy = document.getElementById('privacy');
  const checkbox = document.getElementById('privacy-off');
  const info = document.getElementById('privacy-info');
  const privateMode = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
  let off = false;
  let visitor, view, hints = {};
  const uuid = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g,
    n => (n ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> n / 4).toString(16));
  const enabled = () => !off && !privateMode && !document.prerendering;

  function preference() {
    try { off = localStorage.getItem(optKey) === '1'; } catch {}
    checkbox.checked = privateMode || off;
    checkbox.disabled = privateMode;
    if (privateMode) info.textContent = 'Tu navegador pidió que no se registren estadísticas.';
  }
  preference();
  document.getElementById('privacy-open').onclick = () => privacy.showModal();
  checkbox.onchange = () => {
    off = checkbox.checked;
    visitor = view = null;
    try {
      localStorage.setItem(optKey, off ? '1' : '0');
      if (off) localStorage.removeItem(key);
      info.textContent = 'Preferencia guardada.';
    } catch {
      info.textContent = 'El navegador solo permite aplicar esta opción en esta página.';
    }
    if (!off) visit();
  };
  window.addEventListener('storage', event => {
    if (event.key === optKey || event.key === null) {
      visitor = view = null;
      preference();
    }
  });

  function browserId() {
    if (visitor) return visitor;
    try {
      const record = JSON.parse(localStorage.getItem(key));
      if (record?.expires > Date.now() && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(record.id))
        return visitor = record.id;
    } catch {}
    visitor = uuid();
    try { localStorage.setItem(key, JSON.stringify({id: visitor, expires: Date.now() + 30 * 86400000})); } catch {}
    return visitor;
  }

  if (enabled() && navigator.userAgentData?.getHighEntropyValues) {
    navigator.userAgentData.getHighEntropyValues(['platformVersion','model','fullVersionList']).then(data => {
      const list = data.fullVersionList || [];
      const brand = list.find(b => ['Microsoft Edge','Opera','Brave','Samsung Internet','Google Chrome'].includes(b.brand))
        || list.find(b => b.brand === 'Chromium');
      hints = {brand: brand?.brand, browserVersion: brand?.version, platformVersion: data.platformVersion, model: data.model};
    }).catch(() => {});
  }
  const options = {mode:'cors', credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer'};
  function post(data) {
    return fetch(endpoint, {...options, method:'POST', keepalive:true,
      headers:{'Content-Type':'text/plain;charset=UTF-8'}, body:JSON.stringify(data)});
  }
  async function send(event) {
    try {
      if (!enabled()) return;
      const data = {version:2, visitor:browserId(), view, page, ...event,
        client:{...hints, width:window.screen?.width, height:window.screen?.height,
          tablet:navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1}};
      const response = await post(data);
      // Only a visit over IPv6 requests the optional secondary IPv4.
      if (response.status !== 202 || event.action !== 'visit' || !enabled() || !window.AbortSignal?.timeout) return;
      const ip = await fetch('https://api.ipify.org?format=json', {...options, signal:AbortSignal.timeout(3000)});
      if (!ip.ok) return;
      const ipv4 = (await ip.json()).ip;
      if (enabled() && view === data.view && /^\d{1,3}(?:\.\d{1,3}){3}$/.test(ipv4))
        await post({version:2, action:'ipv4', visitor:data.visitor, view, ipv4});
    } catch { /* Las descargas siguen funcionando aunque falle la medición. */ }
  }

  function visit(restored = false) {
    if (view || !enabled()) return;
    view = uuid();
    const timing = !restored && window.performance?.getEntriesByType?.('navigation')?.[0];
    send({id:view, action:'visit', source:'page', http:timing?.responseStatus || null,
      elapsed:timing?.loadEventEnd > 0 ? Math.round(timing.loadEventEnd) : null});
  }
  function loaded() {
    if (navigator.locks?.request && enabled()) {
      navigator.locks.request(key, () => visit()).catch(() => visit());
    } else visit();
  }
  if (document.readyState === 'complete') loaded();
  else window.addEventListener('load', () => setTimeout(loaded,0), {once:true});
  document.addEventListener('prerenderingchange',loaded,{once:true});
  window.addEventListener('pagehide', () => visit());
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    visitor = view = null;
    preference();
    visit(true);
  });

  function clicked(event) {
    if (!enabled() || event.defaultPrevented || event.button !== (event.type === 'auxclick' ? 1 : 0)) return;
    const link = event.target.closest?.('a[data-source]');
    if (!link || !link.href.startsWith('https://github.com/dattaquest/4010.github.io')) return;
    const {source, tag, filename, assetId} = link.dataset;
    visit();
    if (source === 'file' || source === 'primary') {
      send({id:uuid(), action:'download', source, tag, filename, assetId:Number(assetId)});
    } else if (['notes','repo','releases'].includes(source)) {
      send({id:uuid(), action:'github', source, tag});
    }
  }
  document.addEventListener('click',clicked);
  document.addEventListener('auxclick',clicked);
})();
