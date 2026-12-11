"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";
import {
  ExternalLink,
  FileText,
  Minus,
  MousePointer2,
  Plus,
  Search,
} from "lucide-react";
import { ButtonLink, Modal, Row, cx } from "@/components/ui";
import { useToast } from "@/components/app/toast";
import {
  FILE_SIZE,
  GRID,
  MIN_SIZE,
  NOTE_SIZE,
  SHAPE_SIZE,
  TEXT_SIZE,
  clampZoom,
  edgePoint,
  snap,
  uid,
} from "@/lib/journals";
import type { CanvasItem, CanvasLine, JournalCanvas } from "@/lib/types";

type Tool = "select" | "note" | "text" | "shape" | "line";
type ShapeKind = "rect" | "ellipse";
type View = { x: number; y: number; z: number };
export type PickableFile = { id: string; name: string; kind: string };

const TOOLS: { tool: Tool; label: string }[] = [
  { tool: "select", label: "Select" },
  { tool: "note", label: "Note" },
  { tool: "text", label: "Text" },
  { tool: "shape", label: "Shape" },
  { tool: "line", label: "Line" },
];

const HINTS: Partial<Record<Tool, string>> = {
  note: "Click the canvas to place a note",
  text: "Click the canvas to place text",
  shape: "Click the canvas to place a shape",
};

type Props = {
  canvas: JournalCanvas;
  editable: boolean;
  /** Name stamped on notes you create. */
  author: string;
  files: PickableFile[];
  update: (fn: (c: JournalCanvas) => JournalCanvas) => void;
};

