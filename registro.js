(() => {
  'use strict';
  const endpoint = 'https://dattaquest-consultacuit.sizedhatch64.chatgpt.site/api/4010';
  const page = document.body.dataset.page;
  const key = 'la4010:visitor';
  const tabKey = 'la4010:tab';
  const optKey = 'la4010:off';
  const privacy = document.getElementById('privacy');
  const checkbox = document.getElementById('privacy-off');
  const info = document.getElementById('privacy-info');
  // By default GPC limits measurement to this tab and our own service.
  // An explicit opt-out or Do Not Track stops all events.
  const internal = navigator.globalPrivacyControl === true;
  const dnt = navigator.doNotTrack === '1' || window.doNotTrack === '1';
  let off = false;
  let visitor, view, brave = false, hints = {};
  const uuid = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g,
    n => (n ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> n / 4).toString(16));
  const sessionOnly = document.getElementById('privacy-session');
  const normal = document.getElementById('privacy-normal');
  const extra = document.getElementById('privacy-ipv4');
  const consent = document.getElementById('ipv4-opt-in');
  const ipv4Info = document.getElementById('ipv4-info');
  const consentKey = 'la4010:tab-ipv4';
  const ipv4Url = 'https://api.ipify.org?format=json';
  let pending, checkId = 0;
  // A cached copy of the old HTML may lack the new privacy notice.
  const enabled = () => !off && !dnt && !document.prerendering && (!internal || !!(sessionOnly && extra && consent && ipv4Info));
  if (sessionOnly) sessionOnly.hidden = !internal;
  if (normal) normal.hidden = internal;

  function forgetVisitor() {
    visitor = view = null;
    resetCheck();
    try { sessionStorage.removeItem(consentKey); } catch {}
    try { sessionStorage.removeItem(tabKey); } catch {}
    try { localStorage.removeItem(key); } catch {}
  }

  function resetCheck() {
    pending = null;
    checkId++;
    if (extra) extra.hidden = true;
    if (consent) consent.checked = false;
  }

  // GPC visitors can opt into the extra IPv4 request from the privacy dialog.
  // It is never a prerequisite for measuring an event or following a link.
  if (internal && consent) consent.onchange = () => {
    if (!enabled() || !pending || pending.view !== view) return;
    try {
      if (consent.checked) sessionStorage.setItem(consentKey,'1');
      else sessionStorage.removeItem(consentKey);
    } catch {}
    requestExtra();
  };
  async function requestExtra() {
    const id = ++checkId, current = pending;
    const allowed = () => id === checkId && enabled() && consent.checked && current?.view === view;
    if (!allowed()) {
      ipv4Info.textContent = 'La conexión usa IPv6. Consultar también la IPv4 es opcional.';
      return;
    }
    if (Date.now() - current.started > 570000) {
      ipv4Info.textContent = 'Recargá la página para consultar la IPv4 en una visita nueva.';
      return;
    }
    ipv4Info.textContent = 'Consultando la IPv4 pública…';
    try {
      const response = await fetch(ipv4Url, {...options, signal:AbortSignal.timeout(4000)});
      const ipv4 = response.ok && (await response.json()).ip;
      if (!allowed()) return;
      if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(ipv4)) throw Error('IPv4');
      const ack = await post({version:3, action:'ipv4', ipv4Mode:'ipify-opt-in',
        visitor:current.visitor, view:current.view, ipv4});
      if (!ack.ok) throw Error('IPv4');
      if (allowed()) ipv4Info.textContent = 'Se envió la IPv4 pública de esta conexión a La 4010.';
    } catch {
      if (allowed()) ipv4Info.textContent = 'No se pudo confirmar la IPv4. La visita mantiene su IPv6.';
    }
  }

  function preference() {
    try { off = localStorage.getItem(optKey) === '1'; } catch {}
    checkbox.checked = dnt || off;
    checkbox.disabled = dnt;
    if (off || dnt) forgetVisitor();
    info.textContent = dnt ? 'Tu navegador indicó «No rastrear». Las estadísticas están desactivadas.'
      : off ? 'Estadísticas desactivadas.' : '';
  }
  preference();
  document.getElementById('privacy-open').onclick = () => privacy.showModal();
  checkbox.onchange = () => {
    off = checkbox.checked;
    forgetVisitor();
    try {
      localStorage.setItem(optKey, off ? '1' : '0');
      info.textContent = off ? 'Estadísticas desactivadas.' : 'Estadísticas activadas.';
    } catch {
      info.textContent = 'El navegador solo permite aplicar esta opción en esta página.';
    }
    if (enabled()) { detectBrowser(); setTimeout(visit,0); }
  };
  window.addEventListener('storage', event => {
    if (event.key === optKey || event.key === null) {
      visitor = view = null;
      resetCheck();
      preference();
    }
  });

  function browserId() {
    if (visitor) return visitor;
    if (internal) {
      // Don't read or reuse the normal 30-day browser identifier in this mode.
      try {
        const id = sessionStorage.getItem(tabKey);
        if (validId(id)) return visitor = id;
      } catch {}
      visitor = uuid();
      try { sessionStorage.setItem(tabKey,visitor); } catch {}
      return visitor;
    }
    try {
      const record = JSON.parse(localStorage.getItem(key));
      if (record?.expires > Date.now() && validId(record.id))
        return visitor = record.id;
    } catch {}
    visitor = uuid();
    try { localStorage.setItem(key, JSON.stringify({id: visitor, expires: Date.now() + 30 * 86400000})); } catch {}
    return visitor;
  }

  function validId(value) {
    return typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
  }

  async function detectBrowser() {
    if (!enabled()) return;
    // Only use browser-provided names. A GPC signal alone doesn't mean Brave.
    try {
      brave = navigator.userAgentData?.brands?.some(b => b.brand === 'Brave') ||
        await navigator.brave?.isBrave?.() === true;
    } catch {}
    if (internal || !enabled() || !navigator.userAgentData?.getHighEntropyValues) return;
    try {
      const data = await navigator.userAgentData.getHighEntropyValues(['platformVersion','model','fullVersionList']);
      const list = data.fullVersionList || [];
      const brand = list.find(b => ['Microsoft Edge','Opera','Brave','Samsung Internet','Google Chrome'].includes(b.brand))
        || list.find(b => b.brand === 'Chromium');
      hints = {brand: brand?.brand, browserVersion: brand?.version, platformVersion: data.platformVersion, model: data.model};
    } catch {}
  }
  detectBrowser();
  const options = {mode:'cors', credentials:'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer'};
  function post(data) {
    return fetch(endpoint, {...options, method:'POST', keepalive:true,
      headers:{'Content-Type':'text/plain;charset=UTF-8'}, body:JSON.stringify(data)});
  }
  async function send(event) {
    const current = view;
    try {
      if (!enabled()) return;
      // v3 requires a receiver that supports internal statistics. Old receivers
      // reject it instead of looking up the visitor's IP with an external service.
      const client = internal ? {} : {...hints,
        tablet:navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1};
      // Use only the CSS dimensions exposed by the browser. Do not infer panel resolution.
      try {
        const {width,height} = window.screen;
        if ([width,height].every(n=>Number.isInteger(n) && n > 0 && n <= 32768)) {
          Object.assign(client,{width,height});
        }
      } catch {}
      if (brave && client.brand !== 'Brave') {
        client.brand = 'Brave';
        delete client.browserVersion;
      }
      const data = {version:internal ? 3 : 2, visitor:browserId(), view, page, ...event, client};
      if (internal && event.action === 'visit') data.ipv4Mode = 'ipify-opt-in';
      const response = await post(data);
      if (!enabled() || view !== current) return;
      if (!response.ok) throw new Error('HTTP ' + response.status);
      if (event.action !== 'visit') return;
      info.textContent = 'El servidor recibió la visita a esta página.';
      if (!window.AbortSignal?.timeout) return;
      if (internal) {
        if (response.status === 202) {
          pending = {visitor:data.visitor,view:data.view,started:Date.now()};
          extra.hidden = false;
          try { consent.checked = sessionStorage.getItem(consentKey) === '1'; } catch {}
          requestExtra();
        }
        return;
      }
      // 202 asks for IPv4, 200 for missing network details, 201 for both.
      let ipv4;
      if (response.status === 202 || response.status === 201) {
        try {
          const ip = await fetch(ipv4Url, {...options, signal:AbortSignal.timeout(3000)});
          if (ip.ok) ipv4 = (await ip.json()).ip;
          if (enabled() && view === data.view && /^\d{1,3}(?:\.\d{1,3}){3}$/.test(ipv4)) {
            await post({version:2, action:'ipv4', visitor:data.visitor, view, ipv4});
          } else ipv4 = undefined;
        } catch { ipv4 = undefined; }
      }
      if (response.status === 200 || response.status === 201) await networkHint(data,ipv4).catch(() => {});
    } catch {
      if (enabled() && view === current) {
        info.textContent = 'No se pudo confirmar el registro. Podés seguir usando las descargas.';
      }
    }
  }

  // Only keep the next lookup time locally, never an IP or a provider profile.
  async function networkHint(data,ipv4) {
    if (!enabled() || view !== data.view) return;
    const retryKey = 'la4010:networkRetry';
    const now = Date.now();
    try {
      if (Number(localStorage.getItem(retryKey)) > now) return;
      localStorage.setItem(retryKey,String(now + 1800000));
    } catch {}
    const response = await fetch('https://api.ipapi.is/' + (ipv4 ? '?q='+encodeURIComponent(ipv4) : ''),
      {...options, signal:AbortSignal.timeout(4000)});
    if (response.status === 429) {
      const retry = Number(response.headers.get('retry-after'));
      const delay = Math.max(86400, Number.isFinite(retry) ? retry : 0);
      try { localStorage.setItem(retryKey,String(now + delay * 1000)); } catch {}
    }
    if (!response.ok || !enabled() || view !== data.view) return;
    const net = await response.json();
    const company = typeof net.company === 'string' ? net.company : net.company?.name;
    const provider = (typeof net.asn === 'string' ? net.asn.replace(/^AS[0-9]+\s+/,'') : net.asn?.org) || company;
    if (typeof provider !== 'string' || !provider.trim() || !enabled() || view !== data.view) return;
    await post({version:2, action:'network', visitor:data.visitor, view:data.view,
      ip:net.ip, provider:provider.trim().slice(0,160),
      country:net.location?.country_code || net.country, city:net.location?.city || net.city});
  }

  function visit(restored = false) {
    if (view || !enabled()) return;
    view = uuid();
    const timing = !restored && window.performance?.getEntriesByType?.('navigation')?.[0];
    send({id:view, action:'visit', source:'page', http:timing?.responseStatus || null,
      elapsed:timing?.loadEventEnd > 0 ? Math.round(timing.loadEventEnd) : null});
  }
  function loaded() {
    if (!internal && navigator.locks?.request && enabled()) {
      navigator.locks.request(key, () => visit()).catch(() => visit());
    } else visit();
  }
  if (document.readyState === 'complete') setTimeout(loaded,0);
  else window.addEventListener('load', () => setTimeout(loaded,0), {once:true});
  document.addEventListener('prerenderingchange',() => { detectBrowser(); setTimeout(loaded,0); },{once:true});
  window.addEventListener('pagehide', () => visit());
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    visitor = view = null;
    resetCheck();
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
