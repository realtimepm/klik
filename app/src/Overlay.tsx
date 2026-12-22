import { useCallback, useEffect, useLayoutEffect, useReducer, useRef } from "react";
import {
  close,
  closeToGallery,
  closeToStudio,
  hotkeyLabel,
  inTauri,
  loadShot,
  longFinish,
  longFrame,
  longStart,
  longStep,
  loadBehind,
  getPaste,
  pasteAvailable,
  onCaptured,
  onEscape,
  onLongProgress,
  saveCopy,
  showOverlay,
  type Shot,
} from "./bridge";
import { CALLOUT, DIM, TEXT, TEXT_FONT, calloutLayout, cropImage, hitShape, moveShape, renumber, resizeImage, resizeText, shapeFrame, textInk, textLayout, exportRgba, normRect, render, renderBoard, type Edge, type Pt, type Rect, type Shape, type Tool } from "./draw";
import { Icon } from "./icons";
import { t } from "./i18n";
import { VERSION } from "./version";
import { STUDIO } from "./flags";
import { GalleryPanel, PANEL_W } from "./GalleryPanel";

/** `long`: the wheel is making a long screenshot of the selected area. */
type Mode = "idle" | "select" | "edit" | "long";

// RTPM brand system colours (1.1, Henning 2026.11.28): Ink Navy, red, Primary
// Indigo, green, gold. Navy replaced black.
const COLORS = ["#070474", "#E63946", "#0D08D2", "#28A745", "#FFCC00"];
const DEFAULT_COLORS: Record<Tool, string> = {
  highlight: "#FFCC00",
  pen: "#E63946",
  line: "#E63946",
  arrow: "#0D08D2",
  plainArrow: "#0D08D2",
  callout: "#0D08D2",
  text: "#070474",
};
/** How long Done reads "Copied" after a save, ms. */
const FLASH_MS = 1400;
/** One Undo step: the markings and the frame, so a crop can be undone too. */
type Past = { shapes: Shape[]; sel: Rect | null; board: Board | null };
const remember = (s: { past: Past[]; shapes: Shape[]; sel: Rect | null; board: Board | null }) =>
  s.past.push({ shapes: s.shapes, sel: s.sel, board: s.board });

/**
 * A whiteboard (1.3.1): the frame is larger than the screenshot and is shown
 * zoomed out. `v` image pixels per CSS pixel now, `ds` the same before zooming
 * out (markings are drawn at that scale), `X`, `Y` where the image's 0,0 sits
 * in the window, CSS pixels.
 */
type Board = { ds: number; v: number; X: number; Y: number };
/** Room each press of W adds on every side, as a share of the frame. */
const BOARD_STEP = 0.2;
/** The largest whiteboard: every change copies and saves all of it. */
const BOARD_MAX = { side: 12000, area: 40e6 };
/** This close to the window's edge, a dragged whiteboard edge keeps growing. CSS pixels. */
const GROW_ZONE = 14;
/** `next`, unless it is over the limit and larger than `prev`. */
const capBoard = (next: Rect, prev: Rect): Rect => {
  const over = Math.max(next.w, next.h) > BOARD_MAX.side || next.w * next.h > BOARD_MAX.area;
  return over && next.w * next.h > prev.w * prev.h ? prev : next;
};

/** Crop handles on the frame: corners and middles of each edge. */
const HANDLES = ["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const;
type Handle = (typeof HANDLES)[number];
const CURSOR: Record<Handle, string> = { nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize", n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize" };
/** Smallest frame a crop leaves, image pixels. */
const MIN_CROP = 16;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
/** Whether a marking being drawn has moved more than `tol` from where it started. */
const moved = (d: Shape, tol: number): boolean => {
  if ("pts" in d) return d.pts.some((q) => Math.hypot(q.x - d.pts[0].x, q.y - d.pts[0].y) > tol);
  if ("b" in d) return Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y) > tol;
  return false;
};

/** The screenshot as the bottom layer of a whiteboard, where it was framed. */
const baseShape = (src: ImageBitmap, sel: Rect): Shape => ({ kind: "image", base: true, color: "#15162b", a: { x: sel.x, y: sel.y }, w: sel.w, h: sel.h, src, crop: sel });
/** Half the toolbar's width plus a margin: it never runs off the screen. CSS pixels. */
const BAR_HALF = 384;

const TOOLS: { id: Tool; key: string; label: string }[] = [
  { id: "highlight", key: "M", label: t.highlight },
  { id: "arrow", key: "A", label: t.arrow },
  { id: "plainArrow", key: "I", label: t.plainArrow },
  { id: "callout", key: "K", label: t.callout },
  { id: "pen", key: "P", label: t.pen },
  { id: "line", key: "L", label: t.line },
  { id: "text", key: "T", label: t.textBox },
];