export function JournalCanvasView({
  canvas,
  editable,
  author,
  files,
  update,
}: Props) {
  const show = useToast();
  const boxRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [shapeKind, setShapeKind] = useState<ShapeKind>("rect");
  const [sel, setSel] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [lineFrom, setLineFrom] = useState<string | null>(null);
  const [view, setView] = useState<View>({ x: 0, y: 0, z: 1 });
  const viewRef = useRef(view);
  const [space, setSpace] = useState(false);
  const [panning, setPanning] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const canvasRef = useRef(canvas);
  useEffect(() => {
    canvasRef.current = canvas;
  }, [canvas]);

  const setV = useCallback((fn: (v: View) => View) => {
    const n = fn(viewRef.current);
    viewRef.current = n;
    setView(n);
  }, []);

  const toWorld = (cx_: number, cy_: number) => {
    const r = boxRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (cx_ - r.left - v.x) / v.z, y: (cy_ - r.top - v.y) / v.z };
  };

  const patchItem = (id: string, patch: Partial<CanvasItem>) =>
    update((c) => ({
      ...c,
      items: c.items.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));

  const focusItem = (id: string) =>
    requestAnimationFrame(() =>
      boxRef.current
        ?.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`)
        ?.focus({ preventScroll: true }),
    );

  /* ---------- zoom (ctrl/cmd + wheel) and wheel pan ---------- */
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest("[data-ui]")) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        setV((v) => {
          const z = clampZoom(v.z * Math.exp(-e.deltaY * 0.01));
          const k = z / v.z;
          return { z, x: mx - (mx - v.x) * k, y: my - (my - v.y) * k };
        });
      } else setV((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [setV]);

  const zoomBy = (d: number) =>
    setV((v) => {
      const r = boxRef.current!.getBoundingClientRect();
      const mx = r.width / 2;
      const my = r.height / 2;
      const z = clampZoom(v.z + d);
      const k = z / v.z;
      return { z, x: mx - (mx - v.x) * k, y: my - (my - v.y) * k };
    });

  /* ---------- keep focused items in view (never let the box scroll natively) ---------- */
  const reveal = (it: CanvasItem) => {
    const r = boxRef.current?.getBoundingClientRect();
    if (!r) return;
    setV((v) => {
      const l = it.x * v.z + v.x;
      const t = it.y * v.z + v.y;
      const rr = l + it.w * v.z;
      const bb = t + it.h * v.z;
      let { x, y } = v;
      if (l < 16) x += 16 - l;
      else if (rr > r.width - 16) x -= rr - (r.width - 16);
      if (t < 64) y += 64 - t;
      else if (bb > r.height - 96) y -= bb - (r.height - 96);
      return x === v.x && y === v.y ? v : { ...v, x, y };
    });
  };

  /* ---------- creating things ---------- */
  const add = (it: CanvasItem) => {
    update((c) => ({ ...c, items: [...c.items, it] }));
    setSel(it.id);
  };
  const place = (type: "note" | "text" | "shape", wx: number, wy: number) => {
    const base =
      type === "note" ? NOTE_SIZE : type === "text" ? TEXT_SIZE : SHAPE_SIZE;
    const it: CanvasItem = {
      id: uid(),
      type,
      x: snap(wx - base.w / 2),
      y: snap(wy - base.h / 2),
      w: base.w,
      h: base.h,
    };
    if (type === "note") Object.assign(it, { text: "", author, color: "tint" });
    if (type === "text") it.text = "";
    if (type === "shape") it.shape = shapeKind;
    add(it);
    setTool("select");
    if (type === "shape") focusItem(it.id);
    else setEditing(it.id);
  };
  const viewCentre = () => {
    const r = boxRef.current!.getBoundingClientRect();
    return toWorld(r.left + r.width / 2, r.top + r.height / 2);
  };
  const pinFile = (f: PickableFile) => {
    const p = viewCentre();
    add({
      id: uid(),
      type: "file",
      x: snap(p.x - FILE_SIZE.w / 2),
      y: snap(p.y - FILE_SIZE.h / 2),
      w: FILE_SIZE.w,
      h: FILE_SIZE.h,
      file_id: f.id,
      file_name: f.name,
      text: "Pinned file",
      author,
    });
    setFileOpen(false);
    setTool("select");
  };
  const connect = (from: string, to: string) => {
    if (canvasRef.current.lines.some((l) => l.from === from && l.to === to))
      return;
    const line: CanvasLine = { id: uid(), from, to };
    update((c) => ({ ...c, lines: [...c.lines, line] }));
    setSel(line.id);
  };

  const removeSelected = () => {
    if (!sel || !editable) return;
    const c = canvasRef.current;
    const item = c.items.find((i) => i.id === sel);
    if (item) {
      const lines = c.lines.filter((l) => l.from === sel || l.to === sel);
      update((x) => ({
        ...x,
        items: x.items.filter((i) => i.id !== sel),
        lines: x.lines.filter((l) => l.from !== sel && l.to !== sel),
      }));
      show({
        kind: "info",
        text: "Item deleted",
        action: {
          label: "Undo",
          onClick: () =>
            update((x) => ({
              ...x,
              items: [...x.items, item],
              lines: [
                ...x.lines,
                ...lines.filter((l) => !x.lines.some((o) => o.id === l.id)),
              ],
            })),
        },
      });
    } else {
      const line = c.lines.find((l) => l.id === sel);
      if (!line) return;
      update((x) => ({ ...x, lines: x.lines.filter((l) => l.id !== sel) }));
      show({
        kind: "info",
        text: "Arrow deleted",
        action: {
          label: "Undo",
          onClick: () => update((x) => ({ ...x, lines: [...x.lines, line] })),
        },
      });
    }
    setSel(null);
    setEditing(null);
    boxRef.current?.focus({ preventScroll: true });
  };

  /* ---------- pointer: pan, drag, resize, place, connect ---------- */
  const track = (move: (e: PointerEvent) => void, done?: () => void) => {
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      done?.();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };

  const startPan = (e: ReactPointerEvent) => {
    const sx = e.clientX;
    const sy = e.clientY;
    const o = viewRef.current;
    setPanning(true);
    track(
      (m) =>
        setV((v) => ({
          ...v,
          x: o.x + m.clientX - sx,
          y: o.y + m.clientY - sy,
        })),
      () => setPanning(false),
    );
  };

  const startDrag = (e: ReactPointerEvent, it: CanvasItem) => {
    const sx = e.clientX;
    const sy = e.clientY;
    const z = viewRef.current.z;
    let moved = false;
    track((m) => {
      if (!moved && Math.hypot(m.clientX - sx, m.clientY - sy) < 3) return;
      moved = true;
      patchItem(it.id, {
        x: snap(it.x + (m.clientX - sx) / z),
        y: snap(it.y + (m.clientY - sy) / z),
      });
    });
  };

  const startResize = (e: ReactPointerEvent, it: CanvasItem) => {
    e.stopPropagation();
    e.preventDefault();
    const sx = e.clientX;
    const sy = e.clientY;
    const z = viewRef.current.z;
    track((m) =>
      patchItem(it.id, {
        w: Math.max(MIN_SIZE.w, snap(it.w + (m.clientX - sx) / z)),
        h: Math.max(MIN_SIZE.h, snap(it.h + (m.clientY - sy) / z)),
      }),
    );
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (t.closest("[data-ui]")) return;
    if (e.button === 1 || (e.button === 0 && space)) {
      e.preventDefault();
      return startPan(e);
    }
    if (e.button !== 0) return;
    const itemEl = t.closest<HTMLElement>("[data-item]");
    const lineEl = t.closest<SVGElement>("[data-line]");
    const w = toWorld(e.clientX, e.clientY);

    if (itemEl) {
      const it = canvasRef.current.items.find(
        (i) => i.id === itemEl.dataset.item,
      );
      if (!it) return;
      if (tool === "line" && editable) {
        e.preventDefault();
        if (!lineFrom) setLineFrom(it.id);
        else if (lineFrom !== it.id) {
          connect(lineFrom, it.id);
          setLineFrom(null);
          setTool("select");
        }
        return;
      }
      if (editing && editing !== it.id) setEditing(null);
      setSel(it.id);
      if (editable && editing !== it.id) startDrag(e, it);
      return;
    }
    if (lineEl) {
      setSel(lineEl.dataset.line ?? null);
      setEditing(null);
      return;
    }
    // empty canvas
    setEditing(null);
    if (editable && (tool === "note" || tool === "text" || tool === "shape")) {
      e.preventDefault();
      place(tool, w.x, w.y);
      return;
    }
    if (tool === "line") setLineFrom(null);
    setSel(null);
    if (tool === "select") startPan(e);
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-item]");
    if (!el || !editable || (e.target as HTMLElement).closest("[data-ui]"))
      return;
    const it = canvasRef.current.items.find((i) => i.id === el.dataset.item);
    if (it && (it.type === "note" || it.type === "text")) setEditing(it.id);
  };

  /* ---------- keyboard ---------- */
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (t.closest("textarea,input,select,[role=dialog],dialog")) return;
    if (e.key === " " && !t.closest("button,a")) {
      e.preventDefault();
      setSpace(true);
      return;
    }
    if (e.key === "Escape") {
      if (menuOpen) return setMenuOpen(false);
      setLineFrom(null);
      setTool("select");
      setSel(null);
      return;
    }
    if (!editable || !sel || t.closest("button,a")) return;
    const it = canvasRef.current.items.find((i) => i.id === sel);
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      removeSelected();
    } else if (it && e.key.startsWith("Arrow")) {
      e.preventDefault();
      const step = e.shiftKey ? GRID * 4 : GRID;
      patchItem(it.id, {
        x:
          it.x +
          (e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0),
        y:
          it.y +
          (e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0),
      });
    } else if (
      it &&
      e.key === "Enter" &&
      (it.type === "note" || it.type === "text")
    ) {
      e.preventDefault();
      setEditing(it.id);
    }
  };
  useEffect(() => {
    const up = (e: KeyboardEvent) => e.key === " " && setSpace(false);
    const blur = () => setSpace(false);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  /* ---------- toolbar menu: close on outside click ---------- */
  useEffect(() => {
    if (!menuOpen) return;
    const away = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-plus-menu]"))
        setMenuOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [menuOpen]);

  const byId = new Map(canvas.items.map((i) => [i.id, i]));
  const hint = !editable
    ? null
    : lineFrom
      ? "Now click the item the arrow should point to"
      : tool === "line"
        ? "Click the item the arrow starts from"
        : (HINTS[tool] ?? null);
  const grid = 24 * view.z;

  return (
    <>
      <div
        ref={boxRef}
        tabIndex={-1}
        role="group"
        aria-label="Journal canvas"
        onPointerDown={onPointerDown}
        onDoubleClick={onDoubleClick}
        onKeyDown={onKeyDown}
        onScroll={(e) => {
          e.currentTarget.scrollTo(0, 0);
        }}
        style={{
          backgroundImage:
            "radial-gradient(circle, color-mix(in srgb, var(--accent-strong) 50%, transparent) 1.2px, transparent 1.7px)",
          backgroundSize: `${grid}px ${grid}px`,
          backgroundPosition: `${view.x}px ${view.y}px`,
        }}
        className={cx(
          "@container relative h-full min-h-[420px] select-none overflow-hidden rounded-[22px] border-[1.25px] border-line bg-surface outline-none touch-none",
          panning
            ? "cursor-grabbing"
            : space || tool === "select"
              ? "cursor-grab"
              : "cursor-crosshair",
        )}
      >
        <div
          style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})`,
            transformOrigin: "0 0",
          }}
          className="absolute left-0 top-0"
        >
          <svg
            width="1"
            height="1"
            className="pointer-events-none absolute left-0 top-0 overflow-visible"
            aria-hidden
          >
            <defs>
              <marker
                id="journal-arrow"
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="9"
                markerHeight="9"
                orient="auto-start-reverse"
              >
                <path
                  d="M1 1.5 L9 5 L1 8.5"
                  fill="none"
                  style={{ stroke: "var(--accent-strong)" }}
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </marker>
            </defs>
            {canvas.lines.map((l) => {
              const a = byId.get(l.from);
              const b = byId.get(l.to);
              if (!a || !b) return null;
              const p = edgePoint(a, b);
              const q = edgePoint(b, a);
              const on = sel === l.id;
              return (
                <g key={l.id}>
                  <line
                    x1={p.x}
                    y1={p.y}
                    x2={q.x}
                    y2={q.y}
                    markerEnd="url(#journal-arrow)"
                    strokeWidth={on ? 3 : 1.75}
                    strokeLinecap="round"
                    style={{ stroke: "var(--accent-strong)" }}
                  />
                  <line
                    data-line={l.id}
                    tabIndex={0}
                    role="button"
                    aria-label="Arrow between items"
                    onFocus={() => setSel(l.id)}
                    x1={p.x}
                    y1={p.y}
                    x2={q.x}
                    y2={q.y}
                    stroke="transparent"
                    strokeWidth={16}
                    className="outline-none"
                    style={{ pointerEvents: "stroke" }}
                  />
                </g>
              );
            })}
          </svg>

          {canvas.items.map((it) => (
            <ItemView
              key={it.id}
              it={it}
              selected={sel === it.id}
              editing={editing === it.id}
              linkSource={lineFrom === it.id}
              editable={editable}
              onFocus={() => {
                setSel(it.id);
                reveal(it);
              }}
              onText={(text) => patchItem(it.id, { text })}
              onStopEditing={() => setEditing(null)}
              onDoneEditing={() => {
                setEditing(null);
                focusItem(it.id);
              }}
              onResizeStart={(e) => startResize(e, it)}
            />
          ))}
        </div>

        {canvas.items.length === 0 ? (
          <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[13px] text-muted">
            {editable
              ? "This entry is empty. Pick Note in the toolbar, then click the canvas."
              : "This entry is empty."}
          </p>
        ) : null}

        {hint ? (
          <p
            role="status"
            className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full border-[1.25px] border-line bg-surface px-4 py-1.5 text-[12px] font-medium text-ink"
          >
            {hint}
          </p>
        ) : null}

        {/* bottom toolbar */}
        {editable ? (
          <div
            data-ui
            role="toolbar"
            aria-label="Canvas tools"
            className="absolute bottom-6 left-6 flex items-center @[920px]:left-1/2 @[920px]:-translate-x-1/2 gap-1 rounded-full border-[1.25px] border-line bg-surface p-1.5 shadow-pop"
          >
            {TOOLS.map((t) => (
              <button
                key={t.tool}
                type="button"
                aria-pressed={tool === t.tool}
                onClick={() => {
                  setTool(t.tool);
                  setLineFrom(null);
                  setMenuOpen(false);
                }}
                className={cx(
                  "inline-flex h-10 min-w-[56px] items-center justify-center gap-1.5 rounded-full border-[1.25px] px-4 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-accent-strong",
                  tool === t.tool
                    ? "border-accent-line bg-primary-grad font-bold text-ink"
                    : "border-transparent font-medium text-ink hover:bg-tint-2",
                )}
              >
                {t.tool === "select" ? (
                  <MousePointer2 className="size-3.5" aria-hidden />
                ) : null}
                {t.label}
              </button>
            ))}
            <div data-plus-menu className="relative">
              <button
                type="button"
                aria-label="More: pin a file or pick a shape"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                className="inline-flex h-10 min-w-[48px] items-center justify-center rounded-full text-ink hover:bg-tint-2 focus-visible:outline-2 focus-visible:outline-accent-strong"
              >
                <Plus className="size-4" aria-hidden />
              </button>
              {menuOpen ? (
                <div
                  role="menu"
                  aria-label="Add to canvas"
                  className="absolute bottom-full right-0 z-30 mb-3 w-[220px] rounded-[18px] border-[1.25px] border-line bg-surface p-1.5 shadow-pop"
                >
                  {[
                    {
                      label: "Pin a file",
                      hint: "From your resources",
                      run: () => setFileOpen(true),
                    },
                    {
                      label: "Rectangle",
                      hint: "Outline shape",
                      run: () => (setShapeKind("rect"), setTool("shape")),
                    },
                    {
                      label: "Ellipse",
                      hint: "Outline shape",
                      run: () => (setShapeKind("ellipse"), setTool("shape")),
                    },
                  ].map((m) => (
                    <button
                      key={m.label}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        m.run();
                      }}
                      className="flex min-h-[44px] w-full flex-col justify-center rounded-[14px] px-3 text-left text-[13px] hover:bg-tint-2 focus-visible:bg-tint focus-visible:outline-none"
                    >
                      <span className="font-bold text-ink">{m.label}</span>
                      <span className="text-[12px] text-muted">{m.hint}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* zoom */}
        <div
          data-ui
          role="group"
          aria-label="Zoom"
          className="absolute bottom-6 right-6 flex items-center rounded-full border-[1.25px] border-line bg-surface p-1 shadow-pop"
        >
          <button
            type="button"
            aria-label="Zoom out"
            disabled={view.z <= 0.5}
            onClick={() => zoomBy(-0.1)}
            className="inline-flex h-10 w-11 items-center justify-center rounded-full hover:bg-tint-2 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent-strong"
          >
            <Minus className="size-3.5" aria-hidden />
          </button>
          <output
            aria-live="polite"
            className="min-w-[48px] text-center text-[12px] font-bold text-ink"
          >
            {Math.round(view.z * 100)}%
          </output>
          <button
            type="button"
            aria-label="Zoom in"
            disabled={view.z >= 2}
            onClick={() => zoomBy(0.1)}
            className="inline-flex h-10 w-11 items-center justify-center rounded-full hover:bg-tint-2 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-accent-strong"
          >
            <Plus className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
      <FilePicker
        open={fileOpen}
        onClose={() => setFileOpen(false)}
        files={files}
        onPick={pinFile}
      />
    </>
  );
}

/* ------------------------------------------------------------------ one item */
function ItemView({
  it,
  selected,
  editing,
  linkSource,
  editable,
  onFocus,
  onText,
  onDoneEditing,
  onStopEditing,
  onResizeStart,
}: {
  it: CanvasItem;
  selected: boolean;
  editing: boolean;
  linkSource: boolean;
  editable: boolean;
  onFocus: () => void;
  onText: (t: string) => void;
  onDoneEditing: () => void;
  onStopEditing: () => void;
  onResizeStart: (e: ReactPointerEvent) => void;
}) {
  const label =
    it.type === "file"
      ? `File ${it.file_name ?? ""}`
      : it.type === "shape"
        ? it.shape === "ellipse"
          ? "Ellipse"
          : "Rectangle"
        : `${it.type === "note" ? "Note" : "Text"}: ${it.text || "empty"}`;

  const edit = editing ? (
    <div className="grid h-full w-full place-items-center px-4 py-2">
      <div className="grid w-full">
        <div
          aria-hidden
          className="invisible col-start-1 row-start-1 whitespace-pre-wrap break-words text-center text-[14px] leading-5"
        >
          {(it.text ?? "") + "​"}
        </div>
        <textarea
          data-ui
          autoFocus
          rows={1}
          maxLength={2000}
          aria-label={it.type === "note" ? "Note text" : "Text"}
          value={it.text ?? ""}
          placeholder={it.type === "note" ? "Type a note" : "Tap to add text…"}
          onChange={(e) => onText(e.target.value)}
          onBlur={() => onStopEditing()}
          onFocus={(e) =>
            e.currentTarget.setSelectionRange(
              e.currentTarget.value.length,
              e.currentTarget.value.length,
            )
          }
          onKeyDown={(e) => {
            if (
              e.key === "Escape" ||
              (e.key === "Enter" &&
                (e.metaKey || e.ctrlKey || it.type === "text"))
            ) {
              e.preventDefault();
              e.stopPropagation();
              onDoneEditing();
            }
          }}
          className="col-start-1 row-start-1 w-full resize-none overflow-hidden bg-transparent text-center text-[14px] leading-5 text-ink outline-none placeholder:text-muted select-text"
        />
      </div>
    </div>
  ) : null;

  const body = (() => {
    if (it.type === "file")
      return (
        <div className="flex h-full items-center gap-3 px-4">
          <span
            aria-hidden
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-line bg-tint text-accent-ink"
          >
            <FileText className="size-5" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-bold text-ink">
              {it.file_name || "File"}
            </span>
            <span className="block truncate text-[12px] text-muted">
              {it.text || "Pinned file"}
            </span>
          </span>
          {it.file_id ? (
            <Link
              data-ui
              href={`/resources?open=${it.file_id}`}
              aria-label={`Open ${it.file_name ?? "file"} in resources`}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-tint-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-accent-strong"
            >
              <ExternalLink className="size-4" aria-hidden />
            </Link>
          ) : null}
        </div>
      );
    if (it.type === "shape") return null;
    if (editing) return edit;
    const empty = !it.text;
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden px-4 py-2 text-center">
        <span
          className={cx(
            "whitespace-pre-wrap break-words text-[14px] leading-5",
            empty ? "text-muted" : "text-ink",
          )}
        >
          {empty
            ? it.type === "text"
              ? "Tap to add text…"
              : editable
                ? "Double-click to write"
                : ""
            : it.text}
        </span>
      </div>
    );
  })();

  const shape =
    it.type === "note"
      ? cx(
          "rounded-[28px] border-[1.25px]",
          it.color === "accent"
            ? "border-accent-line bg-accent"
            : it.color === "plain"
              ? "border-line bg-surface"
              : "border-line bg-tint",
        )
      : it.type === "text"
        ? "rounded-full border-[1.25px] border-line bg-surface"
        : it.type === "shape"
          ? cx(
              "border-2 border-accent-strong bg-transparent",
              it.shape === "ellipse" ? "rounded-[50%]" : "rounded-[14px]",
            )
          : "rounded-[28px] border-[1.25px] border-line bg-surface";

  return (
    <div
      data-item={it.id}
      tabIndex={0}
      role="button"
      aria-label={label}
      aria-pressed={selected}
      onFocus={onFocus}
      style={{ left: it.x, top: it.y, width: it.w, height: it.h }}
      className={cx(
        "absolute outline-none",
        shape,
        editable ? "cursor-grab" : "cursor-default",
        selected && "outline-2 outline-offset-[3px] outline-accent-strong",
        linkSource &&
          "outline-2 outline-offset-[3px] outline-dashed outline-accent-strong",
        "focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent-strong",
      )}
    >
      {body}
      {it.type === "note" && it.author ? (
        <span className="pointer-events-none absolute left-1/2 top-full mt-2 inline-flex h-6 -translate-x-1/2 items-center whitespace-nowrap rounded-full border border-accent-line bg-accent px-3 text-[11px] font-bold text-ink">
          {it.author}
        </span>
      ) : null}
      {selected && editable ? (
        <span
          data-ui
          aria-hidden
          onPointerDown={onResizeStart}
          className="absolute -bottom-[7px] -right-[7px] size-[14px] cursor-nwse-resize rounded-[4px] border-2 border-accent-strong bg-surface before:absolute before:-inset-2 before:content-['']"
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ pick a file */
function FilePicker({
  open,
  onClose,
  files,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  files: PickableFile[];
  onPick: (f: PickableFile) => void;
}) {
  const [q, setQ] = useState("");
  const list = files
    .filter((f) => f.name.toLowerCase().includes(q.trim().toLowerCase()))
    .slice(0, 60);
  return (
    <Modal open={open} onClose={onClose} title="Pin a file" width={540}>
      {files.length === 0 ? (
        <div className="flex flex-col items-start gap-3 pb-4">
          <p className="text-[13px] text-muted">
            You have no files yet. Add one in Resources, then pin it here.
          </p>
          <ButtonLink href="/resources/new" variant="primary">
            Add a resource
          </ButtonLink>
        </div>
      ) : (
        <div data-ui className="flex flex-col gap-3 pb-2">
          <label className="relative block">
            <span className="sr-only">Search files</span>
            <Search
              className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search your files"
              className="h-11 w-full rounded-full border-[1.25px] border-line bg-surface pl-10 pr-4 text-[14px] text-ink outline-none placeholder:text-muted focus-visible:border-accent-strong"
            />
          </label>
          <div className="flex flex-col gap-2">
            {list.length === 0 ? (
              <p className="py-3 text-[13px] text-muted">
                No file matches &quot;{q}&quot;.
              </p>
            ) : null}
            {list.map((f) => (
              <Row
                key={f.id}
                icon={FileText}
                title={f.name}
                meta={
                  f.kind === "link"
                    ? "Link"
                    : f.kind === "note"
                      ? "Note"
                      : "File"
                }
                onClick={() => onPick(f)}
              />
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}
