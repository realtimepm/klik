# Klik.msix: the Microsoft Store package

Every CI build (`.github/workflows/build.yml`) makes `Klik.msix` next to the NSIS installer. The Store signs it, so it is uploaded unsigned. Written 2026.11.28 for Klik 1.2.0. Nothing has been submitted.

| Artifact on the Actions run | What | Where it goes |
|---|---|---|
| `Klik-windows` | NSIS installer and `Klik.mcpb`, as before | GitHub Release, README link |
| `Klik-msix` | `Klik.msix`, unsigned | GitHub Release when `release` is set; Ranjith uploads it to Partner Center |
| `Klik-msix-sideload-test` | `Klik-test.msix`, signed with a throwaway test certificate, and `Klik-test.cer` | Only for a test on a PC; kept 14 days; never in a release |

## How it is built

`app/msix/pack.ps1` takes `klik.exe` and `klik-mcp.exe` from `tauri build`, the logos from `app/src-tauri/icons/`, and the manifest `app/msix/AppxManifest.xml`. It draws sharp taskbar icons (16 to 256 px) from `icon.png`, builds `resources.pri` with `makepri`, and packs with `makeappx` from the Windows SDK on the runner. The version is `tauri.conf.json`'s `X.Y.Z` plus `.0`.

`app/msix/smoke-test.ps1` then unpacks the package, signs a copy with a test certificate, installs it on the runner, asks `klik-mcp.exe` for an MCP `initialize` through its alias, and uninstalls it. The build fails if any step fails.

What the manifest declares:

- **Klik** (`klik.exe`), full trust (`runFullTrust`), in the Start menu.
- **Start at login**: a startup task, on after the first start. The user turns it off in Settings > Apps > Startup or in Task Manager. Klik knows a start at login from Windows' activation kind and stays quiet in the tray (no screenshot, no gallery).
- **klik-mcp.exe** for Claude Code, with the alias `klik-mcp.exe` in `%LOCALAPPDATA%\Microsoft\WindowsApps`. Not in the Start menu.
- Languages English and Danish, Windows 10 1809 or later, x64.

## What changed against 164-KNW's plan

Checked on Microsoft Learn 2026.11.28.

| 164-KNW assumed | Now |
|---|---|
| Use Microsoft's `winapp` CLI, which has a Tauri guide | The guide exists. `winapp` is in public preview, so CI uses `makeappx` and `makepri` from the Windows SDK instead: generally available, already on the runner, same package. `winapp` stays an option for local tests. |
| The Store signs MSIX | Confirmed ("Microsoft Store readiness checklist"): no code-signing certificate needed. |
| The install path moves away from `%LOCALAPPDATA%\Klik` | Confirmed. The MSIX install folder is versioned and changes with every update, so Claude Code uses the alias, whose path stays the same. |
| Not covered | A packaged app must not set its own app id (`SetCurrentProcessExplicitAppUserModelID`) or the jump list disappears. Klik now leaves the id to Windows when it runs from the package; the NSIS install keeps `dk.rtpm.klik`. |
| Not covered | Start at login needs one start by the user before it takes effect. |
| Not covered | `runFullTrust` is a restricted capability: Partner Center asks why at submission (text below). A privacy policy URL is always required for desktop apps. |

## Sideload test on Henning's PC

The package from a pull request or `main` has placeholder identity values (`PLACEHOLDER.Klik`, `CN=PLACEHOLDER-PUBLISHER`). That is fine for this test.

1. Quit Klik in the tray and uninstall the normal Klik (Settings > Apps > Installed apps > Klik > Uninstall). Two Kliks would fight over the hotkey. Screenshots in `Pictures\Klik` stay.
2. On the Actions run of the build to test (Actions > Build > the run > Artifacts), download `Klik-msix-sideload-test` and unzip it.
3. Trust the test certificate. Open PowerShell **as administrator** in the unzipped folder:

   ```powershell
   Import-Certificate -FilePath .\Klik-test.cer -CertStoreLocation Cert:\LocalMachine\TrustedPeople
   ```

4. Double-click `Klik-test.msix`, then **Install**. Or in a normal PowerShell:

   ```powershell
   Add-AppxPackage .\Klik-test.msix
   ```

5. Run the checks below.
6. Clean up: Settings > Apps > Installed apps > Klik > Uninstall, then remove the certificate (admin PowerShell):

   ```powershell
   Get-ChildItem Cert:\LocalMachine\TrustedPeople | Where-Object Subject -eq "CN=PLACEHOLDER-PUBLISHER" | Remove-Item
   ```

   Then reinstall the normal Klik from the README link.

Each build makes a new test certificate, so a newer `Klik-test.msix` needs its own `Klik-test.cer` imported.

### What to check

