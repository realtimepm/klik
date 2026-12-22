import { useEffect, useRef, useState } from "react";
import { listCaptures, readCapture, type Capture } from "./studio/io";
import { Icon } from "./icons";
import { t } from "./i18n";

/** Width of the panel, CSS pixels. Keep in step with `.panel` in styles.css. */
export const PANEL_W = 248;
/** A press that moves less than this is a click. */
const DRAG_PX = 5;

/**
 * Your screenshots beside the open editor (1.3.1, Henning 2026.12.22): drag one
 * onto the image, or click it to put it in the middle. The editor covers the
 * screen and stays on top, so a separate gallery window could never lie next to
 * it; a panel inside the editor can.
 */
export function GalleryPanel(props: {
  side: "left" | "right";
  /** The file being edited: not offered, it would go into itself. */
  skip: string;
  /** Put this screenshot on the image, at a point on the screen or in the middle. */
  onPlace: (img: Blob, at: { x: number; y: number } | null) => void;
  onOpenGallery: () => void;
  onClose: () => void;
}) {
  const [captures, setCaptures] = useState<Capture[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const blobs = useRef(new Map<string, Blob>());
  const root = useRef<HTMLElement>(null);
  const press = useRef<{ name: string; x: number; y: number } | null>(null);
  const [carry, setCarry] = useState<{ name: string; x: number; y: number } | null>(null);

  useEffect(() => {
    let gone = false;
    const urls: string[] = [];
    void (async () => {
      const list = [...(await listCaptures().catch(() => []))].sort((a, b) => b.modified - a.modified);
      if (gone) return;
      setCaptures(list);
      for (const c of list) {
        try {
          const blob = await readCapture(c.name);
          if (gone) return;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          blobs.current.set(c.name, blob);
          setThumbs((all) => ({ ...all, [c.name]: url }));
        } catch {
          /* the file was deleted */
        }
      }
    })();
    return () => {
      gone = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const place = (name: string, at: { x: number; y: number } | null) => {
    const blob = blobs.current.get(name);
    if (blob) props.onPlace(blob, at);
  };

  const shown = captures?.filter((c) => c.name !== props.skip);

  return (
    <>
      <aside
        ref={root}
        className={`panel ${props.side}`}
        aria-label={t.panelTitle}
        onPointerDown={(e) => e.stopPropagation()}
        onWheel={(e) => e.stopPropagation()}
      >
        <header>
          <b>{t.panelTitle}</b>
          <button className="tool" title={t.panelClose} aria-label={t.panelClose} onClick={props.onClose}>
            <Icon name="close" />
          </button>
        </header>
        <p>{t.panelHint}</p>
        <div className="panel-list">
          {shown && !shown.length && <p>{t.panelEmpty}</p>}
          {shown?.map((c) => (
            <button
              key={c.name}
              className="panel-cell"
              title={c.name}
              // Keep the keyboard with the editor, so Enter and Esc still finish.
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                press.current = { name: c.name, x: e.clientX, y: e.clientY };
              }}
              onPointerMove={(e) => {
                const p = press.current;
                if (!p) return;
                if (!carry && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_PX) return;
                setCarry({ name: p.name, x: e.clientX, y: e.clientY });
              }}
              onPointerUp={(e) => {
                const p = press.current;
                press.current = null;
                setCarry(null);
                if (!p) return;
                if (!carry) return place(p.name, null);
                // Let go over the panel again: nothing happens.
                const r = root.current!.getBoundingClientRect();
                if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
                place(p.name, { x: e.clientX, y: e.clientY });
              }}
              onPointerCancel={() => {
                press.current = null;
                setCarry(null);
              }}
              // A key press on the button (detail 0); a mouse click is handled above.
              onClick={(e) => e.detail === 0 && place(c.name, null)}
            >
              {thumbs[c.name] ? <img src={thumbs[c.name]} alt={c.name} draggable={false} /> : <span />}
            </button>
          ))}
        </div>
        <button className="panel-all" onClick={props.onOpenGallery}>
          {t.panelAll}
        </button>
      </aside>
      {carry && <img className="panel-carry" src={thumbs[carry.name]} alt="" style={{ left: carry.x, top: carry.y }} />}
    </>
  );
}
