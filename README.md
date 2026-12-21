# TV Home

A calm, custom home screen for a Samsung Tizen TV — built for a **UE43CU8000 (Tizen 9)**.

- Large 24-hour clock with the date and live **Newark-on-Trent** weather
- **Weather-reactive scenery** that drifts gently and changes with the weather and time of day (rain/snow effects included)
- A favourites dock: **Netflix · YouTube · Prime Video · Disney+ · Mac (HDMI 2) · All apps**
- **All apps** grid read straight from the TV, launched by their real app IDs
- Dims to an **ambient clock** when idle; any key wakes it
- Remote-first: arrows move, **Enter** opens, **Back** goes back

It installs as a **TizenBrew app module** — no root, no Samsung certificate, no Tizen Studio. Fully reversible: remove the module to undo.

---

## Try it first (on this computer)

Open `index.html` in any browser. Click in, then use **← →**, **Enter** and **Esc** like a remote. (Weather needs internet; the app tiles show a "would open…" message in a browser and only launch real apps on the TV.)

## Customise

Everything you're likely to change is in the `CONFIG` block near the top of `index.html`:

- `location` — weather city/coordinates
- `favourites` — which tiles, in what order (and `match` = the app name to launch)
- `idleSeconds` — how long before ambient mode (set to `300` for 5 minutes on the TV)
- `clock24h` — 24- or 12-hour clock

---

## Install on the TV (TizenBrew, no root)

> Your TV is `192.168.10.18`. This Mac is `192.168.10.184`. Developer Mode is already on.

### Step 0 — Put this folder on GitHub
TizenBrew app modules are loaded from a public GitHub repo (as `owner/repo`). Create an **empty public repo**, then from this folder:

```bash
cd ~/Downloads/tv-home
git init && git add . && git commit -m "TV Home launcher"
git branch -M main
git remote add origin https://github.com/<you>/tv-home.git
git push -u origin main
```

Tag a release so TizenBrew can pin a version (optional but recommended):

```bash
git tag v1.0.0 && git push origin v1.0.0
```

### Step 1 — Install TizenBrew itself
1. Download the **TizenBrew Installer (Desktop)** for macOS: https://github.com/reisxd/TizenBrewInstaller/releases/latest
2. On the TV: **Apps** → type `12345` → Developer Mode **On** → **Host PC IP** = `192.168.10.184` (this Mac) → OK → **reboot the TV**.
3. Run the installer on the Mac, select the TV, click **Install TizenBrew**.
   On Tizen 9 it will ask you to **sign in to your Samsung account** once — that signs *TizenBrew* for your TV. (TV Home itself needs no certificate.)

### Step 2 — Point Developer Mode back to the TV
Apps → `12345` → set **Host PC IP** to `127.0.0.1` → OK → **reboot**.
(TizenBrew requires this; if it's left pointing at a PC, modules won't start.)

### Step 3 — Add TV Home
1. Open **TizenBrew** on the TV.
2. **Module Manager** → add a module → enter `<you>/tv-home` (or `<you>/tv-home@v1.0.0`).
3. Launch **TV Home**.

The first time it sends a remote/launch action the TV may ask to allow it — accept once.

---

## Notes & tuning (done on first run on the TV)

- **App launching** reads the TV's installed apps and matches by name, so your real Netflix/YouTube/etc. launch. If one doesn't match, tweak its `match` in `CONFIG`.
- **The Mac (HDMI 2) tile** uses a firmware-specific input-switch call. If it opens the wrong input, change `source` on the `mac` entry in `CONFIG` (HDMI1 ≈ 13, HDMI2 ≈ 14, HDMI3 ≈ 15 on this chassis).
- **Making it the Home button** (so the remote's Home key opens TV Home) needs the temporary-root route (Vetro) — a separate, optional step we discussed. This module on its own opens from the TizenBrew tile / on launch.

## Uninstall

Remove the module in TizenBrew's Module Manager. To remove TizenBrew too, delete it from the TV's Apps screen. Nothing in the TV's firmware is changed.

---

Independent hobby project, not affiliated with Samsung. App names shown are for identification only. Built on the no-root [TizenBrew](https://github.com/reisxd/TizenBrew) system.
