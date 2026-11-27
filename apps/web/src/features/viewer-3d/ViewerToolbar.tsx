import type { ReactNode } from "react";
import {
  Box,
  Expand,
  Layers,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Tag,
  X,
} from "lucide-react";
import type { ModelComponent } from "@osonfan/shared";
import { cn } from "@/lib/utils";
import { useViewerStore } from "./viewerStore";
import type { ModelOption } from "./variants";

function ToolButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={cn(
        "grid size-10 place-items-center rounded-xl border bg-white/90 text-ink-900 shadow-card backdrop-blur transition-colors hover:bg-white [&_svg]:size-[18px]",
        active
          ? "border-brand-600 text-brand-700 ring-2 ring-brand-100"
          : "border-line",
      )}
    >
      {children}
    </button>
  );
}

interface Props {
  hasNet: boolean;
  explodable: boolean;
  components: ModelComponent[];
  isFullscreen: boolean;
  canFullscreen: boolean;
  onToggleFullscreen: () => void;
  arSlot: ReactNode;
  variants: ModelOption[];
  activeVariantId: string;
  onSelectVariant: (id: string) => void;
}

export function ViewerToolbar({
  hasNet,
  explodable,
  components,
  isFullscreen,
  canFullscreen,
  onToggleFullscreen,
  arSlot,
  variants,
  activeVariantId,
  onSelectVariant,
}: Props) {
  const s = useViewerStore();
  const selected = components.find((c) => c.id === s.selectedId);
  const isModel = s.mode === "model";

  return (
    <>
      {/* Right column: view tools */}
      <div className="absolute right-3 top-3 z-10 flex flex-col gap-2">
        <ToolButton label="Kamerani tiklash" onClick={s.resetCamera}>
          <RotateCcw />
        </ToolButton>
        <ToolButton
          label={
            s.autoRotate ? "Aylanishni to‘xtatish" : "Avtomatik aylantirish"
          }
          active={s.autoRotate}
          onClick={s.toggleAutoRotate}
        >
          {s.autoRotate ? <Pause /> : <Play />}
        </ToolButton>
        {isModel && components.length > 0 && (
          <ToolButton
            label="Belgilarni ko‘rsatish"
            active={s.labels}
            onClick={s.toggleLabels}
          >
            <Tag />
          </ToolButton>
        )}
        {isModel && (
          <ToolButton
            label="Shaffof rejim"
            active={s.transparent}
            onClick={s.toggleTransparent}
          >
            <Layers />
          </ToolButton>
        )}
        {isModel && explodable && (
          <ToolButton
            label="Qismlarga ajratish"
            active={s.explodeOpen}
            onClick={s.toggleExplodePanel}
          >
            <Expand />
          </ToolButton>
        )}
        {canFullscreen && (
          <ToolButton
            label={isFullscreen ? "To‘liq ekrandan chiqish" : "To‘liq ekran"}
            onClick={onToggleFullscreen}
          >
            {isFullscreen ? <Minimize /> : <Maximize />}
          </ToolButton>
        )}
      </div>

      {/* Top-left: realistic / schematic switch, and the net switch for solids */}
      <div className="absolute left-3 top-3 z-10 flex flex-col items-start gap-2">
        {variants.length > 1 && (
          <div
            className="flex rounded-xl border border-line bg-white/90 p-1 shadow-card backdrop-blur"
            role="group"
            aria-label="Model turi"
          >
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={v.id === activeVariantId}
                onClick={() => onSelectVariant(v.id)}
                className={cn(
                  "h-8 rounded-lg px-3 text-sm font-medium",
                  v.id === activeVariantId
                    ? "bg-brand-600 text-white"
                    : "text-ink-700 hover:bg-ink-950/5",
                )}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
        {hasNet && (
          <div
            className="flex rounded-xl border border-line bg-white/90 p-1 shadow-card backdrop-blur"
            role="group"
            aria-label="Ko‘rinish rejimi"
          >
            {(
              [
                ["model", "3D jism"],
                ["net", "Yoyilma"],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                aria-pressed={s.mode === m}
                onClick={() => s.setMode(m)}
                className={cn(
                  "h-8 rounded-lg px-3 text-sm font-medium",
                  s.mode === m
                    ? "bg-brand-600 text-white"
                    : "text-ink-700 hover:bg-ink-950/5",
                )}
              >
                {m === "model" && (
                  <Box
                    className="mr-1 inline size-4 align-[-3px]"
                    aria-hidden
                  />
                )}
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bottom: contextual controls + AR */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-end justify-between gap-2">
        <div className="pointer-events-auto flex min-w-0 flex-col gap-2">
          {!isModel && (
            <label className="flex items-center gap-3 rounded-xl border border-line bg-white/90 px-3 py-2 text-sm font-medium shadow-card backdrop-blur">
              <span className="text-ink-700">Yoyish</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(s.netTarget * 100)}
                onChange={(e) => s.setNetTarget(Number(e.target.value) / 100)}
                className="w-28 accent-brand-600 sm:w-40"
                aria-label="Yoyilma darajasi"
              />
              <span className="w-10 tabular-nums text-ink-900">
                {Math.round(s.netTarget * 100)}%
              </span>
            </label>
          )}
          {isModel && s.explodeOpen && (
            <label className="flex items-center gap-3 rounded-xl border border-line bg-white/90 px-3 py-2 text-sm font-medium shadow-card backdrop-blur">
              <span className="text-ink-700">Ajratish</span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(s.explode * 100)}
                onChange={(e) => s.setExplode(Number(e.target.value) / 100)}
                className="w-28 accent-brand-600 sm:w-40"
                aria-label="Qismlarga ajratish darajasi"
              />
            </label>
          )}
          {isModel && selected && (
            <div className="flex max-w-full items-center gap-2 rounded-xl border border-line bg-white/95 py-1.5 pl-3 pr-1.5 text-sm shadow-card backdrop-blur">
              <span
                className="size-2.5 shrink-0 rounded-full ring-1 ring-black/10"
                style={{ background: selected.color }}
                aria-hidden
              />
              <span className="truncate font-medium">{selected.name}</span>
              <button
                type="button"
                onClick={() => s.select(null)}
                aria-label="Tanlovni bekor qilish"
                className="grid size-7 place-items-center rounded-lg hover:bg-ink-950/5"
              >
                <X className="size-4" />
              </button>
            </div>
          )}
        </div>
        <div className="pointer-events-auto">{arSlot}</div>
      </div>
    </>
  );
}
