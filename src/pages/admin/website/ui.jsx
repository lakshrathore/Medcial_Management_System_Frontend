import React, { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import { getFileUrl } from '../../../utils/fileUrl';
import { sizeOf, sizeLabel, cssRatio } from '../../../utils/imageSizes';

// ─── Styles shared with the existing admin pages ─────────────────────────────
export const inputCls = 'w-full bg-slate-700 border border-slate-600 rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:border-blue-500 placeholder-slate-500';
export const btn = {
  primary: 'bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition disabled:opacity-50',
  ghost: 'bg-slate-700 hover:bg-slate-600 text-slate-200 px-3.5 py-2 rounded-xl text-sm font-medium transition disabled:opacity-50',
  danger: 'bg-red-600/20 hover:bg-red-600/30 text-red-300 px-3.5 py-2 rounded-xl text-sm font-medium transition',
  icon: 'p-1.5 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg text-sm transition',
};
export const card = 'bg-slate-800 border border-slate-700 rounded-2xl';

export const cms = (path) => `/api/cms${path}`;
export const imgUrl = (v) => (v ? getFileUrl(v) : '');
export const errMsg = (e, fallback = 'Something went wrong') => e?.response?.data?.message || fallback;
export const isVideo = (v) => /\.(mp4|webm)(\?|#|$)/i.test(String(v || ''));

/** Small preview of an uploaded image or video */
export function MediaThumb({ value, className = 'w-full h-full object-cover', fit }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [value]);
  if (!value) return null;
  if (failed) {
    return (
      <span className="w-full h-full flex flex-col items-center justify-center gap-1 text-center px-2 bg-red-950/40 text-red-300 text-[11px] leading-tight"
        title={imgUrl(value)}>
        <span className="text-base">⚠️</span>File not found – upload again
      </span>
    );
  }
  const cls = fit ? className.replace('object-cover', fit) : className;
  return isVideo(value)
    ? <video src={imgUrl(value)} className={cls} muted loop autoPlay playsInline preload="metadata" onError={() => setFailed(true)} />
    : <img src={imgUrl(value)} alt="" className={cls} loading="lazy" onError={() => setFailed(true)} />;
}

export function Spinner() {
  return <div className="flex justify-center py-12"><div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /></div>;
}

export function PageTitle({ title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
      <div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        {subtitle && <p className="text-slate-400 text-sm mt-1 max-w-3xl">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1 bg-slate-800 border border-slate-700 rounded-xl p-1 mb-5 w-fit">
      {tabs.map(([k, label]) => (
        <button key={k} onClick={() => onChange(k)}
          className={`px-3.5 py-1.5 rounded-lg text-sm font-medium transition ${value === k ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-700'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, size = 'lg' }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const width = { md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="fixed inset-0 bg-black/70" onClick={onClose} />
      <div className={`relative w-full ${width} ${card} shadow-2xl my-auto`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700">
          <h2 className="text-white font-semibold">{title}</h2>
          <button onClick={onClose} className={btn.icon} aria-label="Close">✕</button>
        </div>
        <div className="p-5 max-h-[75vh] overflow-y-auto">{children}</div>
        {footer && <div className="px-5 py-4 border-t border-slate-700 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
      <button type="button" onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition ${checked ? 'bg-emerald-500' : 'bg-slate-600'}`}>
        <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
      {label && <span className="text-slate-300 text-sm">{label}</span>}
    </label>
  );
}

export async function uploadImages(fileList) {
  const fd = new FormData();
  [...fileList].forEach((f) => fd.append('files', f));
  const r = await api.post(cms('/upload'), fd, { headers: { 'Content-Type': 'multipart/form-data' } });
  return r.data.files.map((f) => f.file);
}

/** Upload / preview / replace / remove an image, or paste a URL */
const ACCEPT = {
  image: 'image/png,image/jpeg,image/webp,image/gif,image/avif,image/x-icon',
  video: 'video/mp4,video/webm',
};

/** Recommended size for an upload field + a check of the image actually uploaded. */
function SizeHint({ value, size, kind }) {
  const [dim, setDim] = useState(null);
  useEffect(() => {
    setDim(null);
    if (!value || !size) return undefined;
    let alive = true;
    const url = imgUrl(value);
    if (kind === 'video') {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.onloadedmetadata = () => alive && setDim({ w: v.videoWidth, h: v.videoHeight });
      v.src = url;
    } else {
      const im = new Image();
      im.onload = () => alive && setDim({ w: im.naturalWidth, h: im.naturalHeight });
      im.src = url;
    }
    return () => { alive = false; };
  }, [value, size, kind]);
  if (!size) return null;

  let check = null;
  if (dim && dim.w && dim.h) {
    const [rw, rh] = /^\d+:\d+$/.test(size.ratio) ? size.ratio.split(':').map(Number) : [size.w, size.h];
    const off = Math.abs(dim.w / dim.h - rw / rh) / (rw / rh);
    const small = dim.w < size.w * 0.6 && dim.h < size.h * 0.6;
    const problems = [];
    if (small) problems.push('smaller than recommended, it may look blurry');
    if (size.fit === 'cover' && off > 0.15) problems.push(`a different shape, so part of it will be cropped to ${size.ratio}`);
    check = problems.length
      ? <span className="text-amber-300">⚠️ This {kind === 'video' ? 'video' : 'image'} is {dim.w} × {dim.h} px: {problems.join('; ')}.</span>
      : <span className="text-emerald-400">✓ This {kind === 'video' ? 'video' : 'image'} is {dim.w} × {dim.h} px: good size.</span>;
  }
  return (
    <div className="text-xs leading-relaxed rounded-lg bg-slate-900/60 border border-slate-700 px-2.5 py-2 space-y-0.5">
      <div className="text-slate-200">📐 Recommended: <b className="text-white">{sizeLabel(size)}</b> · {size.format}{kind === 'video' ? '' : ' · max 5 MB'}</div>
      <div className="text-slate-400">Shown: {size.shown}. {size.tip}</div>
      {check && <div>{check}</div>}
    </div>
  );
}

export function ImageField({
  value, onChange, aspect = 'aspect-video', compact, kind = 'image', size: sizeKey,
}) {
  const size = sizeOf(sizeKey);
  const ratio = cssRatio(size);
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [showUrl, setShowUrl] = useState(false);

  const pick = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const [file] = await uploadImages([files[0]]);
      onChange(file);
      toast.success(`${kind === 'video' ? 'Video' : 'Image'} uploaded – remember to Save`);
    } catch (e) { toast.error(errMsg(e, 'Upload failed')); }
    setBusy(false);
  };

  return (
    <div className="flex gap-3 items-start flex-wrap">
      <div
        style={ratio ? { aspectRatio: ratio } : undefined}
        className={`${compact ? 'w-28' : 'w-44'} ${aspect} rounded-xl border-2 border-dashed border-slate-600 bg-slate-900 overflow-hidden flex items-center justify-center cursor-pointer hover:border-blue-500 transition shrink-0`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files); }}
        title={`Click or drop ${kind === 'video' ? 'a video' : 'an image'}`}>
        {busy ? (
          <div className="flex flex-col items-center gap-1">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            {kind === 'video' && <span className="text-slate-500 text-[10px]">Uploading…</span>}
          </div>
        ) : value ? <MediaThumb value={value} fit="object-contain" />
          : <span className="text-slate-500 text-xs text-center px-2">Click or drop {kind === 'video' ? 'video (MP4)' : 'image'}</span>}
      </div>
      <div className="flex flex-col gap-2 min-w-0 flex-1">
        <div className="flex gap-2 flex-wrap">
          <button type="button" className={btn.ghost} onClick={() => input.current?.click()} disabled={busy}>{value ? 'Replace' : 'Upload'}</button>
          {value && <button type="button" className={btn.danger} onClick={() => onChange('')}>Remove</button>}
          <button type="button" className="text-slate-400 hover:text-white text-xs underline" onClick={() => setShowUrl((s) => !s)}>use URL</button>
        </div>
        {showUrl && <input className={inputCls} value={value || ''} placeholder="https://…" onChange={(e) => onChange(e.target.value)} />}
        {value && !showUrl && <span className="text-slate-500 text-xs truncate">{String(value).split('/').pop()}</span>}
        <SizeHint value={value} size={size} kind={kind} />
      </div>
      <input ref={input} type="file" accept={ACCEPT[kind] || ACCEPT.image} hidden
        onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
    </div>
  );
}

// ─── Generic form fields ─────────────────────────────────────────────────────
const getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
function setPath(obj, path, value) {
  const keys = path.split('.');
  const out = { ...obj };
  let cur = out;
  keys.slice(0, -1).forEach((k) => { cur[k] = { ...(cur[k] || {}) }; cur = cur[k]; });
  cur[keys[keys.length - 1]] = value;
  return out;
}

export function Field({ f, value, onChange }) {
  const common = { className: inputCls, value: value ?? '', placeholder: f.placeholder || '', onChange: (e) => onChange(e.target.value) };
  switch (f.type) {
    case 'textarea': case 'richtext': case 'list':
      return <textarea {...common} rows={f.rows || (f.type === 'list' ? 5 : 4)} />;
    case 'image': return <ImageField value={value} onChange={onChange} aspect={f.aspect} size={f.size} />;
    case 'video': return <ImageField value={value} onChange={onChange} aspect={f.aspect} size={f.size} kind="video" />;
    case 'bool': return <Toggle checked={!!Number(value) || value === true} onChange={(v) => onChange(v ? 1 : 0)} label={f.toggleLabel} />;
    case 'number': return <input {...common} type="number" step="any" min={f.min} onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />;
    case 'money':
      return (
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm">₹</span>
          <input {...common} className={`${inputCls} pl-7`} type="number" step="0.01" min="0" onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
        </div>
      );
    case 'date': return <input {...common} type="date" value={value ? String(value).slice(0, 10) : ''} />;
    case 'color':
      return (
        <div className="flex gap-2 items-center">
          <input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} className="w-12 h-10 bg-transparent rounded cursor-pointer" />
          <input {...common} className={`${inputCls} max-w-[10rem]`} />
        </div>
      );
    case 'select':
      return (
        <select {...common}>
          {f.allowEmpty !== false && <option value="">{f.emptyLabel || '— None —'}</option>}
          {(f.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    default: return <input {...common} type="text" />;
  }
}

const HINTS = {
  richtext: 'Blank line = new paragraph. Basic HTML allowed: <b>, <i>, <a href>, <br>.',
  list: 'One item per line.',
};

export function FormFields({ fields, values, onChange }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {fields.filter((f) => !f.hidden?.(values)).map((f) => (
        <div key={f.name} className={f.half ? '' : 'sm:col-span-2'}>
          {f.type !== 'bool' || f.label ? (
            <label className="text-slate-300 text-sm font-medium block mb-1.5">
              {f.label}{f.required && <span className="text-red-400"> *</span>}
            </label>
          ) : null}
          <Field f={f} value={getPath(values, f.name)} onChange={(v) => onChange(setPath(values, f.name, v))} />
          {(f.help || HINTS[f.type]) && <p className="text-slate-500 text-xs mt-1">{f.help || HINTS[f.type]}</p>}
        </div>
      ))}
    </div>
  );
}

// ─── Generic list manager (list, drag-reorder, toggle, add/edit/delete) ──────
/**
 * props:
 *  entity        – CMS entity key (e.g. 'banners')
 *  query         – filter object, also merged into new records (e.g. { section_id: 3 })
 *  fields        – form field definitions
 *  defaults      – initial values for new records
 *  itemTitle     – (item) => string
 *  itemSubtitle  – (item) => string
 *  thumb         – field name holding an image to preview
 *  layout        – 'list' | 'grid'
 *  children      – (savedItem) => node, rendered inside the edit modal for nested editors
 *  addLabel, emptyText, title, canDelete, modalSize, onChange
 */
export function CrudManager({
  entity, query = {}, fields, defaults = {}, itemTitle, itemSubtitle, thumb, layout = 'list', children,
  addLabel = '+ Add', emptyText = 'Nothing here yet.', title, canDelete = () => true, modalSize = 'lg', onChange,
  sortable = true, headerExtra, toolbar = true, orderField = 'sort_order', canAdd = true, reloadKey,
}) {
  const [items, setItems] = useState(null);
  const [editing, setEditing] = useState(null); // { item?, values }
  const [saving, setSaving] = useState(false);
  const dragIdx = useRef(null);
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();

  const load = useCallback(async () => {
    try {
      const r = await api.get(cms(`/${entity}${qs ? `?${qs}` : ''}`));
      setItems(r.data);
    } catch (e) { toast.error(errMsg(e, 'Could not load')); setItems([]); }
  }, [entity, qs]);

  useEffect(() => { load(); }, [load, reloadKey]);

  const changed = () => { load(); onChange?.(); };

  const openNew = () => setEditing({ item: null, values: { is_active: 1, ...defaults } });
  const openEdit = (item) => setEditing({ item, values: { ...item } });

  const fieldsFor = (values) => (typeof fields === 'function' ? fields(values) : fields);

  const save = async () => {
    const list = fieldsFor(editing.values).filter((f) => !f.hidden?.(editing.values));
    for (const f of list) {
      const v = getPath(editing.values, f.name);
      if (f.required && (v === undefined || v === null || String(v).trim() === '')) return toast.error(`${f.label} is required`);
    }
    setSaving(true);
    try {
      const payload = {};
      list.forEach((f) => {
        const root = f.name.split('.')[0];
        payload[root] = editing.values[root];
      });
      payload.is_active = editing.values.is_active ?? 1;
      if (editing.item) {
        const r = await api.put(cms(`/${entity}/${editing.item.id}`), payload);
        toast.success('Saved');
        if (children) setEditing({ item: r.data, values: { ...r.data } }); else setEditing(null);
      } else {
        const r = await api.post(cms(`/${entity}`), { ...query, ...payload });
        toast.success('Added');
        if (children) setEditing({ item: r.data, values: { ...r.data } }); else setEditing(null);
      }
      changed();
    } catch (e) { toast.error(errMsg(e)); }
    setSaving(false);
    return undefined;
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete “${itemTitle(item) || 'this item'}”? This cannot be undone.`)) return;
    try { await api.delete(cms(`/${entity}/${item.id}`)); toast.success('Deleted'); changed(); } catch (e) { toast.error(errMsg(e)); }
  };

  const toggle = async (item) => {
    try {
      await api.put(cms(`/${entity}/${item.id}`), { is_active: item.is_active ? 0 : 1 });
      setItems((list) => list.map((i) => (i.id === item.id ? { ...i, is_active: i.is_active ? 0 : 1 } : i)));
      onChange?.();
    } catch (e) { toast.error(errMsg(e)); }
  };

  const drop = async (to) => {
    const from = dragIdx.current;
    dragIdx.current = null;
    if (from === null || from === to) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    setItems(next);
    try { await api.put(cms(`/${entity}/reorder`), { ids: next.map((i) => i.id), field: orderField }); toast.success('Order saved'); onChange?.(); } catch (e) { toast.error(errMsg(e)); load(); }
  };

  const dragProps = (idx) => (sortable ? {
    draggable: true,
    onDragStart: () => { dragIdx.current = idx; },
    onDragOver: (e) => e.preventDefault(),
    onDrop: () => drop(idx),
  } : {});

  const Actions = ({ item }) => (
    <div className="flex items-center gap-1 shrink-0">
      <Toggle checked={!!item.is_active} onChange={() => toggle(item)} />
      <button className={btn.icon} title="Edit" onClick={() => openEdit(item)}>✏️</button>
      {canDelete(item) && <button className={btn.icon} title="Delete" onClick={() => remove(item)}>🗑️</button>}
    </div>
  );

  return (
    <div>
      {toolbar && (
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="text-slate-300 text-sm font-medium">{title}{items && <span className="text-slate-500"> · {items.length}</span>}</div>
          <div className="flex gap-2">{headerExtra}{canAdd && <button className={btn.primary} onClick={openNew}>{addLabel}</button>}</div>
        </div>
      )}
      {!items ? <Spinner /> : !items.length ? (
        <div className="border-2 border-dashed border-slate-700 rounded-2xl p-8 text-center text-slate-500 text-sm">{emptyText}</div>
      ) : layout === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {items.map((item, idx) => (
            <div key={item.id} {...dragProps(idx)} className={`${card} overflow-hidden ${item.is_active ? '' : 'opacity-50'}`}>
              <div className="aspect-video bg-slate-900 cursor-pointer" onClick={() => openEdit(item)}>
                {thumb && <MediaThumb value={typeof thumb === 'function' ? thumb(item) : item[thumb]} />}
              </div>
              <div className="p-3">
                <div className="text-white text-sm font-medium truncate">{itemTitle(item) || '—'}</div>
                {itemSubtitle && <div className="text-slate-400 text-xs truncate">{itemSubtitle(item)}</div>}
                <div className="flex justify-between items-center mt-2">{sortable && <span className="text-slate-500 cursor-grab" title="Drag to reorder">⠿</span>}<Actions item={item} /></div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={item.id} {...dragProps(idx)}
              className={`${card} px-3 py-2.5 flex items-center gap-3 ${item.is_active ? '' : 'opacity-50'}`}>
              {sortable && <span className="text-slate-500 cursor-grab select-none" title="Drag to reorder">⠿</span>}
              {thumb && (
                <div className="w-14 h-10 rounded-lg bg-slate-900 overflow-hidden shrink-0">
                  <MediaThumb value={typeof thumb === 'function' ? thumb(item) : item[thumb]} />
                </div>
              )}
              <button className="min-w-0 flex-1 text-left" onClick={() => openEdit(item)}>
                <div className="text-white text-sm font-medium truncate">{itemTitle(item) || '—'}</div>
                {itemSubtitle && <div className="text-slate-400 text-xs truncate">{itemSubtitle(item)}</div>}
              </button>
              <Actions item={item} />
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal
          size={modalSize}
          title={editing.item ? `Edit: ${itemTitle(editing.item) || ''}` : 'Add new'}
          onClose={() => setEditing(null)}
          footer={(
            <>
              <button className={btn.ghost} onClick={() => setEditing(null)}>Close</button>
              <button className={btn.primary} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
            </>
          )}>
          <FormFields fields={fieldsFor(editing.values)} values={editing.values} onChange={(values) => setEditing((e) => ({ ...e, values }))} />
          <div className="mt-4"><Toggle checked={!!Number(editing.values.is_active ?? 1)} onChange={(v) => setEditing((e) => ({ ...e, values: { ...e.values, is_active: v ? 1 : 0 } }))} label="Visible on website" /></div>
          {children && (editing.item ? (
            <div className="mt-6 pt-5 border-t border-slate-700">{children(editing.item)}</div>
          ) : (
            <p className="mt-5 text-slate-500 text-xs">Save first to add more details.</p>
          ))}
        </Modal>
      )}
    </div>
  );
}
