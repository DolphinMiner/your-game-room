import { t } from '../i18n/index.js';
import { COLLECTION, COLLECTION_BY_ID } from './collection.js';
import { personalBox, readPoster, storePoster } from '../player/gba-cartridge.js';
import { createCaseEditor } from './case-editor.js';
import { coverSource, paintPanel } from './case-art.js';
import { filterCollection, playTime, stamp } from './journal.js';

const $ = (id) => document.getElementById(id);
const settingsLabels = () => ({
  time: [t('desk.time'), { dusk: t('desk.dusk'), night: t('desk.night') }],
  weather: [t('desk.weather'), { clear: t('desk.clear'), rain: t('desk.rain'), snow: t('desk.snow') }],
  lamp: [t('desk.lamp'), { warm: t('desk.warm'), dim: t('desk.dim'), off: t('desk.off') }],
  shell: [t('desk.console'), { ivory: t('desk.ivory'), sage: t('desk.mint'), rose: t('desk.coral') }],
  rug: [t('desk.rug'), { brick: t('desk.brick'), blue: t('desk.blue'), moss: t('desk.moss') }],
  display: [t('desk.view'), { large: t('desk.large'), tv: t('desk.tv') }],
  filter: [t('desk.filter'), { clear: t('desk.edges'), pixel: t('desk.pixels'), lines: t('desk.lines'), soft: t('desk.soft') }],
  pad: [t('desk.pad'), { normal: t('desk.normal'), swap: t('desk.swap') }],
  quality: [t('desk.quality'), { low: t('desk.fast'), balanced: t('desk.balanced'), high: t('desk.high') }],
});
const articles = () => [
  [
    'lantern',
    t('desk.lanternTitle'),
    t('desk.lantern'),
  ],
  [
    'post',
    t('desk.postTitle'),
    t('desk.post'),
  ],
  [
    'apotris',
    t('desk.apotrisTitle'),
    t('desk.apotris'),
  ],
  [
    'blindjump',
    t('desk.blindTitle'),
    t('desk.blind'),
  ],
  ['snake', t('desk.snakeTitle'), t('desk.snake')],
  ['breaker', t('desk.breakerTitle'), t('desk.breaker')],
  [
    'invaders',
    t('desk.invadersTitle'),
    t('desk.invaders'),
  ],
];
function make(tag, text, cls) {
  const el = document.createElement(tag);
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
async function imageFile(file, aspect) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw new Error(t('desk.imageError'));
  const img = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(768 / img.width, 768 / img.height);
  canvas.width = aspect ? 512 : Math.max(1, Math.round(img.width * scale));
  canvas.height = aspect ? Math.round(512 / aspect) : Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e8dcbf';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const k = Math.max(canvas.width / img.width, canvas.height / img.height);
  ctx.drawImage(
    img,
    (canvas.width - img.width * k) / 2,
    (canvas.height - img.height * k) / 2,
    img.width * k,
    img.height * k,
  );
  img.close();
  return canvas.toDataURL('image/jpeg', 0.87);
}
export function createDesk({
  room,
  journal,
  imported,
  save,
  choose,
  prepare,
  sync,
  register,
  showShelf,
  updateMood,
  tip,
}) {
  let filter = 'all',
    page = 0,
    editing = null;
  const records = journal.records;
  const open = (id) => {
    prepare();
    $(id).showModal();
    sync();
  };
  for (const modal of document.querySelectorAll('dialog')) {
    modal.querySelector('[data-close]').onclick = () => modal.close();
    modal.onclose = () => {
      sync();
      if (!document.querySelector('dialog[open]'))
        document.querySelector('#scene canvas').focus({ preventScroll: true });
    };
    modal.onpointerdown = (e) => {
      const rect = modal.getBoundingClientRect();
      if (
        !modal.dataset.saving &&
        e.target === modal &&
        (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
      )
        modal.close();
    };
  }
  function select(id) {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    choose(id);
  }
  function render() {
    const entries = filterCollection(COLLECTION, records, imported, filter, $('collection-search').value);
    const count = entries.filter((e) => e.playableId || imported.has(e.id)).length;
    $('collection-count').textContent = entries.length === 1 ? t('desk.single', count) : t('desk.total', entries.length, count);
    for (const b of $('filters').children)
      b.setAttribute('aria-pressed', String(filter === b.dataset.filter));
    const list = $('collection-shortcuts');
    list.replaceChildren();
    for (const e of entries) {
      const record = records[e.id] || {},
        ready = e.playableId || imported.has(e.id);
      const b = make('button', '');
      b.dataset.id = e.id;
      b.style.setProperty('--spine', e.color);
      const title = make('span', (record.favorite ? '★  ' : '') + e.title, 'collection-title');
      const label = imported.has(e.id) ? t('desk.imported') : ready ? t('desk.play') : e.gameCode ? t('desk.load') : t('desk.browse');
      const meta =
        (e.platform === 'ORIGINAL' ? t('desk.original') : e.platform) +
        '  ·  ' +
        e.genre +
        (e.personal ? '  ·  ' + e.year : '');
      b.append(
        title,
        make(
          'small',
          filter === 'recent' ? stamp(record.last) + ' · ' + playTime(record.seconds) : meta,
          'collection-meta',
        ),
        make('span', label, ready ? 'seal' : 'tag'),
      );
      if (e.personal) {
        const thumb = make('canvas', '', 'box-thumb');
        thumb.width = 94;
        thumb.height = 97;
        const ctx = thumb.getContext('2d');
        paintPanel(ctx, e, 'front', {}, 94, 97);
        const src = coverSource(e);
        if (src) {
          const image = new Image();
          image.src = src;
          image
            .decode()
            .then(() => {
              if (thumb.isConnected) paintPanel(ctx, e, 'front', { front: image }, 94, 97);
            })
            .catch(() => {});
        }
        b.classList.add('personal-entry');
        b.prepend(thumb);
      }
      b.onclick = () => select(e.id);
      b.onpointerenter = () => room.prefetchCover(e.id);
      list.append(b);
    }
    if (!entries.length)
      list.append(
        make(
          'p',
          $('collection-search').value
            ? t('desk.noMatch')
            : {
                mine: t('desk.emptyMine'),
                star: t('desk.emptyFavorites'),
                recent: t('desk.emptyRecent'),
              }[filter] || t('desk.empty'),
        ),
      );
    list.scrollTop = 0;
  }
  function library(tab = 'all', focus = false) {
    filter = tab;
    $('collection-search').value = '';
    $('import-notice').textContent = '';
    render();
    open('library');
    $('collection-shortcuts').scrollTop = 0;
    if (focus) $('collection-search').focus();
  }
  $('catalog-toggle').onclick = () => library();
  $('entry-hint').onclick = () => library('play');
  $('collection-search').oninput = render;
  $('collection-search').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      $('collection-shortcuts').querySelector('button')?.click();
    }
  };
  for (const b of $('filters').children)
    b.onclick = () => {
      filter = b.dataset.filter;
      $('collection-search').value = '';
      render();
    };
  function mine(message) {
    filter = 'mine';
    $('collection-search').value = '';
    $('import-notice').textContent = message;
    render();
  }
  const editCase = createCaseEditor({
    open,
    records,
    save,
    room,
    register,
    imageFile,
    tip,
    placed(id) {
      mine(t('desk.added'));
      if (showShelf(id)) $('library').close();
    },
  });
  function edit(id) {
    editCase(COLLECTION_BY_ID[id]);
  }
  let session = 0;
  $('library').addEventListener('close', () => {
    session++;
    $('add-box').disabled = false;
    $('library').classList.remove('drag-file');
  });
  async function importFile(file) {
    if (!file || $('add-box').disabled) return;
    const token = ++session;
    $('add-box').disabled = true;
    $('import-notice').textContent = t('desk.checking');
    try {
      const { box, bytes } = await personalBox(file);
      if (token !== session || !$('library').open) return;
      if (COLLECTION_BY_ID[box.id]) {
        mine(t('desk.duplicate'));
        const row = $('collection-shortcuts').querySelector('[data-id="' + box.id + '"]');
        row?.focus();
        return;
      }
      $('import-notice').textContent = '';
      editCase(box, bytes);
    } catch (error) {
      if (token === session) $('import-notice').textContent = error.message;
    } finally {
      if (token === session) $('add-box').disabled = false;
    }
  }
  $('add-box').onclick = () => $('local-file').click();
  $('local-file').onchange = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    importFile(file);
  };
  $('library').ondragover = (e) => {
    e.preventDefault();
    $('library').classList.add('drag-file');
  };
  $('library').ondragleave = (e) => {
    if (!$('library').contains(e.relatedTarget)) $('library').classList.remove('drag-file');
  };
  $('library').ondrop = (e) => {
    e.preventDefault();
    $('library').classList.remove('drag-file');
    if (e.dataTransfer.files.length === 1) importFile(e.dataTransfer.files[0]);
    else $('import-notice').textContent = t('desk.oneFile');
  };
  function confirm(title, detail, label, run) {
    $('confirm-title').textContent = title;
    $('confirm-detail').textContent = detail;
    $('accept').textContent = label;
    $('accept').onclick = () => {
      $('confirm').close();
      run();
    };
    open('confirm');
  }
  function logbook() {
    const rows = $('log-rows');
    rows.replaceChildren();
    const entries = filterCollection(COLLECTION, records, imported, 'recent', '');
    if (!entries.length) rows.append(make('p', t('desk.emptyDiary')));
    for (const e of entries) {
      const r = records[e.id];
      const row = make('button', '');
      row.onclick = () => select(e.id);
      row.append(
        make('strong', (r.won ? t('desk.won') : '') + e.title),
        make('span', playTime(r.seconds) + '　·　' + stamp(r.last)),
        make(
          'small',
          e.playableId && e.platform === 'ORIGINAL'
            ? t('desk.best') + (r.best || 0)
            : r.saved
              ? t('desk.saved') + stamp(r.saved)
              : t('desk.inGame'),
        ),
      );
      if (r.note) row.append(make('span', r.note));
      rows.append(row);
    }
    open('logbook');
  }
  function drawPage() {
    const [id, headline, body] = articles()[page];
    const entry = COLLECTION_BY_ID[id];
    $('article').style.setProperty('--feature', entry.color);
    const print = room.cartridges.find((cart) => cart.id === id).prints.front.map.image;
    const illustration = document.createElement('canvas');
    illustration.width = 256;
    illustration.height = 264;
    illustration.getContext('2d').drawImage(print, 0, 0, 256, 264);
    illustration.setAttribute('aria-hidden', 'true');
    $('article').replaceChildren(
      illustration,
      make('small', '0' + (page + 1) + '  /  07　　 ' + entry.englishTitle),
      make('h3', headline),
      make('strong', entry.title),
      make('p', body),
    );
    $('issue-pick').onclick = () => select(id);
  }
  function magazine() {
    drawPage();
    open('issue');
  }
  $('prev-page').onclick = () => {
    page = (page + articles().length - 1) % articles().length;
    drawPage();
  };
  $('next-page').onclick = () => {
    page = (page + 1) % articles().length;
    drawPage();
  };
  const tabs = Array.from($('setup-tabs').children);
  function selectTab(selected) {
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      $(tab.getAttribute('aria-controls')).hidden = !active;
    }
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => selectTab(tab);
    tab.onkeydown = (event) => {
      const index = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (index === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      const next = tabs[(index + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    };
  });

  function paintSettings() {
    for (const control of $('preferences').querySelectorAll('[data-key]')) {
      const value = journal.settings[control.dataset.key];
      if (control.tagName === 'SELECT') control.value = value;
      else control.setAttribute('aria-pressed', String(value === control.value));
    }
  }
  function applySetting(key, value) {
    journal.settings[key] = value;
    updateMood(key);
    if (key === 'filter' || key === 'display') sync();
    paintSettings();
    save();
  }
  const filterChoice = $('display-filter');
  filterChoice.onchange = () => {
    journal.settings.filter = filterChoice.value;
    paintSettings();
    save();
    sync();
  };
  function localize() {
    const options = settingsLabels();
    filterChoice.replaceChildren();
    for (const [value, name] of Object.entries(options.filter[1])) filterChoice.add(new Option(name, value));
    for (const [key, [name, values]] of Object.entries(options)) {
      const line = $('pref-' + key);
      line.replaceChildren();
      if (line.tagName === 'LABEL') {
        const select = make('select', '');
        select.dataset.key = key;
        for (const [value, text] of Object.entries(values)) select.add(new Option(text, value));
        select.onchange = () => applySetting(key, select.value);
        line.append(make('span', name), select);
        continue;
      }
      line.setAttribute('aria-label', name);
      if (key === 'shell' || key === 'rug') line.append(make('span', name));
      for (const [value, text] of Object.entries(values)) {
        const button = make('button', text);
        button.dataset.key = key;
        button.value = value;
        button.onclick = () => applySetting(key, value);
        line.append(button);
      }
    }
    filterChoice.value = journal.settings.filter;
    paintSettings();
  }
  localize();
  const settings = (key) => {
    $('poster-status').textContent = '';
    paintSettings();
    const target = key === 'poster' ? $('poster-upload') : key
      ? $('pref-' + key).querySelector('select, [aria-pressed=true]')
      : $('tab-mood');
    const panel = target.closest('[role=tabpanel]');
    selectTab(panel ? $(panel.getAttribute('aria-labelledby')) : target);
    open('settings');
    target.focus();
  };
  $('poster-upload').onclick = () => $('poster-file').click();
  async function poster(file) {
    try {
      const data = file ? await imageFile(file, 0.785) : null;
      await storePoster(data);
      await room.setPoster(data);
      $('poster-reset').hidden = !data;
      if (!data) $('poster-upload').focus();
      $('poster-status').textContent = data ? t('desk.posterChanged') : t('desk.posterReset');
    } catch (err) {
      $('poster-status').textContent = err.message;
    }
  }
  $('poster-file').onchange = (e) => {
    if (e.target.files[0]) poster(e.target.files[0]);
    e.target.value = '';
  };
  $('poster-reset').onclick = () => poster(null);
  readPoster()
    .then((image) => {
      $('poster-reset').hidden = !image;
      if (image) return room.setPoster(image);
    })
    .catch(() => {});
  $('decorate').onclick = () => settings();
  $('issue-open').onclick = magazine;
  $('journal-open').onclick = logbook;
  return { localize, render, library, edit, confirm, settings, magazine, logbook };
}
