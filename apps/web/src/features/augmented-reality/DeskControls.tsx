import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref } from 'react';
import { ChevronLeft, ChevronRight, Info, Minus, Plus, RotateCcw, RotateCw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ArModel } from './arModel';
import type { DeskFrame } from './deskPlacement';

export interface DeskControlHandle {
  renderLabels: (frame: DeskFrame | undefined) => void;
}

interface Props {
  ref: Ref<DeskControlHandle>;
  enabled: boolean;
  config: ArModel;
  parts: ArModel['components'];
  explodable: boolean;
  inspection: () => DeskFrame | undefined;
}

export function DeskControls({ ref, enabled, config, parts, explodable, inspection }: Props) {
  const [scale, setScale] = useState(config.scale.initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [labels, setLabels] = useState(false);
  const [exploded, setExploded] = useState(false);
  const [panel, setPanel] = useState(false);
  const labelNodes = useRef(new Map<string, HTMLSpanElement>());
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  const first = useRef({ x: 0, y: 0 });
  const pinch = useRef(0);
  const multiTouch = useRef(false);
  const part = parts.find((entry) => entry.id === selected);

  useEffect(() => {
    if (!enabled) pointers.current.clear();
  }, [enabled]);

  useImperativeHandle(ref, () => ({
    renderLabels(frame) {
      const occupied: { x: number; y: number }[] = [];
      const ordered = selected ? [selected, ...parts.map((entry) => entry.id).filter((id) => id !== selected)] : parts.map((entry) => entry.id);
      for (const id of ordered) {
        const node = labelNodes.current.get(id);
        if (!node) continue;
        const point = frame && labels && occupied.length < 4
          ? frame.model.labelPoint(id, frame.camera)
          : null;
        const visible = point && point.y > 0.15 && point.y < 0.76 &&
          !occupied.some((other) => Math.abs(other.x - point.x) < 0.22 && Math.abs(other.y - point.y) < 0.07);
        node.hidden = !visible;
        if (visible) {
          node.style.left = `${point.x * 100}%`;
          node.style.top = `${point.y * 100}%`;
          occupied.push(point);
        }
      }
    },
  }), [labels, parts, selected]);

  function resize(value: number) {
    const model = inspection()?.model;
    if (model) {
      const next = model.setScale(value);
      setScale(Math.round(next * 100) / 100);
    }
  }

  function select(id: string | null) {
    const model = inspection()?.model;
    if (!model) return;
    const active = model.select(id);
    setSelected(active);
    setPanel(Boolean(active));
  }

  function step(direction: number) {
    const index = parts.findIndex((entry) => entry.id === selected);
    const next = (index + direction + parts.length) % parts.length;
    select(parts[next]?.id ?? null);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || pointers.current.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if (pointers.current.size === 0) {
      first.current = { x: event.clientX, y: event.clientY };
      dragged.current = false;
      pinch.current = 0;
      multiTouch.current = false;
    } else {
      dragged.current = true;
      multiTouch.current = true;
    }
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = Math.hypot(a.x - b.x, a.y - b.y);
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const model = inspection()?.model;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current > 1 && model) resize(model.getScale() * distance / pinch.current);
      pinch.current = distance;
    } else if (pointers.current.size === 1 && !multiTouch.current) {
      if (Math.hypot(event.clientX - first.current.x, event.clientY - first.current.y) > 7) dragged.current = true;
      if (dragged.current) model?.rotate((event.clientX - previous.x) * 0.012);
    }
  }

  function finish(event: PointerEvent<HTMLDivElement>, tap: boolean) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size || dragged.current || !tap) return;
    const frame = inspection();
    if (!frame) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const hit = frame.model.pick((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height, frame.camera);
    setSelected(hit);
    setPanel(Boolean(hit));
  }

  if (!enabled) return null;
  const icon = 'size-11 shrink-0 rounded-xl';
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-auto absolute inset-0 touch-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => finish(event, true)}
        onPointerCancel={(event) => finish(event, false)}
        onLostPointerCapture={(event) => finish(event, false)}
      />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {parts.map((entry) => (
          <span key={entry.id} hidden ref={(node) => {
            if (node) labelNodes.current.set(entry.id, node);
            else labelNodes.current.delete(entry.id);
          }} className={`absolute max-w-40 -translate-x-1/2 -translate-y-1/2 truncate rounded-lg px-2 py-1 text-xs font-semibold shadow-md ${entry.id === selected ? 'bg-brand-600 text-white' : 'bg-white text-ink-950'}`}>
            {entry.name}
          </span>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-2">
        {panel && part && (
          <section aria-label="Qism haqida ma’lumot" className="pointer-events-auto max-h-[34dvh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-3 text-ink-950 shadow-raised">
            <div className="flex items-center justify-between gap-2">
              <h2 aria-live="polite" className="font-semibold">{part.name}</h2>
              <Button variant="ghost" size="icon" type="button" aria-label="Izohni yopish" onClick={() => select(null)}><X /></Button>
            </div>
            <p className="text-sm leading-relaxed">{part.description ?? 'Bu qism uchun izoh hali qo‘shilmagan.'}</p>
            {parts.length > 1 && <div className="mt-2 flex justify-between">
              <Button variant="secondary" onClick={() => step(-1)}><ChevronLeft /> Oldingi</Button>
              <Button variant="secondary" onClick={() => step(1)}>Keyingi <ChevronRight /></Button>
            </div>}
          </section>
        )}
        <div role="group" aria-label="AR boshqaruvi" className="pointer-events-auto flex max-h-[32dvh] w-fit max-w-full flex-wrap items-center justify-center gap-1 overflow-y-auto rounded-2xl bg-white/95 p-1.5 text-ink-950 shadow-raised">
          <Button variant="ghost" className={icon} aria-label="Modelni kichraytirish" disabled={scale <= config.scale.min} onClick={() => resize((inspection()?.model.getScale() ?? scale) - 0.1)}><Minus /></Button>
          <output aria-label="Model o‘lchami" className="min-w-12 text-center text-sm font-semibold">{Math.round(scale * 100)}%</output>
          <Button variant="ghost" className={icon} aria-label="Modelni kattalashtirish" disabled={scale >= config.scale.max} onClick={() => resize((inspection()?.model.getScale() ?? scale) + 0.1)}><Plus /></Button>
          <Button variant="ghost" className="h-11 px-2" onClick={() => resize(config.scale.initial)}>O‘lchamni tiklash</Button>
          {config.rotation && <>
            <Button variant="ghost" className={icon} aria-label="Chapga aylantirish" onClick={() => inspection()?.model.rotate(-Math.PI / 6)}><RotateCcw /></Button>
            <Button variant="ghost" className={icon} aria-label="O‘ngga aylantirish" onClick={() => inspection()?.model.rotate(Math.PI / 6)}><RotateCw /></Button>
            <Button variant="ghost" className="h-11 px-2" onClick={() => inspection()?.model.resetRotation()}>Burilishni tiklash</Button>
          </>}
          {parts.length > 0 && <>
            <Button variant="ghost" className="h-11 px-2" aria-pressed={labels} onClick={() => setLabels((shown) => !shown)}>{labels ? 'Nomlarni yashirish' : 'Qismlar nomini ko‘rsatish'}</Button>
            <Button variant="ghost" className="h-11 px-2" onClick={() => select(selected ?? parts[0].id)}><Info /> Ma’lumot</Button>
          </>}
          {explodable && <Button variant="ghost" className="h-11 px-2" aria-pressed={exploded} onClick={() => {
            const model = inspection()?.model;
            if (model) setExploded(model.separate(!exploded));
          }}>{exploded ? 'Qismlarni birlashtirish' : 'Qismlarni ajratish'}</Button>}
          <Button variant="secondary" className="h-11 px-2" onClick={() => {
            const model = inspection()?.model;
            if (!model) return;
            model.reset();
            setScale(config.scale.initial);
            setSelected(null);
            setPanel(false);
            setExploded(false);
            setLabels(false);
          }}>Modelni tiklash</Button>
        </div>
      </div>
    </>
  );
}
