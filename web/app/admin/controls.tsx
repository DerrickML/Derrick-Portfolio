import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  X,
  Images,
  Upload,
  Search,
  GripVertical,
  Eye,
  EyeOff,
} from 'lucide-react';
import { image } from '../types';
import { label, object, rows, str, type RecordData } from './api';

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={wide ? 'wide' : ''}
      aria-label={title}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="modal-head">
        <h2>{title}</h2>
        <button title="Close" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function SearchBox({
  value,
  set,
  placeholder,
}: {
  value: string;
  set: (v: string) => void;
  placeholder: string;
}) {
  return (
    <label className="search">
      <Search />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}

export function Secret({
  name,
  value,
  set,
  autoComplete = 'new-password',
}: {
  name: string;
  value: string;
  set: (s: string) => void;
  autoComplete?: string;
}) {
  const [show, toggle] = useState(false);
  return (
    <label>
      {name}
      <span className="secret">
        <input
          type={show ? 'text' : 'password'}
          name={autoComplete === 'current-password' ? 'password' : undefined}
          value={value}
          onChange={(e) => set(e.target.value)}
          autoComplete={autoComplete}
        />
        <button type="button" title={show ? 'Hide password' : 'Show password'} onClick={() => toggle(!show)}>
          {show ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}

export type MediaTools = {
  choose: (set: (p: string) => void) => void;
  upload: (file: File, group: string, set: (p: string) => void) => void;
};
type Field = string | [string, string, string?, string[]?];
type RecordProps = { data: RecordData; set: (data: RecordData) => void; media: MediaTools };
export function Fields({ data, set, media, fields }: { fields: Field[] } & RecordProps) {
  return (
    <div className="fields">
      {fields.map((spec) => {
        const [key, name, type = 'text', options] = typeof spec === 'string' ? [spec, label(spec)] : spec;
        const value = data[key];
        function change(v: unknown) {
          set({ ...data, [key]: v });
        }
        const text = str(value);
        const props = {
          'aria-label': name,
          'data-field': key,
          value: text,
          onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
            change(e.target.value),
        };
        if (type === 'check')
          return (
            <label className="check" key={key}>
              <input type="checkbox" checked={!!value} onChange={(e) => change(e.target.checked)} />
              {name}
            </label>
          );
        if (type === 'password')
          return (
            <Secret
              key={key}
              name={name}
              value={text}
              set={change}
              autoComplete={key === 'currentPassword' ? 'current-password' : 'new-password'}
            />
          );
        if (type.startsWith('image')) {
          const group = type.split(':')[1] || 'general';
          return (
            <div key={key} className="full">
              <label>
                {name}
                <input {...props} placeholder="https:// or assets/..." />
              </label>
              <div className="inline">
                {image(text) && <img className="thumb" alt={name} src={image(text)} />}
                <label className="upload">
                  <Upload />
                  Upload
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) media.upload(file, group, change);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button onClick={() => media.choose(change)}>
                  <Images />
                  Library
                </button>
              </div>
            </div>
          );
        }
        if (type === 'lines' || type === 'long' || type === 'body')
          return (
            <label key={key} className="full">
              {name}
              <textarea
                {...props}
                rows={type === 'body' ? 12 : 4}
                value={type === 'lines' && Array.isArray(value) ? value.join('\n') : text}
                onChange={(e) => change(type === 'lines' ? e.target.value.split('\n') : e.target.value)}
              />
            </label>
          );
        if (type === 'number' || type === 'range')
          return (
            <label key={key}>
              {name}
              {type === 'range' ? ' ' + text + '%' : ''}
              <input
                {...props}
                type={type}
                min="0"
                max={type === 'range' ? 100 : undefined}
                step={key === 'cost' ? '0.01' : 1}
                onChange={(e) => change(Number(e.target.value))}
              />
            </label>
          );
        return (
          <label key={key}>
            {name}
            {options ? (
              <select {...props}>
                {options.map((o) => (
                  <option key={o} value={o}>
                    {label(o)}
                  </option>
                ))}
              </select>
            ) : (
              <input {...props} type={type} />
            )}
          </label>
        );
      })}
    </div>
  );
}

type ListProps = {
  title: string;
  singular: string;
  items: RecordData[];
  set: (items: RecordData[]) => void;
  fields: Field[];
  media: MediaTools;
  empty?: () => RecordData;
  extra?: (p: RecordProps) => ReactNode;
  limit?: number;
  searchable?: boolean;
  filter?: string;
};
export function List({
  title,
  singular,
  items,
  set,
  fields,
  media,
  empty = () => ({}),
  extra,
  limit = 200,
  searchable,
  filter,
}: ListProps) {
  const [query, search] = useState('');
  const [selected, select] = useState<number | null>(null);
  const [editing, edit] = useState<RecordData>({});
  const [baseline, remember] = useState('');
  const dragged = useRef<number | null>(null);
  function show(i: number) {
    const row = items[i] || empty();
    remember(JSON.stringify(row));
    edit(row);
    select(i);
  }
  function move(from: number, to: number) {
    const next = items.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    set(next);
  }
  function close() {
    if (baseline === JSON.stringify(editing) || confirm('Discard these unapplied edits?')) select(null);
  }
  function apply() {
    const cleaned = { ...editing };
    for (const field of fields) {
      if (Array.isArray(field) && field[2] === 'lines')
        cleaned[field[0]] = ((cleaned[field[0]] as string[]) || []).map((v) => v.trim()).filter(Boolean);
    }
    if (singular === 'subscription') cleaned.updatedAt = new Date().toISOString();
    const next = items.slice();
    next[selected!] = cleaned;
    set(next);
    select(null);
  }
  const visible = items
    .map((v, i) => ({ v, i }))
    .filter(
      ({ v }) =>
        (!filter || filter === v.status || filter === v.computedStatus) &&
        JSON.stringify(v).toLowerCase().includes(query.toLowerCase())
    );
  return (
    <section className="collection">
      <div className="line">
        <h3>
          {title} <small>{items.length}</small>
        </h3>
        <button disabled={items.length >= limit} onClick={() => show(items.length)}>
          <Plus />
          Add {singular}
        </button>
      </div>
      {searchable && <SearchBox value={query} set={search} placeholder={'Search ' + title.toLowerCase()} />}
      {!visible.length && (
        <p className="quiet">{items.length ? 'No matches.' : 'No ' + title.toLowerCase() + ' yet.'}</p>
      )}
      {visible.map(({ v, i }) => {
        const summary = str(
          v.title ||
            v.name ||
            v.label ||
            v.platform ||
            v.address ||
            v.number ||
            v.path ||
            (v.offsetDays !== undefined ? v.offsetDays + ' days before' : '') ||
            singular
        );
        const detail = [
          v.period || v.provider || v.category || v.group || v.time || v.slug || v.url || v.value,
          v.renewalDate,
          v.status,
          v.published !== undefined ? (v.published ? 'Published' : 'Draft') : '',
        ]
          .filter(Boolean)
          .join(' / ');
        return (
          <div
            className="item"
            key={i}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (dragged.current !== null) move(dragged.current, i);
              dragged.current = null;
            }}
          >
            <span
              className="grip"
              draggable
              onDragStart={(e) => {
                dragged.current = i;
                e.dataTransfer.setData('text/plain', String(i));
              }}
              onDragEnd={() => {
                dragged.current = null;
              }}
            >
              <GripVertical />
            </span>
            {image(str(v.image || v.path)) && (
              <img className="thumb" src={image(str(v.image || v.path))} alt="" />
            )}
            <button className="item-name" onClick={() => show(i)}>
              <strong>{summary}</strong>
              {detail && <small>{detail}</small>}
            </button>
            <button title="Move up" disabled={!i} onClick={() => move(i, i - 1)}>
              <ArrowUp />
            </button>
            <button title="Move down" disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
              <ArrowDown />
            </button>
            <button
              className="danger"
              title={'Remove ' + summary}
              onClick={() => {
                if (confirm('Remove ' + summary + ' from this draft?')) set(items.filter((_, j) => j !== i));
              }}
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
      {selected !== null && (
        <Modal title={(selected === items.length ? 'New ' : 'Edit ') + singular} close={close}>
          <div className="modal-body">
            <Fields data={editing} set={edit} media={media} fields={fields} />
            {extra?.({ data: editing, set: edit, media })}
          </div>
          <div className="modal-foot">
            <button onClick={close}>Cancel</button>
            <button className="primary" onClick={apply}>
              Apply to draft
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
export function Child({ data, set, media, name, fields }: { name: string; fields: Field[] } & RecordProps) {
  return (
    <Fields
      data={object(data[name])}
      set={(next) => set({ ...data, [name]: next })}
      media={media}
      fields={fields}
    />
  );
}
export function Nested({
  data,
  set,
  media,
  name,
  ...spec
}: RecordProps & { name: string } & Omit<ListProps, 'items' | 'set' | 'media'>) {
  return (
    <List {...spec} items={rows(data[name])} set={(items) => set({ ...data, [name]: items })} media={media} />
  );
}