| # | Check | Pass |
|---|---|---|
| 1 | Start Klik from the Start menu | The gallery opens once, with the pin line |
| 2 | Pin line, then Yes in Windows' prompt | Klik is on the taskbar; the line goes |
| 3 | Hotkey (`Ctrl+Alt+S`) | Frame an area; the editor opens; the image is on the clipboard and in `Pictures\Klik` |
| 4 | Editor: mark, text box, `G` for the gallery | All work as in the NSIS build |
| 5 | Tray icon: left-click and the right-click menu | Screenshot, gallery, folders, feedback and Quit work |
| 6 | Right-click the pinned taskbar icon | Only Windows' own items (Klik, Unpin, Close), no "Gallery" (1.2.1) |
| 7 | Click the pinned taskbar icon while Klik runs | The gallery opens (1.2.2), and no second taskbar button |
| 8 | Restart the PC and log in | Klik is in the tray with no window and no screenshot; the hotkey works. Settings > Apps > Startup lists Klik, on |
| 9 | Claude Code: `claude mcp add --scope user klik -- "$env:LOCALAPPDATA\Microsoft\WindowsApps\klik-mcp.exe"`, then ask "What does my latest screenshot show?" | Claude describes the latest screenshot |
| 10 | Uninstall | Klik is gone from Start, tray and Startup; screenshots stay |

If check 6 or 7 fails, the app id handling in `lib.rs` (`set_app_id`, `set_jump_list`) is the place to look. If check 8 takes a screenshot at login, the activation kind check (`package_start`) is.

## What Ranjith enters in Partner Center

1. **Reserve the name** "Klik" (Apps and games > New product > MSIX or PWA app). If it is taken, reserve another and set `MSIX_DISPLAY_NAME` to it (step 3).
2. **Product identity** page (Product management > Product identity): copy three values.
3. **Repository variables** in GitHub (Settings > Secrets and variables > Actions > Variables > New repository variable). They are not secret.

   | Variable | Value from Product identity | Default until set |
   |---|---|---|
   | `MSIX_IDENTITY_NAME` | Package/Identity/Name | `PLACEHOLDER.Klik` |
   | `MSIX_PUBLISHER` | Package/Identity/Publisher (starts with `CN=`) | `CN=PLACEHOLDER-PUBLISHER` |
   | `MSIX_PUBLISHER_DISPLAY_NAME` | Package/Properties/PublisherDisplayName | `Real Time Project Management` |
   | `MSIX_DISPLAY_NAME` | The reserved name, only if not "Klik" | `Klik` |

4. **Build with the real identity.** Henning runs a release as usual (CLAUDE.md, "Release"). The release then carries `Klik.msix` with the real identity. Check the build log: the "Pack Klik.msix" step prints the identity and warns if a placeholder is left.
5. **Submission** (Start submission):
   - Packages: upload `Klik.msix` from the release. Each new upload needs a higher version than the last.
   - Restricted capabilities, `runFullTrust`: "Klik is a desktop screenshot tool built with Tauri (Win32). It needs full trust to register a global hotkey, capture the screen under the mouse, put images on the clipboard, show a tray icon and save screenshots to Pictures\Klik."
   - Notes for certification: "No account needed. After install Klik opens its gallery. Press Ctrl+Alt+S (or the hotkey shown on the gallery's New screenshot button), drag over an area, mark it, press Esc. The image is on the clipboard and in Pictures\Klik. Klik stays in the system tray."
   - Store listing, screenshots and app tile logo: `docs/store/` (`listing-en.md`, `listing-da.md`, `screenshots.md`, `logos/app-tile-300.png`).
   - Privacy policy URL: in `listing-en.md`, Properties.
6. Submit. Do not distribute `Klik.msix` outside the Store.

## Known limits and risks

- **WebView2.** The NSIS installer installs Microsoft's WebView2 runtime when it is missing; the MSIX cannot. Windows 11 and up-to-date Windows 10 ship it, so this matters only on old Windows 10 PCs. [placeholder: decide whether the listing names it as a requirement]
- **Both installs at once.** The NSIS and the Store Klik can be installed side by side but should not run together. The Store version is meant to replace the NSIS one for Store users; nothing migrates automatically, and none is needed because screenshots live in `Pictures\Klik`.
- **Private app data.** In the package, Klik's `%APPDATA%` and `%LOCALAPPDATA%` writes (the welcome marker, the WebView2 profile) go to the package's own folder and are removed on uninstall.
- **Start at login is on by default** in the Store version, because the hotkey only works while Klik runs. The NSIS version still has no start at login (SPEC F11). If Henning wants it off by default, set `Enabled="false"` in `app/msix/AppxManifest.xml`.
- Untested on Windows by a person: everything in "What to check". CI covers packing, schema, install, the alias and uninstall only.
