# Klik: product specification

Version 0.12, 2026.11.23. Owner: Henning Kristensen (RTPM).
The name Klik is decided (2026.11.17).

This spec records Henning's wishes for a simple screen capture tool that covers the most-used Snagit features with far fewer clicks. Each requirement says where it stands: **Built** (code exists and was tested in a browser, not yet on Windows), **Planned**, or **Open** (a decision is still needed). What comes next is in `ROADMAP.md`.

## 1. Purpose

Snagit can do a lot, but it has too many buttons and too many clicks per task. Klik keeps only what Henning uses and makes each task as short as possible:

- screenshots with markings, ready to paste
- long scrolling screenshots
- step-by-step guides made from clicks
- screen videos with a visible cursor, voice-over and webcam: demo videos made in the same tool
- Claude writes the text for the steps
- Claude can read Klik's captures and a shared inbox directly, so results move between AI sessions without copy-paste

**Users:** Henning first, then the RTPM team. Possibly external buyers later (see open question Q1).

## 2. Design principles

1. **One hotkey, no dialogs.** Every capture starts from one key. No "save as" windows, no setup screens.
2. **The editor opens by itself** after a capture, with a drawing tool already selected.
3. **Esc means done.** Esc saves the result and puts it on the clipboard, ready to paste wherever you are.
4. **Few tools, all visible.** No menus and no hidden panels. One drag or click per marking.
5. **Looks calm and modern.** One dark, glass-style toolbar that appears next to the selection. A single accent colour.
6. **Local by default.** Files stay on the PC. Nothing goes to the cloud or to AI unless the user asks for it in that capture.
7. **A standalone app.** Klik is installed on the PC and runs on its own. It needs no browser, browser extension or other program to be open. (Its window is drawn with WebView2, a component built into Windows 11, not a browser you run.)

### Brand

Klik follows the RTPM product UI rules in `038-KNW-Universal brand color font and logo system` v1.0, sections 6-7. That file is the source. Do not copy its values elsewhere without checking it first.

- Font: Inter only (bundled with the app) for the UI. The text box (F3) draws in Barlow Semi Condensed 600, the RTPM content font, because its text is part of the image, not the UI (Henning 2026.11.28).
- Calm and light: white toolbar and hint, border `#e6e6f0`, text `#15162b`.
- Active tool: Primary Indigo `#0d08d2`. One primary action per screen: "Done" in Accent Yellow `#ffcc00`.
- Marking colours (1.1.0, Henning 2026.11.28, from the RTPM brand system): Ink Navy `#070474`, red `#E63946`, indigo `#0D08D2`, green `#28A745`, gold `#FFCC00`. Navy replaced black. The highlighter defaults to gold, numbered arrows and comments to indigo, pen and line to red, the text box to navy. Before 1.1.0: red `#C0392B`, green `#27AE60`, ink `#15162b`. Only Klik changed; the brand system itself is untouched.
- App icon (0.3.4, Henning 2026.11.26): Klik's mark, the RTPM mark with a dot in its open centre so Klik is told apart from the RTPM platform logo, in Ink Navy `#070474` on a transparent background, edge to edge, no square (logo spec v2 retired the app tile). Sizes up to 32 px use the tab-icon geometry so the channels stay open; drawn by script from the logo spec's geometry. Known limit: on a dark taskbar navy is hard to see; the Store package (MSIX) can carry a white variant for dark taskbars. Before 0.3.4: white mark on navy (0.2.5).
- Klik's mark (with the dot), 26 px, sits in the gallery header (and sat at the start of the editor toolbar until 1.1.0, when Henning's toolbar design removed it), Ink Navy, tooltip "Klik by Real Time Project Management". Not in the saved image: users' screenshots carry no watermark. Source: `app/src-tauri/icons/app-icon.png`, a copy of `rtpm-appicon-1024.png` from RTPM's brand system; regenerate the set with `npx tauri icon src-tauri/icons/app-icon.png -o src-tauri/icons` in `app` and delete the `android` and `ios` folders it adds. Windows caches taskbar icons, so a pinned Klik icon can keep the old look until Windows refreshes it.
- Sentence case in all UI text.
- Installer publisher: Real Time Project Management.

## 3. Functional requirements

Priority: **Must** = MVP, **Should** = next release, **Could** = later.

### F1. Screenshot: Must, Built

