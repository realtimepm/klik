# Roadmap

Klik grows one feature at a time, each as a new version. Ideas and votes: [issues](https://github.com/HenningKristensenDK/klik/issues).

## 1.3: screenshot in a screenshot, a small whiteboard
- `Ctrl+V` in the editor puts an image on top of your screenshot: what you copied before the screenshot, or since. Move it, resize it by its corner, double-click to crop it, add arrows and marks on top. Several images, newest on top. Henning 2026.12.21: "I use it a bit like a whiteboard, to tell a story."
- An arrow without a number (`I`).
- Move only the tip of a numbered arrow or a comment: pick it and drag the small round handle on the tip; the number or the text stays where it is.
- The numbered circles lose their white outline; the number is dark on gold.
- 1.3.1, from Henning's Windows test of 1.3.0 (2026.12.22):
  - Crop a pasted image at once: pick it and drag a handle on its edge. Before, the handles were hidden behind a double-click.
  - More room (`W`): a white sheet grows around the screenshot and the view zooms out so all of it shows. Drag the frame's handles for the exact size; hold one at the edge of the screen and it keeps growing.
  - Your screenshots beside the open editor (`G`): drag one onto the image, or click it.
- Next: drag an image in from Explorer or another program.

## 1.2: the gallery one click away
- 1.2.2: a click on the Klik icon (taskbar, Start menu) opens the gallery with all your screenshots; `Ctrl+Alt+S`, "New screenshot" and the tray icon take screenshots.
- 1.2.1: the hotkey is `Ctrl+Alt+S`, all under the left hand (`Ctrl+Alt+K` is now the first fallback). Long screenshot fixes from Henning's test: a browser page no longer comes out as the same content again and again; the toolbar stays while you scroll and sits under the long image; your screen shows behind the long image under light navy, not dark Ink; the hint in the frame is one line, "Scroll for more". `Klik.msix` for the Microsoft Store is built with every release. Right-click on the taskbar icon shows only Windows' own items; the gallery is `G` in the editor.
- A gallery button (`G`) in the editor: the screenshot is saved, the gallery opens, "New screenshot" leads back.
- The first start after installing opens the gallery, with one line that asks Windows to pin Klik to the taskbar. The line goes once Klik is pinned.

## 1.1: text box and a calmer toolbar
- 1.1.1: more air between the lines of a text box.
- Text box (`T`): click and type. One rounded box, the colour at 75 %, Barlow Semi Condensed, the same margin from the letters to the edge on every side. Drag its corner to any size.
- Toolbar from Henning's design: no logo, five small colour dots in the RTPM brand colours (Ink Navy replaces black), a smaller Done that reads "✓ Copied" after each save.

## 1.0: first Microsoft Store version
- Klik 1.0.0 is 0.3.5 plus fixes. Later: 1.1 and 1.2 add features, 1.0.x fixes bugs.
- A long screenshot opens again from the gallery: larger than the screen, it opens as it is, in the tall view that scrolls, with the crop handles on the image. Cropping saves over the file, and the gallery picture updates.
- The gallery shows dates as 2026.11.25 - 12:04.
- A screenshot reopened from the gallery sits on your screen as it is, under the same light navy as after a capture, instead of on dark Ink, so you still see what lies behind.
- Around a framed area the screen is RTPM Navy at 50 % (was 55 %), after a capture and on a reopened screenshot.

## 0.3
- 0.3.5: the gallery shows dates as 2026.11.26 19:36.
- 0.3.4: Klik's own icon, the RTPM mark with a dot in the centre, navy on a transparent background, also at the start of the toolbar; right-click on the taskbar icon no longer repeats "Take screenshot", since a click on the icon already takes one; it lists "Gallery" instead. The gallery shows every screenshot; click one to mark or crop it again.
- 0.3.3: a watermark in the framed area shows that the mouse wheel makes a long image. Crop: drag the small handles on the frame, also on a long screenshot; `Ctrl+Z` undoes it. Studio is hidden for 1.0, so a click on the Klik icon takes a screenshot. "Send feedback" in the tray menu.
- 0.3.2: move a marking by dragging it; click it, then `Del` or its small x deletes it; a colour click recolours it; double-click a comment to edit it. The screen around a framed area is lighter (RTPM Navy 55 %).
- 0.3.1: the version number shows, small, in the editor's hint and next to "Klik Studio". Around a framed area the screen is RTPM Navy at 80 %, so the eye stays on the area; while you pick the area it is a light 30 %, so you see what to frame.
- 0.3.0 Long screenshot: select an area, then turn the mouse wheel. Klik scrolls the window below and stitches one tall image, with a fixed header kept once. `Esc` saves and copies it; a click opens it in the editor, where the wheel scrolls the image so you can mark all of it.

## 0.2
- Screenshot of the screen under the mouse, copied the moment you frame it.
- Highlighter, numbered arrow, arrow with comment, pen, line.
- Claude extension: Claude sees your screenshots and passes work between sessions.
- **Klik Studio:** turn screenshots into a 4:5 LinkedIn carousel or 16:9 slides, exported as PDF + PNG. Claude can draft the story.
- English, and Danish when Windows runs in Danish.
- 0.2.1: everything Klik saves is in `Pictures\Klik` (screenshots, `Inbox`, `Studio`), never in Documents. Files are named `Klik 2026.11.17 19.30 001.png`, numbered through the day.
- 0.2.2: a "Studio" button (key `S`) in the editor turns the screenshot you just took into a slide in Klik Studio. One click instead of three on a hidden tray icon.
- 0.2.3: in Studio's gallery, click a screenshot to add it as a slide, or click its pencil to add more markings in the editor. The slide updates by itself.
- 0.2.4: click the tray icon to open Klik Studio (screenshots start from the hotkey). New blue and white app icon.
- 0.2.7: Studio slide overview with small slide drawings, drag to reorder, delete with Undo, no duplicate slides from the gallery; highlight by clicking words. Profile edited by clicking it on the slide; large portrait cover.
- 0.2.8: Studio fixes from the Windows test: drag a slide works on Windows; the slide keeps its shape in a wide window; clicking your name on the slide opens the profile again.
- 0.2.6: Esc always closes the editor, also when it opened without the keyboard; the hotkey brings an open editor forward.
- 0.2.5: the RTPM app icon replaces the Klik icon. A click on the Klik icon on the taskbar opens Klik Studio; right-click it for "Take screenshot" or "Klik Studio". "New screenshot" in Studio takes one without the hotkey.

## Next
- **Copy text from a screenshot:** one button (key `O`) finds the text in the screenshot and copies all of it; drag over lines to copy only those. Windows' own text recognition reads it on the PC, so nothing leaves it. Like Text actions in Windows' Snipping Tool.
- **Studio 2:** rethought around one job, from your screenshots to a finished post or deck, with Claude writing the story.
- **0.4.0 Video of the area:** one video button (key `R`), webcam bubble, voice, 16:9, 4:5 or 1:1, MP4 to `Videos\Klik` and the clipboard.
- **Microsoft Store:** one-click install, signed, automatic updates. Listing in English and Danish and the privacy policy are ready in `docs/store/` and `PRIVACY.md`. Every build now also makes `Klik.msix`, which starts Klik at login and keeps the Claude Code connection working (`docs/store/msix.md`). Next: a sideload test on Windows, the Partner Center identity, Windows screenshots and the submission.
- **Start at login for the normal installer**, as the Store version already does: after a restart `Ctrl+Alt+S` does nothing until Klik is opened once. Henning's biggest everyday gap (Windows test 2026.11.30).
- **Silent upgrade:** `Klik-setup.exe /S` over 1.2.0 exits with code 2 and installs nothing (`/P` works). Cause not found yet; likely Klik still running.
- **Studio canvas and crop:** combine screenshots on one free canvas, and crop a screenshot so app text stays readable on a phone.
- **Step capture:** one screenshot per click, as a numbered guide.

## Later
- Cursor ring and click ripple in videos (0.4.1).
- LinkedIn posts from a recording: Claude plans the cuts and captions, Klik renders 4:5, 9:16 and 16:9 video.
- Claude writes the text for your step guides and posts.
- Long screenshot: Klik scrolls by itself after one click, and up-scroll and side-scroll.