export function Overlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shot = useRef<Shot | null>(null);
  const st = useRef({
    mode: "idle" as Mode,
    sel: null as Rect | null,
    shapes: [] as Shape[],
    draft: null as Shape | null,
    start: null as Pt | null,
    tool: "highlight" as Tool,
    colors: { ...DEFAULT_COLORS },
    busy: false,
    toast: "",
    /** Index of the comment being typed, or null. */
    editing: null as number | null,
    /** Clipboard state shown in the toolbar. */
    status: "" as "" | "saving" | "saved" | "error",
    /** A screenshot reopened from Studio: the wheel does not start a long one. */
    reopened: false,
    /** The capture is a long screenshot, taller than the screen: the page scrolls. */
    tall: false,
    /** Height of the long screenshot so far, image pixels. */
    longH: 0,
    /** Wheel movement not yet turned into notches. */
    wheelAcc: 0,
    /** The marking picked with a click: drag moves it, Del or its x deletes it. */
    picked: null as number | null,
    /** A picked marking being dragged. */
    drag: null as { i: number; from: Pt; orig: Shape; moved: boolean } | null,
    /** Earlier markings and frames, for Undo. */
    past: [] as Past[],
    /** The scroll watermark is gone: a tool, a crop or a marking came first. */
    hintGone: false,
    /** A reopened screenshot: crops stay inside the saved image. */
    bounds: null as Rect | null,
    /** A crop handle being dragged. */
    crop: null as { h: Handle; from: Pt; orig: Rect; moved: boolean; at: Pt } | null,
    /** The corner of a picked text box being dragged to resize it. */
    resize: null as { i: number; from: Pt; orig: Shape; moved: boolean } | null,
    /** Ctrl+V has an image to paste: the frame says so. */
    canPaste: false,
    /** One end of a picked arrow being dragged: `b` the tip, `a` the start. */
    end: null as { i: number; which: "a" | "b"; from: Pt; orig: Shape; moved: boolean } | null,
    /** A press on a pasted image that is not picked: a click picks it, a drag draws on it. */
    pickOnClick: null as number | null,
    /** The pasted image whose edges are being cropped (after a double-click). */
    imgCrop: null as number | null,
    /** An edge of that image being dragged. */
    icrop: null as { h: Edge; from: Pt; orig: Shape; moved: boolean } | null,
    board: null as Board | null,
    /** A saved screenshot larger than the screen, reopened zoomed out as a whiteboard. */
    whole: false,
    /** Your screenshots are open beside the image. */
    panel: false,
    /** The file name this capture is saved as, once known. */
    file: "",
    /** Done reads "Copied" until this time, so people see it is already on the clipboard. */
    flashUntil: 0,
  });
  const flashTimer = useRef<number | undefined>(undefined);
  const growTimer = useRef<number | undefined>(undefined);
  /** The area as it is now, while a long screenshot runs. */
  const live = useRef<ImageBitmap | null>(null);
  /**
   * In tall mode: the screen behind the long image, drawn under the navy dim
   * so the surroundings look as after a capture, not solid Ink.
   */
  const behind = useRef<ImageBitmap | null>(null);
  const behindRef = useRef<HTMLCanvasElement>(null);
  const behindDrawn = useRef<ImageBitmap | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<number | undefined>(undefined);
  const saveSeq = useRef(0);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const hotkey = useRef<string | null>(null);
  const frame = useRef(0);

  /**
   * Image pixels per CSS pixel. In tall mode the image is shown at the scale it
   * was taken at, so this is known before the browser lays the page out; a
   * freshly reopened long screenshot would otherwise measure the old size.
   */
  const k = () => {
    const c = canvasRef.current;
    if (!c || !shot.current) return 1;
    if (st.current.board) return st.current.board.v;
    if (st.current.tall) return window.devicePixelRatio || 1;
    return shot.current.w / c.getBoundingClientRect().width;
  };

  /** The scale markings are drawn at: as `k`, but unchanged when a whiteboard zooms out. */
  const ds = () => st.current.board?.ds ?? k();

  /** Shows all of the whiteboard: zoomed out as needed, never in, clear of the toolbar and panel. */
  const fitBoard = () => {
    const s = st.current;
    if (!s.board || !s.sel) return;
    const l = 72;
    const top = 56;
    const aw = Math.max(200, window.innerWidth - 2 * l - (s.panel ? PANEL_W : 0));
    const ah = Math.max(150, window.innerHeight - top - 100);
    const v = Math.max(s.board.ds, s.sel.w / aw, s.sel.h / ah);
    s.board = {
      ds: s.board.ds,
      v,
      X: l + (aw - s.sel.w / v) / 2 - s.sel.x / v,
      Y: top + (ah - s.sel.h / v) / 2 - s.sel.y / v,
    };
  };

  const paint = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const c = canvasRef.current;
      const s = st.current;
      if (!c || !shot.current) return;
      const shapes = s.draft ? [...s.shapes, s.draft] : s.shapes;
      // A whiteboard is drawn at the window's size, everything else at the image's.
      const dpr = window.devicePixelRatio || 1;
      const W = s.board ? Math.round(window.innerWidth * dpr) : shot.current.w;
      const H = s.board ? Math.round(window.innerHeight * dpr) : shot.current.h;
      if (c.width !== W || c.height !== H) {
        c.width = W;
        c.height = H;
      }
      if (s.board && s.sel) {
        const b = s.board;
        const back = behind.current ?? (s.whole ? null : shot.current.bitmap);
        renderBoard(c.getContext("2d")!, back, s.sel, shapes, b.ds, { z: dpr / b.v, x: b.X * dpr, y: b.Y * dpr }, s.editing, s.picked, t.writeText);
        return;
      }
      render(c.getContext("2d")!, shot.current.bitmap, s.sel, shapes, k(), s.editing, s.mode === "long" ? live.current : null, s.mode === "select" ? DIM.picking : DIM.framed, s.picked, t.writeText);
    });
  }, []);

  // Tall mode: draw the screen behind the long image once, under the same
  // RTPM Navy as around a framed area. Without it the stage shows Ink.
  useLayoutEffect(() => {
    const c = behindRef.current;
    const b = behind.current;
    if (!c || !b || (behindDrawn.current === b && c.width === b.width)) return;
    c.width = b.width;
    c.height = b.height;
    const g = c.getContext("2d")!;
    g.drawImage(b, 0, 0);
    g.fillStyle = `rgba(7, 4, 116, ${DIM.framed})`; // RTPM Navy #070474
    g.fillRect(0, 0, b.width, b.height);
    behindDrawn.current = b;
  });

  // A new capture arrives: draw it first, then show the window.
  useEffect(
    () =>
      onCaptured(async (pre) => {
        const next = await loadShot();
        hotkey.current = await hotkeyLabel();
        shot.current?.bitmap.close();
        shot.current = next;
        const c = canvasRef.current!;
        c.width = next.w;
        c.height = next.h;
        // A screenshot reopened from the gallery arrives already selected, ready
        // to mark. One larger than the screen opens as is, in tall mode.
        const sel = pre ? { x: pre[0], y: pre[1], w: pre[2], h: pre[3] } : null;
        const large = pre?.[4] === 1;
        // Larger than the screen: a long screenshot scrolls, as after it was
        // taken; anything broader (a saved whiteboard) opens zoomed out.
        const whole = large && next.h < 1.5 * next.w;
        const tall = large && !whole;
        window.clearInterval(growTimer.current);
        live.current?.close();
        live.current = null;
        behind.current?.close();
        behind.current = large ? ((await loadBehind())?.bitmap ?? null) : null;
        Object.assign(st.current, {
          mode: sel ? "edit" : "select",
          sel,
          shapes: whole ? [baseShape(next.bitmap, sel!)] : [],
          board: whole ? { ds: window.devicePixelRatio || 1, v: 1, X: 0, Y: 0 } : null,
          whole,
          panel: false,
          file: "",
          draft: null,
          start: null,
          busy: false,
          toast: "",
          status: "",
          editing: null,
          reopened: !!sel,
          picked: null,
          drag: null,
          past: [],
          tall,
          longH: 0,
          wheelAcc: 0,
          hintGone: false,
          crop: null,
          resize: null,
          flashUntil: 0,
          bounds: sel,
          canPaste: false,
          imgCrop: null,
          icrop: null,
        });
        void pasteAvailable().then((v) => {
          st.current.canPaste = v;
          rerender();
        });
        if (whole) {
          fitBoard();
          paint();
        } else render(c.getContext("2d")!, next.bitmap, sel, [], k(), null, null, sel ? DIM.framed : DIM.picking);
        rerender();
        // The toolbar sits under the image; place it again once laid out.
        if (tall) requestAnimationFrame(() => rerender());
        await showOverlay();
      }),
    [],
  );

  // The window can get its size after the capture arrives: fit the whiteboard again.
  useEffect(() => {
    const onResize = () => {
      if (!st.current.board) return;
      fitBoard();
      paint();
      rerender();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [paint]);

  /** A point in the window (CSS pixels) as image pixels. */
  const toImg = (e: { clientX: number; clientY: number }): Pt => {
    const kk = k();
    const b = st.current.board;
    const o = b ? { left: b.X, top: b.Y } : canvasRef.current!.getBoundingClientRect();
    return { x: (e.clientX - o.left) * kk, y: (e.clientY - o.top) * kk };
  };

  /** Save + copy what is on screen now. Only the newest save counts. */
  const saveNow = useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    saveTimer.current = undefined;
    const s = st.current;
    if (!s.sel || !shot.current) return;
    const my = ++saveSeq.current;
    const png = exportRgba(s.board ? null : shot.current.bitmap, s.sel, s.shapes, ds());
    s.status = "saving";
    rerender();
    saving.current = saving.current
      .then(() => saveCopy(png))
      .then(
        (path) => {
          if (my !== saveSeq.current) return;
          s.file = path.split(/[\\/]/).pop() ?? "";
          s.status = "saved";
          s.flashUntil = Date.now() + FLASH_MS;
          window.clearTimeout(flashTimer.current);
          flashTimer.current = window.setTimeout(rerender, FLASH_MS + 20);
        },
        () => (s.status = "error"),
      )
      .then(rerender);
    await saving.current;
  }, []);

  /** Debounced: lets quick strokes in a row cost only one save. */
  const scheduleSave = useCallback(
    (delay = 150) => {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(saveNow, delay);
    },
    [saveNow],
  );

  /** Finish typing a comment or text box. An empty one is removed. */
  const commitText = useCallback(() => {
    const s = st.current;
    if (s.editing === null) return;
    const sh = s.shapes[s.editing];
    if (sh?.kind === "callout" || sh?.kind === "text") {
      const text = sh.kind === "text" ? sh.text.replace(/\s+$/, "") : sh.text.trim();
      s.shapes = text
        ? s.shapes.map((x, i) => (i === s.editing ? { ...sh, text } : x))
        : s.shapes.filter((_, i) => i !== s.editing);
    }
    s.editing = null;
    paint();
    rerender();
    scheduleSave();
  }, [paint, scheduleSave]);

  /**
   * Esc / Enter / Færdig: everything is already copied; make sure the last
   * change is too, then close. With `studio`, the saved file also becomes a
   * slide in Klik Studio, which opens.
   */
  const finish = useCallback(
    async (studio: boolean) => {
      const s = st.current;
      if (s.busy || !s.sel || !shot.current) return;
      if (s.editing !== null) commitText();
      s.busy = true;
      if (saveTimer.current !== undefined) await saveNow();
      await saving.current;
      s.mode = "idle";
      s.toast = studio ? t.toastStudio : t.toast;
      rerender();
      await (studio ? closeToStudio() : close(false));
      s.busy = false;
    },
    [saveNow, commitText],
  );
  const done = useCallback(() => finish(false), [finish]);
  const toStudio = useCallback(() => finish(true), [finish]);
  /** "Open the gallery" in the panel: the image is saved, so close and show the gallery. */
  const toGallery = useCallback(async () => {
    const s = st.current;
    if (s.busy || !s.sel || !shot.current) return;
    if (s.editing !== null) commitText();
    s.busy = true;
    if (saveTimer.current !== undefined) await saveNow();
    await saving.current;
    s.mode = "idle";
    rerender();
    await closeToGallery();
    s.busy = false;
  }, [saveNow, commitText]);

  /**
   * Ends a long screenshot. The tall image replaces the capture and is copied
   * and saved at once. `save` then closes, as Esc does on a normal capture;
   * `edit` keeps the editor open to draw on it; `studio` sends it to Studio.
   */
  const finishLong = useCallback(
    async (next: "save" | "edit" | "studio") => {
      const s = st.current;
      if (s.mode !== "long" || s.busy) return;
      s.busy = true;
      let tall: Shot;
      try {
        tall = await longFinish();
      } catch (e) {
        console.error("klik: long screenshot failed", e);
        Object.assign(s, { mode: "edit", busy: false });
        paint();
        rerender();
        return;
      }
      live.current?.close();
      live.current = null;
      // The frozen screen stays behind the long image, under the navy dim.
      behind.current?.close();
      behind.current = shot.current?.bitmap ?? null;
      shot.current = tall;
      const c = canvasRef.current!;
      c.width = tall.w;
      c.height = tall.h;
      Object.assign(s, { mode: "edit", tall: true, sel: { x: 0, y: 0, w: tall.w, h: tall.h }, shapes: [], draft: null, busy: false, past: [] });
      rerender();
      requestAnimationFrame(() => rerender());
      paint();
      scheduleSave(0);
      if (next === "save") await done();
      else if (next === "studio") await toStudio();
    },
    [paint, scheduleSave, done, toStudio],
  );

  /** The first wheel notch on a selected area starts a long screenshot. */
  const startLong = useCallback(
    async (notches: number) => {
      const s = st.current;
      if (!s.sel) return;
      s.busy = true;
      try {
        await longStart(s.sel);
      } catch (e) {
        console.error("klik: long screenshot could not start", e);
        s.busy = false;
        return;
      }
      Object.assign(s, { mode: "long", longH: Math.round(s.sel.h), busy: false });
      paint();
      rerender();
      longStep(notches);
    },
    [paint],
  );

  const onWheel = (e: React.WheelEvent) => {
    const s = st.current;
    if (s.busy || s.tall || s.reopened || e.deltaY <= 0) return; // down only
    const canStart = s.mode === "edit" && !s.shapes.length && s.editing === null && !s.draft;
    if (s.mode !== "long" && !canStart) return;
    s.wheelAcc += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 800 : e.deltaY;
    const n = Math.floor(s.wheelAcc / 100);
    if (n < 1) return;
    s.wheelAcc -= n * 100;
    if (s.mode === "long") longStep(n);
    else startLong(n);
  };

  // The long screenshot grew: show the area as it is now.
  useEffect(
    () =>
      onLongProgress(async (height) => {
        const s = st.current;
        if (s.mode !== "long") return;
        s.longH = height;
        const f = await longFrame().catch(() => null);
        if (!f) return;
        if (st.current.mode !== "long") return f.bitmap.close();
        live.current?.close();
        live.current = f.bitmap;
        paint();
        rerender();
      }),
    [paint],
  );

  /** Kassér: close and delete the file saved for this capture. */
  const abort = useCallback(async () => {
    window.clearTimeout(saveTimer.current);
    saveSeq.current++;
    await saving.current;
    st.current.mode = "idle";
    rerender();
    await close(true);
  }, []);

  const backToSelect = () => {
    if (st.current.tall || st.current.whole) return; // the saved image is the capture now
    Object.assign(st.current, { board: null, panel: false, mode: "select", sel: null, shapes: [], draft: null, start: null, picked: null, drag: null, past: [] });
    paint();
    rerender();
  };

  const onDown = (e: React.PointerEvent) => {
    const s = st.current;
    // A click ends a long screenshot and opens it to draw on.
    if (s.mode === "long") return void finishLong("edit");
    if (e.button === 2) return backToSelect();
    if (e.button !== 0) return;
    const p = toImg(e);
    canvasRef.current!.setPointerCapture(e.pointerId);
    if (s.mode === "select") {
      s.start = p;
      s.sel = null;
    } else if (s.mode === "edit") {
      // A click while typing a comment just finishes the comment.
      if (s.editing !== null) {
        commitText();
        return;
      }
      // A press on a marking picks it; dragging moves it.
      const hit = hitShape(s.shapes, p, ds());
      if (s.imgCrop !== null && hit !== s.imgCrop) s.imgCrop = null;
      // A pasted image is a large target: pressing on it draws with the tool,
      // so arrows and marks can go on top of it. A click without a drag picks
      // it; once picked, a drag moves it.
      const onImage = hit >= 0 && s.shapes[hit].kind === "image" && s.picked !== hit;
      s.pickOnClick = onImage ? hit : null;
      if (hit >= 0 && !onImage) {
        s.picked = hit;
        s.drag = { i: hit, from: p, orig: s.shapes[hit], moved: false };
        paint();
        rerender();
        return;
      }
      s.picked = null;
      const color = s.colors[s.tool];
      if (s.tool === "highlight" || s.tool === "pen") s.draft = { kind: s.tool, color, pts: [p] };
      else if (s.tool === "line") s.draft = { kind: "line", color, a: p, b: p };
      else if (s.tool === "plainArrow") s.draft = { kind: "plainArrow", color, a: p, b: p };
      else if (s.tool === "callout") s.draft = { kind: "callout", color, a: p, b: p, text: "" };
      else if (s.tool === "text") s.draft = { kind: "text", color, a: p, size: TEXT.size * ds(), text: "" };
      else {
        const n = s.shapes.filter((x) => x.kind === "arrow").length + 1;
        s.draft = { kind: "arrow", color, a: p, b: p, n };
      }
    }
    paint();
  };

  const onMove = (e: React.PointerEvent) => {
    const s = st.current;
    if (s.mode === "select" && s.start) {
      s.sel = normRect(s.start, toImg(e));
      paint();
      rerender();
    } else if (s.mode === "edit" && s.resize) {
      const r = s.resize;
      const dx = toImg(e).x - r.from.x;
      if (!r.moved && Math.abs(dx) < 2 * k()) return;
      if (!r.moved) remember(s);
      r.moved = true;
      const o = r.orig;
      const next = o.kind === "text" ? resizeText(o, dx, ds()) : o.kind === "image" ? resizeImage(o, dx, ds()) : o;
      s.shapes = s.shapes.map((x, i) => (i === r.i ? next : x));
      paint();
      rerender();
    } else if (s.mode === "edit" && s.drag) {
      const p = toImg(e);
      const d = s.drag;
      const dx = p.x - d.from.x;
      const dy = p.y - d.from.y;
      if (!d.moved && Math.hypot(dx, dy) < 3 * k()) return;
      if (!d.moved) remember(s);
      d.moved = true;
      s.shapes = s.shapes.map((x, i) => (i === d.i ? moveShape(d.orig, dx, dy) : x));
      paint();
    } else if (s.mode === "edit" && !s.draft) {
      // Show that a marking under the pointer can be moved.
      const over = hitShape(s.shapes, toImg(e), ds()) >= 0;
      canvasRef.current!.style.cursor = over ? "move" : "";
    } else if (s.mode === "edit" && s.draft) {
      const p = toImg(e);
      const d = s.draft;
      if (d.kind === "highlight" || d.kind === "pen") {
        // Shift = straight stroke
        if (e.shiftKey) d.pts = [d.pts[0], p];
        else d.pts.push(p);
      } else if (d.kind === "line" || d.kind === "arrow" || d.kind === "plainArrow" || d.kind === "callout") d.b = p;
      paint();
    }
  };

  const onUp = (e: React.PointerEvent) => {
    const s = st.current;
    if (s.mode === "select" && s.start) {
      const end = toImg(e);
      const r = normRect(s.start, end);
      // A click without a drag takes the whole screen.
      s.sel = r.w < 6 * k() || r.h < 6 * k() ? { x: 0, y: 0, w: shot.current!.w, h: shot.current!.h } : r;
      s.start = null;
      s.mode = "edit";
      scheduleSave(0); // the area is on the clipboard as soon as it is framed
    } else if (s.mode === "edit" && s.resize) {
      if (s.resize.moved) scheduleSave();
      s.resize = null;
    } else if (s.mode === "edit" && s.drag) {
      if (s.drag.moved) scheduleSave();
      s.drag = null;
    } else if (s.mode === "edit" && s.draft && s.pickOnClick !== null && s.draft.kind !== "text" && !moved(s.draft, 3 * k())) {
      // A click on a pasted image: pick it instead of drawing.
      s.picked = s.pickOnClick;
      s.pickOnClick = null;
      s.draft = null;
    } else if (s.mode === "edit" && s.draft) {
      s.pickOnClick = null;
      const d = s.draft;
      // A click without a drag makes no arrow (there is no number to show).
      if (d.kind === "plainArrow" && Math.hypot(d.b.x - d.a.x, d.b.y - d.a.y) < 6 * k()) {
        s.draft = null;
        paint();
        rerender();
        return;
      }
      remember(s);
      s.shapes = [...s.shapes, s.draft];
      if (s.draft.kind === "callout" || s.draft.kind === "text") s.editing = s.shapes.length - 1; // type now, save on commit
      else scheduleSave();
      s.draft = null;
    }
    paint();
    rerender();
  };

  const setTool = (t: Tool) => {
    st.current.tool = t;
    st.current.hintGone = true;
    rerender();
  };
  const setColor = (c: string) => {
    const s = st.current;
    s.colors = { ...s.colors, [s.tool]: c };
    // A picked marking takes the colour too.
    if (s.picked !== null && s.shapes[s.picked]) {
      remember(s);
      s.shapes = s.shapes.map((x, i) => (i === s.picked ? { ...x, color: c } : x));
      paint();
      scheduleSave();
    }
    rerender();
  };
  const undo = () => {
    const s = st.current;
    const prev = s.past.pop();
    if (!prev) return;
    s.shapes = prev.shapes;
    if (prev.sel) s.sel = prev.sel;
    s.board = prev.board;
    fitBoard();
    s.picked = null;
    s.imgCrop = null;
    paint();
    rerender();
    scheduleSave();
  };
  /** Deletes the picked marking (Del, Backspace or its x). */
  const deletePicked = () => {
    const s = st.current;
    if (s.picked === null) return;
    remember(s);
    s.shapes = renumber(s.shapes.filter((_, i) => i !== s.picked));
    s.picked = null;
    s.imgCrop = null;
    paint();
    rerender();
    scheduleSave();
  };
  /** The corner of a picked text box or image: drag it to make it larger or smaller. */
  const onResizeDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    const s = st.current;
    const sh = s.picked !== null ? s.shapes[s.picked] : undefined;
    if (e.button !== 0 || (sh?.kind !== "text" && sh?.kind !== "image")) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    s.resize = { i: s.picked!, from: toImg(e), orig: sh, moved: false };
  };
  const onResizeMove = (e: React.PointerEvent) => {
    if (!st.current.resize) return;
    e.stopPropagation();
    onMove(e);
  };
  const onResizeUp = (e: React.PointerEvent) => {
    if (!st.current.resize) return;
    e.stopPropagation();
    onUp(e);
  };

  /** A crop handle: drag it to move that edge or corner of the frame. */
  const onCropDown = (h: Handle) => (e: React.PointerEvent) => {
    e.stopPropagation();
    const s = st.current;
    if (e.button !== 0 || !s.sel || s.editing !== null) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    s.crop = { h, from: toImg(e), orig: s.sel, moved: false, at: { x: e.clientX, y: e.clientY } };
    s.hintGone = true;
    s.picked = null;
    rerender();
  };
  /**
   * An edge of the whiteboard follows the pointer. Held at the window's edge it
   * keeps growing (`tick`), and everything on it is shown smaller and smaller.
   */
  const dragBoard = (tick: boolean) => {
    const s = st.current;
    const c = s.crop;
    if (!c || !s.board || !s.sel) return window.clearInterval(growTimer.current);
    const p = toImg({ clientX: c.at.x, clientY: c.at.y });
    const right = window.innerWidth - GROW_ZONE - (s.panel ? PANEL_W : 0);
    const out = {
      w: c.h.includes("w") && c.at.x <= GROW_ZONE,
      e: c.h.includes("e") && c.at.x >= right,
      n: c.h.includes("n") && c.at.y <= GROW_ZONE,
      s: c.h.includes("s") && c.at.y >= window.innerHeight - GROW_ZONE,
    };
    let { x: x1, y: y1 } = s.sel;
    let x2 = x1 + s.sel.w;
    let y2 = y1 + s.sel.h;
    const gx = tick ? 0.012 * s.sel.w : 0;
    const gy = tick ? 0.012 * s.sel.h : 0;
    if (c.h.includes("w")) x1 = out.w ? x1 - gx : Math.min(p.x, x2 - MIN_CROP);
    if (c.h.includes("e")) x2 = out.e ? x2 + gx : Math.max(p.x, x1 + MIN_CROP);
    if (c.h.includes("n")) y1 = out.n ? y1 - gy : Math.min(p.y, y2 - MIN_CROP);
    if (c.h.includes("s")) y2 = out.s ? y2 + gy : Math.max(p.y, y1 + MIN_CROP);
    s.sel = capBoard({ x: Math.round(x1), y: Math.round(y1), w: Math.round(x2 - x1), h: Math.round(y2 - y1) }, s.sel);
    window.clearInterval(growTimer.current);
    if (out.w || out.e || out.n || out.s) {
      if (tick) fitBoard();
      growTimer.current = window.setInterval(() => dragBoard(true), 16);
    }
    paint();
    rerender();
  };
  const onCropMove = (e: React.PointerEvent) => {
    const s = st.current;
    const c = s.crop;
    if (!c || !shot.current) return;
    e.stopPropagation();
    if (s.board) {
      if (!c.moved && Math.hypot(e.clientX - c.at.x, e.clientY - c.at.y) < 2) return;
      if (!c.moved) remember(s);
      c.moved = true;
      c.at = { x: e.clientX, y: e.clientY };
      return dragBoard(false);
    }
    const p = toImg(e);
    const dx = p.x - c.from.x;
    const dy = p.y - c.from.y;
    if (!c.moved && Math.hypot(dx, dy) < 2 * k()) return;
    let x1 = c.orig.x;
    let y1 = c.orig.y;
    let x2 = c.orig.x + c.orig.w;
    let y2 = c.orig.y + c.orig.h;
    // A reopened screenshot sits on a filler background: never crop out into it.
    const B = s.reopened && s.bounds ? s.bounds : { x: 0, y: 0, w: shot.current.w, h: shot.current.h };
    if (c.h.includes("w")) x1 = clamp(x1 + dx, B.x, x2 - MIN_CROP);
    if (c.h.includes("e")) x2 = clamp(x2 + dx, x1 + MIN_CROP, B.x + B.w);
    if (c.h.includes("n")) y1 = clamp(y1 + dy, B.y, y2 - MIN_CROP);
    if (c.h.includes("s")) y2 = clamp(y2 + dy, y1 + MIN_CROP, B.y + B.h);
    if (!c.moved) remember(s);
    c.moved = true;
    s.sel = { x: Math.round(x1), y: Math.round(y1), w: Math.round(x2 - x1), h: Math.round(y2 - y1) };
    paint();
    rerender();
  };
  const onCropUp = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s.crop) return;
    e.stopPropagation();
    window.clearInterval(growTimer.current);
    if (s.crop.moved) scheduleSave();
    s.crop = null;
    if (s.board) {
      fitBoard();
      paint();
    }
    rerender();
  };

  /**
   * The tip of a picked arrow, numbered arrow or comment (and the start of a
   * plain arrow or line): drag it to move only that end. The number or the
   * comment box stays where it is (Henning 2026.12.22).
   */
  const onEndDown = (which: "a" | "b") => (e: React.PointerEvent) => {
    e.stopPropagation();
    const s = st.current;
    if (e.button !== 0 || s.picked === null) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    s.end = { i: s.picked, which, from: toImg(e), orig: s.shapes[s.picked], moved: false };
  };
  const onEndMove = (e: React.PointerEvent) => {
    const s = st.current;
    const c = s.end;
    if (!c || !("b" in c.orig)) return;
    e.stopPropagation();
    const p = toImg(e);
    const dx = p.x - c.from.x;
    const dy = p.y - c.from.y;
    if (!c.moved && Math.hypot(dx, dy) < 2 * k()) return;
    if (!c.moved) remember(s);
    c.moved = true;
    const o = c.orig;
    const q = c.which === "b" ? o.b : o.a;
    const next = { ...o, [c.which]: { x: q.x + dx, y: q.y + dy } } as Shape;
    s.shapes = s.shapes.map((x, i) => (i === c.i ? next : x));
    paint();
    rerender();
  };
  const onEndUp = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s.end) return;
    e.stopPropagation();
    if (s.end.moved) scheduleSave();
    s.end = null;
    rerender();
  };

  /** An edge handle of a picked pasted image: drag it to crop. */
  const onImgCropDown = (h: Edge) => (e: React.PointerEvent) => {
    e.stopPropagation();
    const s = st.current;
    if (e.button !== 0 || s.picked === null) return;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    s.icrop = { h, from: toImg(e), orig: s.shapes[s.picked], moved: false };
  };
  const onImgCropMove = (e: React.PointerEvent) => {
    const s = st.current;
    const c = s.icrop;
    if (!c || s.picked === null || c.orig.kind !== "image") return;
    e.stopPropagation();
    const p = toImg(e);
    const dx = p.x - c.from.x;
    const dy = p.y - c.from.y;
    if (!c.moved && Math.hypot(dx, dy) < 2 * k()) return;
    if (!c.moved) remember(s);
    c.moved = true;
    const next = cropImage(c.orig, c.h, dx, dy, ds());
    s.shapes = s.shapes.map((x, i) => (i === s.picked ? next : x));
    paint();
    rerender();
  };
  const onImgCropUp = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s.icrop) return;
    e.stopPropagation();
    if (s.icrop.moved) scheduleSave();
    s.icrop = null;
    rerender();
  };

  /**
   * Ctrl+V: put an image on top of the screenshot (1.3), picked so it can be
   * moved at once. It lands in the middle of the frame, at most 40 % of its
   * width and 60 % of its height, never larger than the image itself.
   */
  const paste = async () => {
    const s = st.current;
    if (s.mode !== "edit" || !s.sel || s.busy) return;
    const img = await getPaste();
    if (!img || st.current.mode !== "edit") return img?.bitmap.close();
    placeImage(img);
  };

  /** Puts an image on top: in the middle of the frame, or around `at` (image pixels). */
  const placeImage = (img: Shot, at?: Pt) => {
    const s = st.current;
    if (!s.sel) return img.bitmap.close();
    if (s.editing !== null) commitText();
    const f = Math.min(1, (0.4 * s.sel.w) / img.w, (0.6 * s.sel.h) / img.h);
    const w = img.w * f;
    const h = img.h * f;
    const mid = at ?? { x: s.sel.x + s.sel.w / 2, y: s.sel.y + s.sel.h / 2 };
    // Dropped near or outside the edge: all of it still lands inside the frame.
    const a = {
      x: clamp(mid.x - w / 2, s.sel.x, s.sel.x + s.sel.w - w),
      y: clamp(mid.y - h / 2, s.sel.y, s.sel.y + s.sel.h - h),
    };
    remember(s);
    s.shapes = [...s.shapes, { kind: "image", color: "#15162b", a, w, h, src: img.bitmap, crop: { x: 0, y: 0, w: img.w, h: img.h } }];
    s.picked = s.shapes.length - 1;
    s.imgCrop = null;
    s.hintGone = true;
    paint();
    rerender();
    scheduleSave();
  };

  /** A screenshot from the panel, dropped at a point in the window or clicked. */
  const placeCapture = async (blob: Blob, at: Pt | null) => {
    const bitmap = await createImageBitmap(blob);
    if (st.current.mode !== "edit") return bitmap.close();
    placeImage({ bitmap, w: bitmap.width, h: bitmap.height }, at ? toImg({ clientX: at.x, clientY: at.y }) : undefined);
  };

  /** `G` or the gallery button: your screenshots beside the image, to drag onto it. */
  const togglePanel = () => {
    const s = st.current;
    if (s.mode !== "edit" || s.busy) return;
    s.panel = !s.panel;
    fitBoard();
    paint();
    rerender();
  };

  /**
   * `W`: room around the screenshot, like a whiteboard (Henning 2026.12.22). The
   * frame grows on every side in white and the view zooms out so all of it
   * shows. Again = more room; the handles on the frame set the exact size.
   */
  const moreRoom = () => {
    const s = st.current;
    if (s.mode !== "edit" || !s.sel || !shot.current || s.busy || s.tall) return;
    if (s.editing !== null) commitText();
    remember(s);
    if (!s.board) {
      const scale = k();
      s.shapes = [baseShape(shot.current.bitmap, s.sel), ...s.shapes];
      s.board = { ds: scale, v: scale, X: 0, Y: 0 };
    }
    const dx = Math.round(s.sel.w * BOARD_STEP);
    const dy = Math.round(s.sel.h * BOARD_STEP);
    s.sel = capBoard({ x: s.sel.x - dx, y: s.sel.y - dy, w: s.sel.w + 2 * dx, h: s.sel.h + 2 * dy }, s.sel);
    s.picked = null;
    s.imgCrop = null;
    s.hintGone = true;
    fitBoard();
    paint();
    rerender();
    scheduleSave();
  };

  /** Double-click on a comment: type in it again. On a pasted image: crop it, also by its corners. */
  const onDouble = (e: React.MouseEvent) => {
    const s = st.current;
    if (s.mode !== "edit" || s.editing !== null) return;
    const i = hitShape(s.shapes, toImg(e), ds());
    if (i >= 0 && s.shapes[i].kind === "image") {
      s.picked = i;
      s.imgCrop = i;
      paint();
      rerender();
      return;
    }
    if (i < 0 || (s.shapes[i].kind !== "callout" && s.shapes[i].kind !== "text")) return;
    s.picked = null;
    s.editing = i;
    paint();
    rerender();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = st.current;
      if (s.mode === "idle" || s.editing !== null) return; // the comment field handles its own keys
      const key = e.key.toLowerCase();
      if (s.mode === "long") {
        // Esc saves the long image as it is; a tool key opens it to draw on.
        if (key === "escape" || key === "enter") {
          e.preventDefault();
          finishLong("save");
        } else if (STUDIO && key === "s" && !e.ctrlKey && !e.altKey) finishLong("studio");
        else if (!e.ctrlKey && !e.altKey) {
          const t = TOOLS.find((x) => x.key.toLowerCase() === key);
          if (t) {
            setTool(t.id);
            finishLong("edit");
          }
        }
        return;
      }
      if (key === "escape") {
        e.preventDefault();
        if (s.mode === "edit") done();
        else abort();
      } else if (s.mode !== "edit") return;
      else if (key === "enter" && s.imgCrop !== null) {
        // Enter ends cropping a pasted image; the next Enter closes as before.
        e.preventDefault();
        s.imgCrop = null;
        rerender();
      } else if (e.ctrlKey && key === "v") {
        e.preventDefault();
        void paste();
      } else if (key === "enter" || (e.ctrlKey && key === "c")) done();
      else if (e.ctrlKey && key === "z") undo();
      else if ((key === "delete" || key === "backspace") && s.picked !== null) {
        e.preventDefault();
        deletePicked();
      }
      else if (STUDIO && key === "s" && !e.ctrlKey && !e.altKey) toStudio();
      else if (!STUDIO && key === "g" && !e.ctrlKey && !e.altKey) togglePanel();
      else if (key === "w" && !e.ctrlKey && !e.altKey) moreRoom();
      else if (!e.ctrlKey && !e.altKey) {
        const t = TOOLS.find((x) => x.key.toLowerCase() === key);
        if (t) setTool(t.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [done, abort, toStudio, finishLong]);

  // Esc from the core (the editor may not have the keyboard): same rules as
  // the key, including finishing a comment that is being typed.
  useEffect(
    () =>
      onEscape(() => {
        const s = st.current;
        if (s.mode === "idle") return;
        if (s.mode === "long") finishLong("save");
        else if (s.editing !== null) commitText();
        else if (s.mode === "edit") done();
        else abort();
      }),
    [done, abort, commitText, finishLong],
  );

  const setText = (text: string) => {
    const s = st.current;
    const sh = s.editing !== null ? s.shapes[s.editing] : undefined;
    if (sh?.kind !== "callout" && sh?.kind !== "text") return;
    s.shapes = s.shapes.map((x, i) => (i === s.editing ? { ...sh, text } : x));
    paint();
    rerender();
  };

  const s = st.current;
  const kk = k();
  const dd = ds();
  /** How much smaller than normal markings show on a zoomed-out whiteboard. */
  const zoom = dd / kk;
  const selCss = s.sel && { x: s.sel.x / kk, y: s.sel.y / kk, w: s.sel.w / kk, h: s.sel.h / kk };
  // A long image is shown at the scale it was taken at, as tall as it is.
  const dpr = window.devicePixelRatio || 1;
  const sheet: React.CSSProperties | undefined =
    s.tall && shot.current ? { width: shot.current.w / dpr, height: shot.current.h / dpr }
      : s.board
        ? { inset: "auto", left: s.board.X, top: s.board.Y } // the image's 0,0, so markings keep their coordinates
        : undefined;
  // The panel lies where the frame leaves most space.
  const side = s.board || !selCss || window.innerWidth - (selCss.x + selCss.w) >= selCss.x ? "right" : "left";
  const barMin = BAR_HALF + (s.panel && side === "left" ? PANEL_W : 0);
  const barMax = window.innerWidth - BAR_HALF - (s.panel && side === "right" ? PANEL_W : 0);

  let bar: React.CSSProperties | undefined;
  if (s.mode === "edit" && s.tall && selCss) {
    // The toolbar sits just under the image, and stays on screen while the
    // long image scrolls (Henning 2026.11.30: close to the screenshot).
    const r = sheetRef.current?.getBoundingClientRect();
    const H = 54;
    const bottom = (r?.top ?? 0) + selCss.y + selCss.h;
    const top = Math.max(16, Math.min(bottom + 12, window.innerHeight - H - 16));
    const center = Math.min(Math.max((r?.left ?? 0) + selCss.x + selCss.w / 2, barMin), barMax);
    bar = { position: "fixed", top, left: center };
  } else if ((s.mode === "edit" || s.mode === "long") && selCss) {
    // Under the area, also while a long screenshot runs, so Done and the tools
    // never disappear.
    const H = 52;
    const x = selCss.x + (s.board?.X ?? 0);
    const y = selCss.y + (s.board?.Y ?? 0);
    let top = y + selCss.h + 12;
    if (top + H > window.innerHeight - 8) top = y - H - 12;
    if (top < 8) top = Math.min(y + selCss.h, window.innerHeight) - H - 12;
    const center = Math.min(Math.max(x + selCss.w / 2, barMin), barMax);
    bar = { top, left: center };
  }

  return (
    <div
      className={`stage mode-${s.mode}${s.tall ? " tall" : ""}`}
      onContextMenu={(e) => e.preventDefault()}
      onWheel={onWheel}
      onScroll={() => st.current.tall && rerender()}
    >
      {s.tall && <canvas ref={behindRef} className="behind" aria-hidden />}
      <div className="sheet" style={sheet} ref={sheetRef}>
      <canvas
        ref={canvasRef}
        className="screen"
        style={s.board ? { inset: "auto", left: -s.board.X, top: -s.board.Y } : undefined}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onDoubleClick={onDouble}
      />

      {s.mode === "select" && !s.start && (
        <div className="hint">
          <b>{t.hintDrag}</b> {t.hintDragRest} &nbsp;·&nbsp; <b>{t.hintClick}</b> {t.hintClickRest} &nbsp;·&nbsp; <b>{t.hintScroll}</b> {t.hintScrollRest} &nbsp;·&nbsp; <b>Esc</b> {t.hintEscRest}
          <div className="hint-key">
            {hotkey.current && (
              <>
                {t.hintNext} <kbd>{hotkey.current}</kbd> &nbsp;·&nbsp;{" "}
              </>
            )}
            <span className="ver">Klik {VERSION}</span>
          </div>
        </div>
      )}

      {selCss && s.mode !== "idle" && !s.tall && (
        <div className="size" style={{ left: selCss.x, top: s.board ? selCss.y - 28 : Math.max(selCss.y - 28, 4) }}>
          {Math.round(s.sel!.w)} × {s.mode === "long" ? s.longH : Math.round(s.sel!.h)}
        </div>
      )}

      {s.mode === "edit" &&
        selCss &&
        !s.tall &&
        (!s.reopened || s.canPaste) &&
        !s.hintGone &&
        !s.shapes.length &&
        !s.draft &&
        s.editing === null &&
        (() => {
          // The wheel makes a long image, and Ctrl+V pastes one on top (1.3):
          // say so inside the frame, where the eye is. A reopened screenshot
          // cannot scroll, so it shows only the paste line.
          const scroll = !s.reopened;
          const small = selCss.w < 280 || selCss.h < 150;
          const above = selCss.y > 70;
          const style: React.CSSProperties = !small
            ? { left: selCss.x + selCss.w / 2, top: selCss.y + selCss.h / 2, transform: "translate(-50%, -50%)" }
            : above
              ? { left: selCss.x + selCss.w / 2, top: selCss.y - 40, transform: "translate(-50%, -100%)" }
              : { left: selCss.x + selCss.w / 2, top: selCss.y + selCss.h / 2, transform: "translate(-50%, -50%)" };
          return (
            <div className={`wheel-hint${small ? " small" : ""}`} style={style} aria-hidden>
              {scroll && (
                <svg className="mouse" viewBox="0 0 28 40" width="28" height="40">
                  <rect x="1.5" y="1.5" width="25" height="37" rx="12.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
                  <rect className="wheel" x="12" y="8" width="4" height="8" rx="2" fill="currentColor" />
                </svg>
              )}
              {(!small || !scroll) && (
                <div className="wheel-text">
                  {scroll && (
                    <>
                      <b>{t.wheelScroll}</b> {t.wheelScrollRest}
                    </>
                  )}
                  {s.canPaste && <span className={scroll ? "" : "only"}>{t.pasteHint}</span>}
                </div>
              )}
            </div>
          );
        })()}

      {s.mode === "edit" &&
        selCss &&
        s.editing === null &&
        !s.draft &&
        (() => {
          // In tall mode the sheet is the image's size; measure from that, not
          // from a layout that may not have caught up yet.
          const r = canvasRef.current?.getBoundingClientRect();
          const W = s.tall && shot.current ? shot.current.w / dpr : (r?.width ?? window.innerWidth);
          const H = s.tall && shot.current ? shot.current.h / dpr : (r?.height ?? window.innerHeight);
          const pos: Record<Handle, [number, number]> = {
            nw: [selCss.x, selCss.y],
            n: [selCss.x + selCss.w / 2, selCss.y],
            ne: [selCss.x + selCss.w, selCss.y],
            e: [selCss.x + selCss.w, selCss.y + selCss.h / 2],
            se: [selCss.x + selCss.w, selCss.y + selCss.h],
            s: [selCss.x + selCss.w / 2, selCss.y + selCss.h],
            sw: [selCss.x, selCss.y + selCss.h],
            w: [selCss.x, selCss.y + selCss.h / 2],
          };
          return HANDLES.map((h) => (
            <div
              key={h}
              className={`crop-h${s.crop?.h === h ? " on" : ""}`}
              title={s.board ? t.boardEdge : t.cropTitle}
              style={{ left: s.board ? pos[h][0] : clamp(pos[h][0], 7, W - 7), top: s.board ? pos[h][1] : clamp(pos[h][1], 7, H - 7), cursor: CURSOR[h] }}
              onPointerDown={onCropDown(h)}
              onPointerMove={onCropMove}
              onPointerUp={onCropUp}
            />
          ));
        })()}

      {s.mode === "edit" &&
        s.editing !== null &&
        (() => {
          const sh = s.shapes[s.editing];
          if (sh?.kind !== "callout") return null;
          const { box } = calloutLayout(sh.text || t.writeComment, sh.a, dd);
          return (
            <textarea
              className="comment"
              autoFocus
              placeholder={t.writeComment}
              value={sh.text}
              style={{
                left: box.x / kk,
                top: box.y / kk,
                width: box.w / kk + 2,
                height: box.h / kk,
                borderColor: sh.color,
                fontSize: CALLOUT.font * zoom,
                lineHeight: `${CALLOUT.lineH * zoom}px`,
                padding: `${Math.max(0, CALLOUT.padY * zoom - CALLOUT.border)}px ${Math.max(0, CALLOUT.padX * zoom - CALLOUT.border)}px`,
              }}
              onChange={(e) => setText(e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                // Enter or Esc finishes the comment; Shift+Enter is a new line.
                if ((e.key === "Enter" && !e.shiftKey) || e.key === "Escape") {
                  e.preventDefault();
                  commitText();
                }
              }}
            />
          );
        })()}

      {s.mode === "edit" &&
        s.editing !== null &&
        (() => {
          // The canvas draws the box and the letters; this field lies exactly
          // on them, see-through, so the caret and selection sit on the text.
          const sh = s.shapes[s.editing];
          if (sh?.kind !== "text") return null;
          const L = textLayout(sh.text || t.writeText, sh.a, sh.size);
          const lineCss = L.lh / kk;
          const half = (L.lh - (L.ascent + L.descent)) / 2;
          return (
            <textarea
              className="text-field"
              autoFocus
              spellCheck={false}
              value={sh.text}
              style={{
                left: L.origin.x / kk,
                top: (L.origin.y - half - L.ascent) / kk,
                width: (L.box.x + L.box.w - L.origin.x) / kk + sh.size / kk,
                height: lineCss * L.lines.length + 2,
                font: TEXT_FONT(sh.size / kk),
                lineHeight: `${lineCss}px`,
                caretColor: textInk(sh.color),
              }}
              onChange={(e) => setText(e.target.value)}
              onPointerDown={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                // Enter or Esc finishes the text; Shift+Enter is a new line.
                if ((e.key === "Enter" && !e.shiftKey) || e.key === "Escape") {
                  e.preventDefault();
                  commitText();
                }
              }}
            />
          );
        })()}

      {s.mode === "edit" &&
        s.picked !== null &&
        (s.shapes[s.picked]?.kind === "text" || (s.shapes[s.picked]?.kind === "image" && s.imgCrop === null)) &&
        s.editing === null &&
        (() => {
          const sh = s.shapes[s.picked];
          const f = shapeFrame(sh, dd);
          // An image: the handle sits on its own corner.
          const at = sh.kind === "image" ? { x: sh.a.x + sh.w, y: sh.a.y + sh.h } : { x: f.x + f.w, y: f.y + f.h };
          return (
            <div
              className="text-resize"
              title={sh.kind === "image" ? t.resizeImage : t.resizeText}
              style={{ left: at.x / kk, top: at.y / kk }}
              onPointerDown={onResizeDown}
              onPointerMove={onResizeMove}
              onPointerUp={onResizeUp}
            />
          );
        })()}

      {s.mode === "edit" &&
        s.picked !== null &&
        s.editing === null &&
        !s.drag?.moved &&
        (() => {
          // Arrows and comments: a round handle on the tip moves only where it
          // points; a plain arrow or line also gets one on its start.
          const sh = s.shapes[s.picked];
          if (!sh || !("b" in sh)) return null;
          const ends: ("a" | "b")[] = sh.kind === "plainArrow" || sh.kind === "line" ? ["a", "b"] : ["b"];
          return ends.map((which) => (
            <div
              key={which}
              className={`end-h${s.end?.which === which ? " on" : ""}`}
              title={which === "b" ? t.moveTip : t.moveStart}
              style={{ left: sh[which].x / kk, top: sh[which].y / kk }}
              onPointerDown={onEndDown(which)}
              onPointerMove={onEndMove}
              onPointerUp={onEndUp}
            />
          ));
        })()}

      {s.mode === "edit" &&
        s.picked !== null &&
        s.shapes[s.picked]?.kind === "image" &&
        s.editing === null &&
        !s.drag?.moved &&
        (() => {
          // A picked pasted image has a crop handle on each edge at once (1.3.1:
          // behind a double-click nobody found them); its corner resizes it. A
          // double-click puts crop handles on the corners too.
          const sh = s.shapes[s.picked] as Extract<Shape, { kind: "image" }>;
          const x = sh.a.x / kk;
          const y = sh.a.y / kk;
          const w = sh.w / kk;
          const h = sh.h / kk;
          const cropping = s.imgCrop === s.picked;
          const pos: Record<Edge, [number, number]> = {
            nw: [x, y], n: [x + w / 2, y], ne: [x + w, y], e: [x + w, y + h / 2],
            se: [x + w, y + h], s: [x + w / 2, y + h], sw: [x, y + h], w: [x, y + h / 2],
          };
          return (
            <>
              <div className="img-hint" style={{ left: x, top: y + h + 10 }}>
                {cropping ? t.cropImageDone : t.cropImage}
              </div>
              {HANDLES.filter((hd) => cropping || hd.length === 1).map((hd) => (
                  <div
                    key={hd}
                    className={`crop-h${s.icrop?.h === hd ? " on" : ""}`}
                    title={t.cropTitle}
                    style={{ left: pos[hd][0], top: pos[hd][1], cursor: CURSOR[hd] }}
                    onPointerDown={onImgCropDown(hd)}
                    onPointerMove={onImgCropMove}
                    onPointerUp={onImgCropUp}
                  />
              ))}
            </>
          );
        })()}

      {s.mode === "edit" &&
        s.picked !== null &&
        s.shapes[s.picked] &&
        (() => {
          const sh = s.shapes[s.picked];
          const f = shapeFrame(sh, dd);
          // The x sits top-right; if an arrow end's handle is near, it moves to
          // another corner, so a press meant for the tip never deletes.
          const ends = "b" in sh ? [sh.a, sh.b] : [];
          const near = (x: number, y: number) => ends.some((q) => Math.hypot(q.x / kk - x - 12, q.y / kk - y - 12) < 40);
          const corners: [number, number][] = [
            [(f.x + f.w) / kk - 12, f.y / kk - 12],
            [f.x / kk - 12, f.y / kk - 12],
            [(f.x + f.w) / kk - 12, (f.y + f.h) / kk - 12],
            [f.x / kk - 12, (f.y + f.h) / kk - 12],
          ];
          const [xl, xt] = corners.find(([x, y]) => !near(x, y)) ?? corners[0];
          return (
            <button
              className="pick-x"
              title={t.deleteMark}
              style={{ left: xl, top: xt }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={deletePicked}
            >
              <Icon name="close" />
            </button>
          );
        })()}
      </div>

      {(s.mode === "edit" || s.mode === "long") && bar && (
        <div className="bar" style={bar} onPointerDown={(e) => e.stopPropagation()}>
          {TOOLS.map((t) => (
            <button
              key={t.id}
              className={`tool ${s.tool === t.id ? "on" : ""}`}
              title={`${t.label}  (${t.key})`}
              onClick={() => (s.mode === "long" ? void finishLong("edit").then(() => setTool(t.id)) : setTool(t.id))}
            >
              <Icon name={t.id} />
            </button>
          ))}
          <span className="sep" />
          {COLORS.map((c) => (
            <button
              key={c}
              className={`swatch ${s.colors[s.tool] === c ? "on" : ""}`}
              style={{ "--c": c } as React.CSSProperties}
              title={t.colour}
              onClick={() => (s.mode === "long" ? void finishLong("edit").then(() => setColor(c)) : setColor(c))}
            />
          ))}
          <span className="sep" />
          <button className="tool" title={t.board} disabled={s.tall || s.mode === "long"} onClick={moreRoom}>
            <Icon name="board" />
          </button>
          <button className="tool" title={t.undo} disabled={!s.past.length} onClick={undo}>
            <Icon name="undo" />
          </button>
          <button className="tool" title={t.discard} onClick={abort}>
            <Icon name="close" />
          </button>
          {!STUDIO && (
            <>
              <span className="sep" />
              <button
                className={`tool ${s.panel ? "on" : ""}`}
                title={t.toGallery}
                onClick={() => void (s.mode === "long" ? finishLong("edit").then(togglePanel) : togglePanel())}
              >
                <Icon name="gallery" />
              </button>
            </>
          )}
          {STUDIO && (
            <button className="to-studio" title={t.toStudioTitle} onClick={toStudio}>
              <Icon name="studio" /> {t.toStudio}
            </button>
          )}
          {(() => {
            // Done says "Copied" for a moment after each save: the image is
            // already on the clipboard, and Esc or Done only closes.
            const flash = s.status === "saved" && Date.now() < s.flashUntil;
            const failed = s.status === "error";
            return (
              <button
                className={`done${flash ? " flash" : ""}${failed ? " failed" : ""}`}
                title={t.doneTitle}
                onClick={() => void (s.mode === "long" ? finishLong("save") : done())}
                aria-live="polite"
              >
                {failed ? t.copyFailed : flash ? (<><Icon name="check" /> {t.copied}</>) : t.done}
              </button>
            );
          })()}
        </div>
      )}

      {s.mode === "edit" && s.panel && (
        <GalleryPanel side={side} skip={s.file} onPlace={(b, at) => void placeCapture(b, at)} onOpenGallery={() => void toGallery()} onClose={togglePanel} />
      )}

      {!inTauri && s.mode === "idle" && s.toast && <div className="toast">{s.toast}</div>}
    </div>
  );
}