- `Ctrl+Alt+S`, "Take screenshot" in the tray menu, a left-click on the tray icon, or "New screenshot" in the gallery freezes the monitor under the mouse. Opening Klik from the Start menu or the taskbar icon opens the gallery (1.2.2, Henning's Windows test 2026.11.30: he pinned Klik and wanted the gallery there; the hotkey takes screenshots, and the taskbar had no other way into the gallery). If another program owns that key, Klik takes the first free one of `Ctrl+Alt+K`, `Ctrl+Shift+K`, `Ctrl+Shift+X` and shows it in the tray menu. `Ctrl+Alt+S` is first from 1.2.1 (Henning 2026.11.30; it was `Ctrl+Alt+K` before): all three keys sit under the left hand, so the right hand stays on the mouse. No two-key hotkey: a global hotkey takes the key from every program, and `Ctrl+S` (save), `Alt+S` (send in Outlook) and `Win+S` (Windows search) are taken. Known risk, accepted for now (Henning 2026.11.30: ship `Ctrl+Alt+S`, decide on a hotkey setting later): while Klik runs, `Ctrl+Alt+S` is taken from other programs too (Settings in JetBrains editors, Send/Receive groups in Outlook), and on keyboard layouts where `AltGr+S` types a letter (Polish ś) that letter cannot be typed. `PrtScn` is left to Snagit and the Snipping Tool.
- Drag to select an area, or click once to take the whole screen.
- The selection shows its size in pixels.
- Right-click starts the selection again.
- **Accept when:** the area goes from hotkey to selected in one drag, and the saved image is pixel-sharp at the monitor's own resolution on 100 % and 150 % scaling.

### F2. Editor opens automatically: Must, Built

- After the selection, the editor appears on top of the frozen screen with no extra click.
- The **highlighter (marker) is selected by default**, so marking can start straight away.
- **Accept when:** the first drag after selecting an area draws a highlight.

### F3. Annotation tools: Must, Built

| Tool | Key | Behaviour |
|---|---|---|
| Highlighter | `M` | Semi-transparent yellow marker. Text underneath stays readable. Default tool. |
| Arrow with number | `A` | Drag draws an arrow with a numbered badge (1, 2, 3 …) at its start. The number counts up by itself. A click without dragging gives only the badge. From 1.3.0 the badge has no white outline (Henning 2026.12.21), only its colour and a soft shadow, and the number is ink on gold, white on the other colours. |
| Arrow (1.3.0, Built, browser-tested, untested on Windows) | `I` | The same arrow without a badge or number; it does not count in 1, 2, 3. A click without dragging draws nothing. Reason for the new button: there was no arrow without a number (Henning 2026.12.21). `A` was taken; `I` looks like an arrow without a head and is free in English and Danish. |
| Arrow with comment | `K` | Drag from where the comment should sit to what it points at. A text field opens there; type, then Enter (or Esc, or a click elsewhere) to finish. Shift+Enter gives a new line. A click without dragging gives only the comment box. 15 px Inter in a white box with a coloured border, wrapping at 280 px. An empty comment is removed. |
| Freehand pen | `P` | Smooth freehand line. |
| Line | `L` | Straight line. |
| Text box (1.1.0, Built, browser-tested, untested on Windows) | `T` | Click where the text should start and type; Enter (or Esc, or a click elsewhere) finishes, Shift+Enter gives a new line. One rounded box around all lines, the chosen colour at 75 %, white text (ink on gold), Barlow Semi Condensed 600, left aligned. The margin from the letters to the box edge is the same on all four sides: measured on the letters themselves (tallest letter of the first line, lowest of the last, outermost on each side), 0.22 of the font size. Corner radius 0.117 of the font size. Line height 1.18 of the font size (1.1.1, Henning 2026.11.28: more air between lines; 1.02 in 1.1.0). Default 32 px. Pick it and drag the small square at its corner: any size, and text, box, margins and corners scale together. Move, recolour, delete and double-click to edit as other markings. An empty text box is removed. Design: Henning's sketches and Canva example 2026.11.28. Cost: 1 click plus the text. |

- Toolbar (1.1.0, Henning's design "Markup Colors" 2026.11.28): the tools from the left (highlighter, numbered arrow, arrow without number from 1.3.0, arrow with comment, pen, line, text box), five 12 px colour dots, More room (1.3.1), Undo and ✕, the screenshots panel, then Done. No logo, no tone slider (dropped as a control nobody needed yet). Done is the one yellow button, without an Esc label; after each save it reads "✓ Copied" for about 1.4 seconds, so people see the image is already on the clipboard, and its tooltip says Esc or Done closes. The separate "Copied" text left the bar.
- 5 colours, as dots. The colour belongs to the selected tool.
- `Shift` while drawing with the pen or highlighter gives a straight stroke.
- `Ctrl+Z` undoes the last change (a new, moved, recoloured or deleted marking).
- Edit a marking (Built 0.3.2, untested on Windows): press on a marking and drag to move it; the pointer shows a move cursor over it. A click picks it: a dashed indigo frame and a small round x at its corner. The x, `Del` or `Backspace` deletes it; a colour click recolours it. Numbered arrows count 1, 2, 3 again after one is deleted. Double-click a comment to type in it again. Move only the tip (1.3.0, Built, browser-tested, untested on Windows; Henning 2026.12.22): a picked numbered arrow or comment shows a small round handle on its tip; drag it and only the tip moves, the number or the comment box stays. A plain arrow or line has one on each end. The x moves to another corner of the frame when a handle is near it, so a press meant for the tip never deletes. No new toolbar button. A press on a marking moves it instead of drawing on top of it.
- **Accept when:** a screenshot with the steps "1, 2, 3" takes one drag to select plus three drags to mark.

- **Screenshot in a screenshot (1.3.0, Built, browser-tested, untested on Windows).** Henning 2026.12.21: "I use it a bit like a whiteboard": put other screenshots on top, move them and the markings around, and tell a story. `Ctrl+V` in the editor pastes an image on top of the screenshot, in the middle of the frame, at most 40 % of its width and 60 % of its height, never larger than itself, with a thin ink edge. It pastes what the clipboard held before the hotkey (Klik puts the new screenshot there as soon as an area is framed), or what was copied after that (Windows' clipboard sequence number tells which, `paste_source()` in `lib.rs`, unit-tested). Several images can be pasted; the newest lies on top. A pasted image is a marking: a click picks it, then drag moves it, its corner square resizes it with the proportions kept, the x or `Del` deletes it, `Ctrl+Z` undoes. A drag that starts on an image that is not picked draws with the tool, so arrows and marks can go on top of it. Crop (1.3.1, Built, browser-tested, untested on Windows): a picked image has a small handle on the middle of each edge at once; drag it to crop. In 1.3.0 the handles came only after a double-click, and Henning did not find them (Windows test 2026.12.22). A double-click still adds handles on the corners. An image can grow back out to its own edges, never beyond. `Enter` or a click elsewhere ends corner cropping. It is saved into the PNG like every marking. Found without a manual: the frame says "Ctrl+V pastes an image" while there is one to paste, also on a reopened screenshot; a picked image says "Drag the edges to crop", and in corner crop mode "Drag the edges · Enter = done". No new button. Not in 1.3.0: rotation, shadows, changing which image lies on top, and dragging an image in from Explorer or another program. Cost: 1 key.
- **More room, a whiteboard (1.3.1, Built, browser-tested, untested on Windows).** Henning 2026.12.22: make the screenshot itself larger, like a whiteboard, with the old picture getting smaller as it grows. `W` or its toolbar button adds white on every side (20 % of the frame each) and the view zooms out so all of it shows; again adds more. On a whiteboard the frame's handles pull the white sheet to any size, inwards too; an edge held at the edge of the screen keeps growing while the view zooms out. The image is saved at full size: zooming out is only the view, and markings keep their size in the image. All tools, `Ctrl+V` and the panel below work on the white. `Ctrl+Z` goes back, also to no whiteboard. Reason for the new button: dragging the frame's handles outwards already shows more of the captured screen, so white room needs its own command. Limit: 12,000 px on a side and 40 megapixels, because every change copies and saves all of it. Not on a long screenshot. A saved screenshot larger than the screen and less than 1.5 times as tall as wide reopens zoomed out in the same view instead of scrolling. The screenshot itself cannot be moved on the sheet yet.
- **Your screenshots beside the image (1.3.1, Built, browser-tested, untested on Windows).** Henning 2026.12.22: the gallery closed the editor, so nothing could be dragged across. `G` or the gallery button now opens a panel inside the editor with the newest 60 screenshots. Drag one onto the image and it lands where you let go, or click it to put it in the middle; it is then a pasted image like any other. The panel sits on the side with most space, and "Open the gallery" at its foot closes the editor and opens the gallery window, as `G` did in 1.2.0. A panel and not the gallery window, because the editor covers the screen and stays on top.

- Crop (Built 0.3.3, untested on Windows): 8 small handles on the frame, corners and middles, always shown in the editor, no crop button. Drag one to move that edge or corner; the frame can also grow again, up to the edge of the screenshot. The new frame is copied and saved as soon as the handle is released. `Ctrl+Z` undoes a crop like a marking. Works the same on a long screenshot. Markings outside the new frame are cut off by it, not deleted, so Undo brings them back whole. The smallest frame is 16 x 16 px. Cost: 1 drag per edge, instead of a new screenshot.

### F4. Copied as soon as it is framed: Must, Built

- The moment the area is selected (the second click or the end of the drag), the image is on the clipboard and saved as PNG in `Pictures\Klik\`. No button, no Esc needed.
- Every marking and every undo updates the clipboard and the same file within about 0.2 seconds. Done shows "✓ Copied" for a moment (1.1.0; before, a separate "Copied" text in the toolbar).
- `Esc`, `Enter` or "Færdig" only closes. The ✕ button deletes the file and closes.
- Esc before anything is selected cancels without saving.
- Esc works even when the editor did not get the keyboard (Built, 0.2.6, untested on Windows). Windows can refuse focus to a window that opens while another program is in front; Klik then catches Esc itself while the editor is open. The hotkey pressed while the editor is open brings it forward instead of being ignored. Reason: Henning's editor stayed open behind other windows and no new screenshots were saved (2026.11.18).
- **Accept when:** selecting an area and pressing `Ctrl+V` in Teams pastes it with no other key; after adding arrows, `Ctrl+V` pastes the marked version.

### F5. Long screenshot (scrolling capture): Must, Built 0.3.0, untested on Windows

- The main path is the mouse wheel by hand: hotkey, drag an area, then turn the wheel down. No button. Since 0.3.3 a watermark sits in the middle of the framed area: a mouse with a moving wheel and "Scroll for more" (Danish: "Rul for mere"); from 1.2.1 one line, the Esc line is gone (Henning 2026.11.30: shorter). It is a page element over the image, so it is never saved, and it goes at the first wheel step, marking, tool key or crop. A small area shows only the mouse, above the area.
- Each wheel step goes to the window below the editor (a 3 x 3 pixel hole under the pointer for a moment, then `SendInput`). Klik waits until the page stops moving, grabs the area with the editor left out of the capture (`WDA_EXCLUDEFROMCAPTURE`, Windows 10 2004 or later) and stitches by finding how far the rows moved. Rows that stay put at the top and bottom (a fixed header or footer) are kept once. Down only. While it runs, the area shows the page as it is now, the size label shows the height so far, and the toolbar stays under the area (1.2.1, Henning 2026.11.30: it disappeared before); a tool or colour ends the long screenshot and opens it to draw on, Done saves it and closes. No hint line at the top while it runs.
- **Repeated copies fixed (1.2.1, Built, unit-tested, untested on Windows).** Henning's LinkedIn test 2026.11.30 gave the same post again and again; Snagit gave it once. Cause: the browser's scrollbar sat in the area, and its thumb moves and fades on every step, so nearly every row differed, no overlap was found, and the whole area was added again. Now a strip at the right edge (a tenth of the width, at most 48 px, none under 200 px) is left out of every comparison, and when no overlap is found nothing is added. The wait for smooth scrolling ignores the same strip.
- The capture ends at the first click, tool key or `Esc`. `Esc` (or `Enter`) saves the tall image to the clipboard and `Pictures\Klik` as a normal capture and closes. A click or a tool key opens the tall image in the editor at the scale it was taken at, over the frozen screen under RTPM Navy at 50 %, as after a capture (1.2.1; before, solid Ink, which looked black); the wheel scrolls the image so all of it can be marked, and every marking saves as today. `S` sends it to Studio.
- The wheel starts a long screenshot only before the first marking, and not on a screenshot reopened from Studio. Height is capped at 30,000 px (the editor canvas limit).
- **Reopening a long screenshot (1.0.0, Built; tall view browser-tested, untested on Windows).** A screenshot reopened from the gallery that fits the screen sits in the middle of the screen as it is at that moment, under the same RTPM Navy `#070474` at 50 % as after a capture (55 % before 1.0.0), so you see what lies behind without it distracting (Henning 2026.11.27; before 1.0.0 it sat on solid Ink, which with the navy on top looked black). If the screen cannot be read, Ink is the fallback. One larger than the screen in either direction (for example 1114 x 12441 on a 2560 x 1440 screen) opens as it is, already selected, in the same tall view as after a long screenshot: the page scrolls, the screen behind shows under the navy (1.2.1; read when the screenshot is reopened, Ink if it cannot be read), the toolbar sits just under the image and stays on screen while it scrolls (1.2.1; before, always at the bottom of the screen), and the crop handles sit on the image. Cropping saves over the same file, and the gallery picture updates. Above 30,000 px the gallery says the screenshot is too large to open. The choice is `reopen_layout()` in `lib.rs`, unit-tested.
- Stitching lives in `app/src-tauri/src/stitch.rs`, unit-tested with synthetic images (plain scroll, sticky header and footer, no overlap adds nothing, end of page, blank rows, height cap, a moving and fading scrollbar).
- Automatic scrolling (one click in the window, Klik scrolls by itself), up-scroll and side-scroll: Planned, later.
- **Accept when:** the TimeFlow dashboard scrolled 3 screens down, then `Esc`, gives one sharp PNG with no doubled rows; cost 1 drag + wheel + `Esc`. Also a long page in Chrome, Outlook and SharePoint comes out with no visible seams or repeated headers.
- **Known risk:** if Windows' "Scroll inactive windows when I hover over them" is off, the wheel may not reach the window below; nothing is added then.

### F6. Step capture: Must, Planned

- One hotkey starts step recording. **Every mouse click takes a new screenshot**, with a red ring where the click happened. The same hotkey stops it.
- After stopping, the steps appear as a numbered list. The user can delete or reorder steps and annotate each one with the F3 tools.
- **Accept when:** 10 clicks give 10 numbered steps, ready less than 2 seconds after stopping.

### F7. Screen video with a visible cursor: Should, Planned

- One hotkey, select an area or the whole screen, and the same hotkey stops recording.
- An **indigo ring follows the cursor** (2 px `#0D08D2` with a light indigo halo `#E7E6FA`, never gold), and each click shows a short ripple, so viewers see where you point. Decided by Henning 2026.11.16 to match the RTPM brand guide.
- Output is MP4 that plays in Teams and PowerPoint.
- **Accept when:** a 2-minute recording has a visible cursor ring and a click ripple at every click, and plays in both apps.

### F8. Demo video: voice-over and webcam: Should, Planned

- Record the microphone while recording the screen (F7) or the steps (F6).
- Optional webcam of the presenter shown **in a circle** in a corner of the video. It can be moved and switched off.
- The aim is a complete demo video made in Klik, with no separate video tool.
- **Accept when:** one recording gives an MP4 with screen, cursor ring, voice and webcam circle, in sync.

### F9. Claude writes the step text: Should, Planned

- From a step capture (F6), Claude writes a short instruction for each step. It uses the screenshot, what was clicked (for example the button label), and what the user said during recording (F8).
- The user reviews and edits the text before export.
- **Privacy:** AI is used only when the user presses "Write steps" on that guide. Screenshots of client systems are sent only with the client's permission. Text and images are not kept by Klik outside the user's own folder.
- **Accept when:** a 10-step guide needs no hand-written text, only light edits.

### F10. Export: Must for PNG, Should for the rest, Planned

| Output | From | Format |
|---|---|---|
| Image | F1, F5 | PNG (Built) |
| Guide | F6 + F9 | Word, PowerPoint (one slide per step), Markdown |
| Video | F7, F8 | MP4 |
| Step video | F6 + F8 + F9 | MP4 with one segment per step |

### F11. Always ready: Must, partly Built

- Klik runs in the system tray. Left-click opens Klik Studio (Built, 0.2.4): screenshots start from the hotkey, so the icon is the way into Studio. The tooltip names both. The right-click menu has "Take screenshot", Studio, the folders and "Quit" (Built).
- Taskbar icon (Built, 0.2.5, untested on Windows): a click opens Klik Studio. Right-click shows a jump list with "Take screenshot" (`klik.exe --shot`) and "Klik Studio" (`--studio`), which works while Klik is closed too. Reason: users who do not know the hotkey must reach both, and Studio must open without a screenshot first (Henning 2026.11.18).
- Not built: a window with the two choices on mouse-over. A pinned icon with no open window gives Klik no hover event, and Windows' own preview shows only for open windows, after its own delay. A window that opens on hover would also pop up by accident.
- Starts with Windows: Built for the Microsoft Store (MSIX) install, untested on Windows. The package's startup task starts Klik at login once the user has started it one time; Klik reads Windows' activation kind and stays quiet in the tray (no screenshot, no gallery). On by default, because the hotkey only works while Klik runs; the user turns it off in Settings > Apps > Startup. The NSIS install: Planned.
- Only one copy runs at a time. Starting it again triggers a capture (Built).

### F11b. Send feedback: Should, Built 0.3.3

"Send feedback" in the tray menu opens a short form with three questions: what did you use Klik for, where did it still cost a click, what is missing. Today it is a GitHub issue form; it moves to RTPM's Microsoft Form (no GitHub account needed) when that exists. Nothing is sent from Klik itself.

### F12. Distribution: Open

| Channel | Status |
|---|---|
| Windows installer built by GitHub Actions, published as a GitHub Release on each version tag, current user only, no admin rights | Built. First build succeeded 2026.11.13; installer not yet tried on a PC |
| Microsoft Store (free registration, Microsoft signs the app, no SmartScreen warning) | MSIX package Built in CI (2026.11.28): every build makes `Klik.msix` with `makeappx` (`app/msix/`), installs a test-signed copy on the runner and checks the `klik-mcp.exe` alias; attached to the GitHub Release. Untested on a Windows PC by a person; identity values from Partner Center not yet set (placeholders). How to test and submit: `docs/store/msix.md`. Listing text, screenshot plan and privacy policy are written (`docs/store/`, `PRIVACY.md`); not submitted. The NSIS installer stays as it is. |
| Chrome Web Store browser extension | **Dropped** 2026.11.15: Klik is a standalone desktop app |

### F13. Claude can read Klik (MCP server): Should, Built

Klik ships a small local MCP server (`klik-mcp.exe`), so Claude can use Klik's output without the user pasting it.

| Tool | What Claude gets |
|---|---|
| `klik_latest` | The newest capture: image, time, file path |
| `klik_list` | Recent captures, guides and videos, newest first |
| `klik_get` | One capture as an image, or one guide as step text plus images |
| `klik_screenshot` (Could, Planned) | A new screenshot of the screen under the mouse. Klik shows a visible notice when it happens. |

- Read-only by default. It reads Klik's own folders and works even when the Klik app is closed.
- Where it is: the NSIS install puts it next to `klik.exe` in `%LOCALAPPDATA%\Klik`. The Microsoft Store install keeps it in a versioned folder that changes with each update, so the package gives it the alias `%LOCALAPPDATA%\Microsoft\WindowsApps\klik-mcp.exe` for Claude Code (Built in CI, which checks the alias answers an MCP `initialize`; untested with Claude Code on Windows). Claude Desktop uses its own copy in `Klik.mcpb`.
- Status: the first five tools are built and tested with an MCP client (two separate sessions) on Linux. Not yet tested on Windows or in Claude Desktop.
- **Accept when:** in Claude Desktop, "What does my latest screenshot show?" gets an answer with no pasting.

### F14. Handoff inbox between AI sessions: Should, Built

The problem: a result from one AI session (chat, Project, Claude Code) is copied by hand into the next session. Klik becomes the shared place in between.

| Tool | Use |
|---|---|
| `handoff_write` | A session stores a result or handoff brief (title, Markdown text, optionally the latest capture) |
| `handoff_list` | Lists the inbox, newest first |
| `handoff_read` | The next session reads a handoff in full |

- Stored as plain Markdown and image files in `Pictures\Klik\Inbox\`, so people and other tools can read them too.
- The tray menu opens the inbox folder (Built). Showing the count is Planned.
- Henning's `session-handoff` skill writes its brief to the inbox when Klik is connected, instead of a copy-paste block. The skill change is proposed; Henning approves it (not changed yet).
- (Could) A hotkey saves the clipboard text to the inbox, for AI tools without MCP.
- **Accept when:** session A writes a handoff, and session B (in another Claude surface) continues from it after one short prompt, with no copy-paste.

**Where it works.** A local MCP server is only reachable from programs on the same PC.

| Claude surface | Works? |
|---|---|
| Claude Desktop (chats, Projects) | Yes. Installed by double-clicking a `.mcpb` file. |
| Claude Code on the PC | Yes. `claude mcp add` |
| claude.ai in a browser, the phone app, Claude Code in the cloud | No, they cannot reach the PC. Possible bridge (Could, not tested): keep the inbox in a OneDrive or Google Drive folder and read it with the existing Microsoft 365 or Google Drive connectors. A remote MCP server in RTPM's own cloud is a later option, but then data leaves the PC. |

### F15. LinkedIn posts from a recording: Could, Planned

Klik turns one rough demo recording (F6, F7, F8) into finished LinkedIn content, so a new build can be shown the same day without a separate video or design tool. Part of Klik and Klik Studio (F16), not a separate app.

**Flow:** record as usual, press "Make post" in Studio, review the edit plan, export.

1. **Event log while recording.** F6 and F7 also save `events.json`: every click and key with timestamp, screen position and, where Windows UI Automation gives it, the button or field name. Claude can then understand a recording without watching all of it.
2. **Local transcript.** Speech from F8 becomes text with timestamps on the PC (for example whisper.cpp). No audio leaves the PC for this step.
3. **AI edit plan.** Only when the user presses the button, Claude reads `events.json`, the transcript and a few keyframes and returns `edit.json`: cuts, zoom-ins on clicks, captions, a hook line and a short storyboard. The user reviews it in a simple timeline. The original recording is never changed.
4. **Voice (optional).** Keep the user's own cleaned-up voice, or let a cloned voice read the approved script: only the user's own voice, with recorded consent, and the post says the voice is AI-generated.
5. **Render.** A bundled FFmpeg sidecar renders the plan with the Studio brand overlays: hook card, burned-in captions, lower third and end card.
6. **Images and documents.** Step screenshots (F6) become a Studio carousel or slides (F16).

| Output | Size | Use |
|---|---|---|
| Feed video | 1080 × 1350 (4:5), MP4 | Default LinkedIn video |
| Vertical video | 1080 × 1920 (9:16), MP4 | Short clips for the vertical feed |
| Wide video | 1920 × 1080 (16:9), MP4 | Website, YouTube, presentations. Its own layout, never a crop of 4:5 |

- **Privacy:** as F9. AI and voice services run only when the user presses the button for that recording. Recordings of client systems go to Claude only with the client's permission. Everything else stays in `Videos\Klik\`.
- **Accept when:** a 2-minute rough recording becomes a captioned 4:5 MP4 with hook and end card after one press and light edits only.

### F16. Klik Studio: carousels and slides from screenshots: Should, Built, hidden in 1.0

Hidden from 0.3.3 (Henning 2026.11.26: release the screenshot tool first, rethink Studio). From 0.3.4 the window shows a gallery instead (Henning 2026.11.26, first simple Studio): every screenshot, newest first, with its date (`2026.11.25 - 12:04` from 1.0.0); a click opens it in the editor to mark or crop it again, also a long screenshot larger than the screen (1.0.0), and the thumbnail updates: the gallery reads a picture again whenever its file changed, even though the name stays the same. Reached from "Open the gallery" in the editor's panel (`G`, 1.3.1; in 1.2.0 `G` went straight there: the screenshot is already saved, so the editor closes and the gallery opens; "New screenshot" leads back, so screenshot and gallery are one click apart), and from the tray menu ("Gallery"). The taskbar icon's right-click list has no Klik tasks from 1.2.1, only Windows' own items (Klik, Unpin, Close; right-click "Klik" there for Properties, where Windows' own shortcut key can be set): Henning's Windows test 2026.11.28 found "Gallery" next to "Klik" confusing and its icon odd. A hover on the taskbar icon shows the gallery's thumbnail while it is open (Henning: "perfect").

**Welcome and pin to taskbar (1.2.0, Built, browser-tested, untested on Windows).** The first plain start after installing opens the gallery; from 1.2.2 every plain start does (installer's "Run Klik", Start menu, taskbar icon; never a start at login or `--shot`), so the one-time welcome marker is gone. While Klik is not on the taskbar, the gallery shows one quiet line: "Pin Klik to the taskbar, one click to your screenshots", with a small x to hide it for good. A click on it asks Windows for its own "Pin to taskbar?" prompt (`TaskbarManager.RequestPinCurrentAppAsync`); after Yes the line goes. Windows does not let an app pin itself or an installer ask, so this is the shortest honest path (Microsoft Learn, "Pin your app to the taskbar", checked 2026.11.28; the Limited Access token requirement is gone from Windows builds 26100.7705 and 26200.7705). Where Windows does not offer the prompt, the line says how to pin from the Start menu instead. It works because the Start menu shortcut and the running Klik share the app id `dk.rtpm.klik` (Tauri's installer sets it on the shortcut). Drag a screenshot out of the gallery into another program (Claude, Teams, Outlook, a folder) to use it there (Built, works on Windows, Henning 2026.11.28: "important"). Keep it working: it rides on the browser's own image drag, so a change to the gallery's images or the window's drag-and-drop setting can break it. "New screenshot" is the one yellow button; from 1.2.0 it shows the hotkey Klik actually got (normally `Ctrl+Alt+S`, or the first free fallback, the same label as in the tray menu), so people learn they need not open the gallery for a screenshot. The code stays; `STUDIO` in `app/src/flags.ts` and `SHOW_STUDIO` in `lib.rs` bring it back. While hidden: no Studio button or `S` key in the editor, no Studio items in the tray menu or the jump list. A click on the Klik icon in the taskbar or Start menu opens the gallery (1.2.2; before, a screenshot); a left-click on the tray icon still takes a screenshot.

A second window of Klik, ported from the separate Klik Content app (old repo, PR #4 and #5) so all of Klik is one app and one installer. Requirement numbers S1 to S7 carry over Klik Content's C1 to C8.

**S1. One app (was C1, "separate app"): Built.** Studio is a window of Klik. It reuses Klik's screenshot folder `Pictures\Klik`, the MCP server (F13) and the handoff inbox (F14). Two ways in:
- From the editor (Built, 0.2.2): the "Studio" button (key `S`, shown in its tooltip only, so the button stays short) next to "Done" closes the editor, opens Studio and adds the screenshot just taken, with its markings, as a new slide. One click. The button is white, so "Done" stays the one yellow action, and it is never needed in the normal capture flow, so the click budget for tasks 1 and 2 (section 4) is unchanged. Reason for the new button: Windows hides new tray icons, so the only other way in took three clicks on a hidden icon (found in Henning's test 2026.11.17).
- From the tray icon: left-click (0.2.4), or "Klik Studio" in the right-click menu, to work on a deck without a new screenshot. One click.
- From the taskbar or Start menu (0.2.5): a click on the Klik icon opens Studio. One click.
- Studio's "New screenshot" button above the gallery (Built, 0.2.5): Studio hides, the editor opens on the monitor under the mouse, and Studio comes back when the editor closes, with the new screenshot in the gallery. White, so Export stays the one yellow action. Reason: a screenshot without the hotkey.

**S1a. Gallery with re-edit: Built (0.2.3).** Studio's screenshot gallery (newest 60 in `Pictures\Klik`) has two actions per screenshot, each one click: click the picture to add it as a slide, or click the pencil to reopen it in the editor. The reopened screenshot sits in the middle of the screen (an Ink backdrop before 1.0.0, see F5), already selected, so the next drag marks it. Every change saves over the same file and Studio redraws the slides that use it. ✕ puts the original back instead of deleting the file. Markings already in a file are part of the picture: new ones go on top, old ones cannot be moved or removed. Henning asked for a chooser after the Studio button (deck or gallery); it was left out because it costs an extra click on the most common path, and the gallery gives both choices inside Studio (decided 2026.11.17).

**S2a. Slide overview: Built (0.2.7, browser-tested; drag fixed in 0.2.8).** The slide list shows small drawings of the real slides (three per row for 4:5, two for 16:9) instead of text rows, because 30 rows of "[What this screen shows]" could not be told apart (Henning 2026.11.22). Drag a slide to change the order; `Alt`+arrow moves the selected one, arrows select. `Del` or the x on a slide deletes it at once, and the note offers Undo for 8 seconds instead of asking first. A screenshot already in the deck carries its slide number in the gallery, and clicking it selects that slide instead of adding a copy. "Other slides need fixing" lists slide numbers you can click. The up, down and Delete buttons are gone. 0.2.8: the Studio window turns off Tauri's own file drop (`dragDropEnabled: false`), which on Windows swallowed the drag (Windows test 2026.11.22); untested on Windows.

**S2b. Highlight by clicking words: Built (0.2.7, browser-tested).** The highlight is picked by clicking words in the headline (and in the body on rule slides): click a word to highlight it, a neighbour to extend, an end word to drop it. No typing, so it always matches. The check ignores case, so a highlight typed or written by Claude as "Project" matches "project".

**S2. Studio window (C2): Built.** Recent screenshots from `Pictures\Klik` (newest 60); one click adds a screenshot slide. Slide kinds: cover (dark), screenshot (light), rule (light), text (light), closer (dark). A rule slide gets "Rule n of N" and the big indigo number automatically, a body with one indigo span, and an "In practice" line. Per slide: tag, headline, highlight, body, screenshot. Reorder, delete, add rule or text slide. The deck is saved automatically on the PC.

**S3a. Profile on the card: Built (0.2.7, browser-tested).** The profile form left the slide column. Click your name or photo on the slide (the pointer shows it is clickable), or "Add your name and photo" under a slide that still shows the placeholder, and the profile opens in the right panel while the slide stays visible. "Done" or `Esc` goes back to the slide fields. It stays filled after a restart. 0.2.8: the preview keeps its 4:5 or 16:9 shape in a wide window (it was stretched to the full width with the height cut, so slide and screenshot looked squeezed and the click missed the name; Windows test 2026.11.22). Reason: the profile is typed once, so it should not take room on every visit (Henning 2026.11.22).

**S3b. Large portrait on the cover: Built (0.2.7, browser-tested, 4:5 only).** With a photo, the cover can show it small (the card, default) or as a large portrait standing at the bottom right, with name, title and experience beside it and "Swipe →" above the name. Works best with a PNG whose background is removed; Klik does not remove backgrounds (Gen 2 idea). 16:9 keeps the card.

**S3. Profile (part of C2): Built, changed.** Name, title, experience line, photo and an optional light logo for the closer. All are kept only on the user's PC and never in the repo. Because Klik is public, the defaults are placeholders (`[Your name]`, `[Your title]`) instead of Henning's details, and the RTPM logo is not shipped: each user adds their own logo once (Henning adds the RTPM wordmark).

**S4. Two formats (C3): Built.**

| Format | Size | Use | Layout |
|---|---|---|---|
| 4:5 carousel | 1080 × 1350 per page | LinkedIn document post | One column. Nothing essential below y 1170 |
| 16:9 slides | 1920 × 1080 per page | Demo, user walkthrough, website | Text left, screenshot right. Its own layout, never a crop of 4:5 |

**S5. Brand checks (C4): Built.** Slides follow the approved RTPM V2 carousel template (brand guide section 5b, 2026.11.16): cover with soft indigo glow, kicker, headline, subtitle, "Swipe →" right-aligned in light blue, and the profile block; interiors with a round headshot, name and page "3/8" in indigo; rule slides as above. Fonts: Barlow Semi Condensed 700/600 for headlines and "Swipe", Inter for the rest (bundled). One highlight per slide: gold on dark, indigo on light. Text shrinks to the phone floors (headline 64 px, body 36 px, labels 30 px) and is flagged if it still does not fit. Also flagged: em-dashes, URLs, a highlight not taken from its text, more than 4 highlighted words, headline outside 4 to 8 words, body over 25 words, any number outside a `[placeholder]` (must come from an approved source), "AI-powered" or "unique" in a headline, a rule slide without "In practice", carousel length outside 6 to 9. The glow values are a proposal until the brand system fixes them.

*Two brands, kept apart:* the Studio window uses the RTPM **product** brand like the rest of Klik (Inter, light, tokens in `app/src/styles.css`). The slides use the RTPM **content** brand (Barlow Semi Condensed + Inter, navy and paper grounds); those tokens live only in `app/src/studio/render.ts` and are used only on slide canvases.

**S6. Export (C5): Built.** One PDF (`Carousel.pdf` or `Slides.pdf`, Danish names on Danish Windows) plus one PNG per slide in `Pictures\Klik\Studio\<date> <title> <format>\`. The folder opens when done. A person always presses Export.

**S7. Claude writes the story (C6): Built, untested with Claude Desktop.** The user writes the audience and angle and copies a brief to Claude Desktop. With the Klik connector, Claude looks at the screenshots and saves a draft with `handoff_write`: a fenced `klik-deck` JSON block (format, title, angle, slides). Studio lists drafts from the inbox and loads one with one click; without the connector the user can paste Claude's JSON. Claude never edits screenshots or files.

- **Accept when:** in Claude Desktop, one pasted brief gives a draft that loads in Studio and exports with only light edits; and Henning makes one carousel from his own captures and exports it on Windows.

**Open in Studio**

| # | Question or gap |
|---|---|
| SQ1 (was CQ1) | Should Claude be able to start an export itself (a write tool in klik-mcp), or should a person always press Export? Today a person always exports. |
| SQ2 (was CQ2) | ~~Merge the content maker into Klik or keep two apps?~~ Decided 2026.11.17: one app (S1). |
| SQ3 (was CQ3) | ~~Role line in the profile chip~~ Decided 2026.11.16: title plus experience line, now user settings (S3). |
| SQ4 | **Screenshot crop for phones: Open.** A full screenshot in a 904 px card makes app text about 5 pt on a phone. Studio needs a crop step to the relevant area. |
| SQ5 | Recording to post (was C7) is F15. |

### F17. Copy text from a screenshot: Should, Planned

Henning 2026.11.30, from Text actions in Windows' Snipping Tool.

- One toolbar button (key `O`) finds the text in the screenshot, marks each line and copies all of it as plain text at once. Drag over lines to copy only those instead. Done reads "✓ Copied" each time. No menu and no extra copy key. `Esc` leaves text mode.
- `O` for OCR, and "ord" (words) in Danish. `Ctrl+C`, `Ctrl+X` and `Ctrl+V` keep the meaning they have in every program (Henning 2026.11.30); in the editor `Ctrl+C` still copies the image.
- Recognition runs on the PC with Windows' own engine (`Windows.Media.Ocr`), in the languages installed in Windows. Nothing leaves the PC.
- Also on a long screenshot.
- **Accept when:** a screenshot of an Outlook mail gives its text, pasted into Notepad with the line breaks kept, in 1 key; English and Danish text, æ, ø and å included.

## 4. Click budget

These targets are the pass/fail test. Henning does each task in Snagit and in Klik. Klik passes when every task needs fewer clicks than Snagit and no task shows a dialog.

| Task | Klik flow | Target |
|---|---|---|
| Area screenshot into Teams | `Ctrl+Alt+S` → drag → `Ctrl+V` in Teams | 1 drag |
| Screenshot with steps 1–3 | `Ctrl+Alt+S` → drag → `A` → 3 drags → `Ctrl+V` | 1 + 3 drags |
| 10-step guide | hotkey → your 10 clicks → hotkey | 0 extra clicks |
| Video with indigo cursor | hotkey → drag → … → hotkey | 1 drag |
| Long page | `Ctrl+Alt+S` → drag → wheel down → `Esc` | 1 drag, 0 clicks |
| Screenshot as a Studio slide | `Ctrl+Alt+S` → drag → markings → `S` | 1 drag, 0 clicks (or 1 click on "Studio") |
| Older screenshot into the deck | in Studio: click it in the gallery | 1 click |
| More markings on an older screenshot | in Studio: pencil → mark → `Esc` | 1 click |
| See earlier screenshots (gallery) | click the Klik icon on the taskbar | 1 click |
| Screenshot in a screenshot (1.3.0) | copy an image → `Ctrl+Alt+S` → drag → `Ctrl+V` | 1 drag, 0 clicks |
| Earlier screenshot onto this one (1.3.1) | `G` → drag it across | 1 drag, 0 clicks |
| Room around the screenshot (1.3.1) | `W` | 0 clicks |
| Screenshot without the hotkey | Klik icon → "New screenshot" → drag (or left-click the tray icon → drag) | 2 clicks + 1 drag (tray: 1 click + 1 drag) |
| Copy the text in a screenshot (planned, F17) | `Ctrl+Alt+S` → drag → `O` (or then drag over lines) | 1 drag, 0 clicks |

## 5. Non-functional requirements

- **Platform:** Windows 11 first. Mac is out of scope for now.
- **Speed (targets, not yet measured):** editor visible in under 0.3 seconds after the hotkey, and Esc to clipboard in under 0.5 seconds on a 4K monitor.
- **Screens:** several monitors with different scaling must work. The capture follows the mouse.
- **Storage (Built, 0.2.1):** everything Klik saves is under `Pictures\Klik\`: screenshots in the folder itself, handoffs in `Inbox\`, Studio exports in `Studio\`. Klik never writes to Documents, because on a work PC that folder is often redirected to a client or project folder (found on Henning's PC 2026.11.17). File names are `Klik YYYY.MM.DD HH.MM NNN.png`, for example `Klik 2026.11.17 19.30 001.png`; NNN counts up through the day. A dot separates hours and minutes because Windows does not allow a colon in a file name. Older files named `Klik YYYY-MM-DD HHMMSS.png` are still read. A handoff inbox left in `Documents\Klik\Inbox` by 0.2.0 is not moved.
- **Privacy:** no telemetry. No network calls except F9 and F15, and only when the user starts them. Klik Studio (F16) makes no network calls; Claude only sees what the user's own Claude connection asks for.
- **Language:** English user interface, and Danish when Windows runs in Danish (decided 2026.11.17). Few words, so keeping both costs little. Studio has a small, grey EN/DA switch in its top bar (Built, 0.2.3; made quiet in 0.2.4, as it is a setting), because Studio has the most text; the choice also applies to the editor. The tray menu still follows Windows.
- **Install:** no admin rights needed, from the NSIS installer or the Microsoft Store.

## 6. Out of scope for the MVP

Webcam-only recording, GIF export, cloud sharing links, team review and comments, OCR (copying text from images), automatic redaction, templates, stamps, a library or gallery, and Mac.

## 7. Clean-room rule

Klik copies Snagit's ideas, not its code or look. It is built from public descriptions and observed behaviour. No decompiling or reverse engineering of Snagit's software, and no use of TechSmith's name, icons, sounds or UI assets. Snagit's licence terms and trademarks apply. This is not legal advice: check with a lawyer before selling Klik.

## 8. Open questions

| # | Question | Why it matters |
|---|---|---|
| Q1 | ~~Product to sell, or internal tool?~~ Decided 2026.11.17: free and open source (MIT) for anyone, to show what RTPM can do | - |
| Q2 | ~~Chrome extension or Windows app first?~~ Decided 2026.11.15: standalone Windows app only | - |
| Q3 | Highlighter: was "marker" meant as a yellow highlighter (built) or a red pen? | The default tool |
| Q4 | ~~Danish only, or Danish and English?~~ Decided 2026.11.17: English, plus Danish on Danish Windows | - |
| Q5 | Whose Claude account pays for F9, and where do client guides get stored (local folder, SharePoint)? | Cost and client data rules |
| Q7 | F15: which voice and AI services, and who pays? Is an AI voice used at all on client-facing demos? | Cost, consent and how an AI voice is labelled |
| Q6 | Do most of Henning's AI sessions run in Claude Desktop and Claude Code on the PC, or in the browser and on the phone? | F13 and F14 only work locally without the Drive bridge |

## 9. Source of these wishes

Henning's messages in the Claude Code sessions of 2026.11.13–17. The earlier build plan and Snagit research are in the history of `PLAN.md` (removed when Klik moved to this repo).
