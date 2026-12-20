'use strict';

const repo = 'dattaquest/4010.github.io';
const releasesURL = 'https://github.com/' + repo + '/releases';
const api = 'https://api.github.com/repos/' + repo + '/releases';
const pageSize = 100;
const date = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
const decimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
const byId = id => document.getElementById(id);
const reload = byId('reload');
const more = byId('more');
const cta = byId('cta');
const list = byId('list');
let releases = [];
let nextPage = 1;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function icon(id, small = false) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  svg.setAttribute('aria-hidden', 'true');
  if (small) svg.setAttribute('class', 'small');
  use.setAttribute('href', '#' + id);
  svg.append(use);
  return svg;
}

function size(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 ** 2) return decimal.format(bytes / 1024) + ' KiB';
  return decimal.format(bytes / 1024 ** 2) + ' MiB';
}

function isAPK(asset) {
  return /\.apk$/i.test(asset.name);
}

// Only show published attachments from this repository, never GitHub's source archives.
function published(item) {
  if (item.draft || !item.published_at) return null;
  const files = item.assets.filter(asset =>
    asset.state === 'uploaded' && asset.browser_download_url.startsWith(releasesURL + '/download/')
  );
  if (!files.length) return null;
  return {
    id: item.id,
    tag: item.tag_name,
    title: item.name?.trim() || item.tag_name,
    published: Date.parse(item.published_at),
    preview: item.prerelease,
    files,
    apks: files.filter(isAPK)
  };
}

function labelAsset(link, file, tag, source) {
  link.dataset.source = source;
  link.dataset.tag = tag;
  link.dataset.filename = file.name;
  link.dataset.assetId = String(file.id);
}

function fileLink(file, tag) {
  const link = el('a', 'file');
  link.href = file.browser_download_url;
  labelAsset(link, file, tag, 'file');
  const name = el('span', 'filename');
  const count = file.download_count.toLocaleString('es-AR');
  const downloads = count + (file.download_count === 1 ? ' descarga' : ' descargas');
  name.append(el('strong', '', file.name), el('small', '', size(file.size) + ' · ' + downloads));
  link.append(name, icon('download'));
  return link;
}

function entry(release, featured, open) {
  const details = el('details');
  details.id = 'release-' + release.id;
  details.open = open;
  const summary = el('summary');
  const info = el('span', 'info');
  const title = el('strong', '', release.title);
  if (release.preview) title.append(el('span', 'badge beta', 'De prueba'));
  else if (release === featured) title.append(el('span', 'badge', 'Última estable'));
  const label = release.title.includes(release.tag) ? '' : release.tag + ' · ';
  info.append(title, el('small', '', label + date.format(release.published)));
  summary.append(info, icon('down', true));
  details.append(summary);
  for (const file of release.files) details.append(fileLink(file, release.tag));
  const notes = el('a', 'notes', 'Notas de la versión');
  notes.href = releasesURL + '/tag/' + encodeURIComponent(release.tag);
  notes.dataset.source = 'notes';
  notes.dataset.tag = release.tag;
  notes.append(icon('out', true));
  details.append(notes);
  return details;
}

function mainAction(featured) {
  if (!cta) return;
  for (const field of ['source','tag','assetId','filename']) delete cta.dataset[field];
  const version = byId('version');
  version.hidden = !featured;
  cta.onclick = null;
  if (!featured) {
    cta.href = '#instalacion';
    cta.replaceChildren(icon('book'), el('span', '', 'Cómo instalar'));
    return;
  }
  const multiple = featured.apks.length > 1;
  const first = featured.apks[0];
  const id = 'release-' + featured.id;
  if (multiple) {
    cta.href = '#' + id;
    cta.onclick = () => { byId(id).open = true; };
  } else {
    cta.href = first.browser_download_url;
    labelAsset(cta, first, featured.tag, 'primary');
  }
  const text = multiple ? 'Elegir APK' : featured.preview ? 'Descargar prueba' : 'Descargar APK';
  cta.replaceChildren(icon(multiple ? 'down' : 'download'), el('span', '', text));
  version.textContent = featured.tag + ' · ' + (multiple ? featured.apks.length + ' APK' : size(first.size))
    + (multiple && featured.preview ? ' · De prueba' : '');
}

function message(status, hint) {
  byId('status').textContent = status;
  byId('hint').textContent = hint;
  byId('message').hidden = false;
  if (cta && !releases.length) {
    const fallback = el('a', 'fallback', 'Abrir GitHub Releases');
    fallback.href = releasesURL;
    fallback.dataset.source = 'releases';
    byId('hint').append(fallback);
  }
}

function render(append) {
  const featured = releases.find(r => !r.preview && r.apks.length) || releases.find(r => r.apks.length);
  mainAction(featured);
  const open = new Set(Array.from(list.querySelectorAll('details[open]'), node => node.id));
  list.replaceChildren(...releases.map((r) =>
    entry(r, featured, append ? open.has('release-' + r.id) : r === (featured || releases[0]))
  ));
  if (append && releases.length === 1) list.firstElementChild.open = true;
  const count = byId('count');
  count.textContent = releases.length + (nextPage ? '+' : '');
  count.hidden = false;
  more.hidden = !nextPage;
  byId('message').hidden = true;
  if (!releases.length) message('Todavía no hay descargas', 'Los APK van a aparecer acá cuando se publique la primera versión.');
}

async function page(number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(api + '?per_page=' + pageSize + '&page=' + number, {
      credentials: 'omit', cache: 'no-cache', signal: controller.signal
    });
    if (!response.ok) throw new Error('GitHub ' + response.status);
    const items = await response.json();
    const links = response.headers.get('link');
    const hasMore = links ? links.includes('rel="next"') : items.length === pageSize;
    return { entries: items.map(published).filter(Boolean), next: hasMore ? number + 1 : null };
  } finally {
    clearTimeout(timer);
  }
}

async function load(append = false) {
  reload.disabled = more.disabled = true;
  byId('catalog').setAttribute('aria-busy', 'true');
  byId('notice')?.remove();
  if (!releases.length) message('Buscando versiones…', 'Consultando GitHub Releases.');
  try {
    let result = await page(append ? nextPage : 1);
    // Skip pages containing only releases without attached files.
    while (!result.entries.length && result.next) result = await page(result.next);
    const combined = append ? releases.concat(result.entries) : result.entries;
    releases = Array.from(new Map(combined.map(r => [r.id, r])).values())
      .sort((a, b) => b.published - a.published);
    nextPage = result.next;
    render(append);
  } catch {
    if (!releases.length) {
      message('No se pudo cargar la lista', 'Tocá el botón de actualizar o consultá las versiones en GitHub.');
    } else {
      const notice = el('p', '', 'No se pudo actualizar la lista. Probá de nuevo en unos minutos.');
      notice.id = 'notice';
      notice.setAttribute('role', 'status');
      if (append) list.after(notice);
      else list.before(notice);
    }
  } finally {
    byId('catalog').setAttribute('aria-busy', 'false');
    reload.disabled = more.disabled = false;
  }
}

reload.hidden = false;
reload.onclick = () => load();
more.onclick = () => load(true);
load();
