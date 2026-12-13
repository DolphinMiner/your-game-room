import { t } from '../i18n/index.js';
import { catalogCover, coverSource, paintPanel, paintSticker, prepareBox } from './case-art.js';
import { storePersonalBox, updatePersonalBox } from '../player/gba-cartridge.js';

const $ = (id) => document.getElementById(id);
const colorLabels = () => ({
  '#296e62': t('case-editor.pine'),
  '#385678': t('case-editor.ocean'),
  '#ad4939': t('case-editor.brick'),
  '#885776': t('case-editor.plum'),
  '#916128': t('case-editor.amber'),
});

export function createCaseEditor({ open, records, save, room, register, placed, imageFile, tip }) {
  const dialog = $('editor'),
    name = $('custom-title'),
    submit = $('save-case');
  let session = null;
  function paint() {
    if (!session?.draft.personal) return;
    const { draft, side, art } = session;
    draft.title = name.value.trim() || t('case-editor.untitled');
    draft.notes = $('note').value.trim();
    for (const b of $('sides').children) b.setAttribute('aria-pressed', String(b.dataset.side === side));
    for (const b of $('swatches').querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.value === draft.color));
    $('front-state').textContent = draft.cover ? t('case-editor.custom') : coverSource(draft) ? t('case-editor.catalog') : t('case-editor.generated');
    $('back-state').textContent = draft.backCover ? t('case-editor.custom') : t('case-editor.notes');
    $('reset-cover').hidden = !draft.cover && !catalogCover(draft.catalogId);
    $('reset-cover').textContent = draft.cover ? t('case-editor.reset') : draft.generated ? t('case-editor.useArt') : t('case-editor.generate');
    $('reset-back').hidden = !draft.backCover;
    $('case-model').dataset.side = side;
    const canvas = $('preview-face'),
      spine = $('preview-spine');
    canvas.setAttribute(
      'aria-label',
      draft.title + ' · ' + { front: t('case-editor.front'), back: t('case-editor.back'), label: t('case-editor.label') }[side],
    );
    canvas.width = side === 'label' ? 448 : 512;
    canvas.height = side === 'label' ? 250 : 528;
    if (side === 'label') paintSticker(canvas.getContext('2d'), draft, art, 448, 250);
    else paintPanel(canvas.getContext('2d'), draft, side, art, 512, 528);
    paintPanel(spine.getContext('2d'), draft, 'spine', art, 104, 528);
  }

  function refresh(side) {
    const current = session;
    const src = side === 'front' ? coverSource(current.draft) : current.draft.backCover;
    delete current.art[side];
    const img = new Image();
    current.requests[side] = img;
    if (!src) return;
    img.src = src;
    img
      .decode()
      .then(() => {
        if (session !== current || current.requests[side] !== img) return;
        current.art[side] = img;
        paint();
      })
      .catch(() => {
        if (session !== current || current.requests[side] !== img) return;
        $('edit-error').textContent = t('case-editor.fallback');
      });
  }
  function edit(box, bytes) {
    const draft = bytes ? prepareBox(box) : { ...box };
    session = { box, draft, bytes, side: 'front', art: {}, requests: {} };
    dialog.classList.toggle('personal', !!draft.personal);
    $('editor-title').textContent = bytes ? t('case-editor.new') : draft.personal ? t('case-editor.edit') : t('case-editor.notes');
    $('edition').textContent = draft.personal ? 'HOSHI　/　GBA　·　' + draft.year : t('case-editor.collection');
    $('edition-source').textContent = bytes
      ? t('case-editor.saveLocal')
      : draft.personal
        ? t('case-editor.localOnly')
        : '';
    $('preview-pane').hidden = $('personal-fields').hidden = name.disabled = !draft.personal;
    submit.textContent = bytes ? t('case-editor.place') : t('case-editor.save');
    submit.disabled = false;
    name.value = draft.title;
    $('note').value =
      records[box.id]?.note ??
      (draft.personal && !bytes && draft.notes !== t('gba-cartridge.placeholder') ? draft.notes : '');
    $('edit-error').textContent = '';
    if (draft.personal) {
      $('swatches')
        .querySelectorAll('button')
        .forEach((b) => b.remove());
      const colors = colorLabels();
      for (const [value, label] of Object.entries({
        ...colors,
        [draft.color]: colors[draft.color] || t('case-editor.original'),
      })) {
        const b = document.createElement('button');
        b.value = value;
        b.type = 'button';
        b.title = label;
        b.setAttribute('aria-label', label);
        b.style.setProperty('--swatch', value);
        b.onclick = () => {
          draft.color = value;
          paint();
        };
        $('swatches').append(b);
      }
      refresh('front');
      refresh('back');
      paint();
    }
    open('editor');
    dialog.scrollTop = 0;
  }
  for (const b of $('sides').children)
    b.onclick = () => {
      session.side = b.dataset.side;
      paint();
    };
  name.oninput = $('note').oninput = paint;
  for (const [side, id, key] of [
    ['front', 'cover', 'cover'],
    ['back', 'back', 'backCover'],
  ]) {
    const file = $('custom-' + id);
    $('choose-' + id).onclick = () => file.click();
    $('reset-' + id).onclick = () => {
      const { draft } = session;
      if (side === 'front' && !draft.cover) draft.generated = !draft.generated;
      delete draft[key];
      session.side = side;
      refresh(side);
      paint();
    };
    file.onchange = async () => {
      const current = session,
        selected = file.files[0];
      file.value = '';
      if (!current || !selected) return;
      submit.disabled = true;
      $('edit-error').textContent = '';
      current.pending = (current.pending || 0) + 1;
      const version = (current.requests[side] = selected);
      try {
        const image = await imageFile(selected);
        if (session !== current || current.requests[side] !== version) return;
        current.draft[key] = image;
        current.side = side;
        refresh(side);
        paint();
      } catch (error) {
        if (session === current && current.requests[side] === version)
          $('edit-error').textContent =
            error.name === 'InvalidStateError' ? t('case-editor.error') : error.message;
      } finally {
        current.pending--;
        if (session === current) submit.disabled = !!current.pending;
      }
    };
  }
  dialog.addEventListener('close', () => {
    if (!dialog.open) session = null;
  });
  dialog.oncancel = (e) => {
    if (session?.saving) e.preventDefault();
  };
  $('notes-form').onsubmit = async (e) => {
    e.preventDefault();
    if (!session || submit.disabled) return;
    const { draft, bytes, box } = session;
    session.saving = submit.disabled = true;
    dialog.dataset.saving = 'true';
    dialog.querySelector('[data-close]').disabled = true;
    try {
      const note = $('note').value.trim();
      if (draft.personal) {
        if (!name.value.trim()) throw new Error(t('case-editor.required'));
        draft.customTitle = box.customTitle || name.value.trim() !== (bytes ? prepareBox(box).title : box.title);
        draft.title = name.value.trim();
        draft.notes = note;
        if (bytes) {
          draft.addedAt = Date.now();
          await storePersonalBox(draft, bytes);
          register(draft);
        } else {
          await updatePersonalBox(draft);
          Object.assign(box, draft);
          room.refreshCase(box.id);
        }
      }
      (records[box.id] ??= {}).note = note;
      save();
      dialog.close();
      if (bytes) placed(draft.id);
      else tip(draft.personal ? t('case-editor.updated') : t('case-editor.noted'));
    } catch (error) {
      $('edit-error').textContent = error.message;
    } finally {
      dialog.querySelector('[data-close]').disabled = false;
      delete dialog.dataset.saving;
      if (session) session.saving = false;
      submit.disabled = false;
    }
  };
  return edit;
}
