# StarTrekRoom

Networked, LCARS-inspired touch kiosks for a starship-themed escape room.

Players crew a starship bridge. Four Android tablets act as bridge stations
(**Captain**, **Navigation**, **Engineering**, **Science**) and a large TV acts
as the **Main Viewer**. Every screen shares one live story state, so an action
on one station (rerouting power, plotting a course, scanning an anomaly)
immediately changes what the other stations and the viewer show. The crew has
to cooperate across stations to solve the mission before time runs out.

> Styling is original and *LCARS-inspired* (rounded elbows, colored bars,
> condensed type, chirps). No trademarked logos, artwork, fonts, or audio are
> copied from any franchise.

---

## Stations

| Station | Role in play | Example interactions |
|---|---|---|
| **Captain** | Mission overview, authorizations, comms | Read mission briefs, approve risky actions (two-key style), open hailing channels, see crew status |
| **Navigation (Helm)** | Course and speed | Plot a course on a star map, set warp/impulse, evasive maneuvers, docking alignment puzzle |
| **Engineering** | Power and repairs | Route power between systems (sliders), fix damaged conduits (pattern puzzle), keep the core stable |
| **Science** | Sensors and analysis | Scan objects, decode signals, match spectra, identify lifeforms |
| **Main Viewer** (TV) | Shared "window" and story beats | Starfield, planets, incoming hails, red alert, countdowns, cutscenes |
| **Game Master console** (staff only) | Run the room | Start/pause/reset, push hints, skip a puzzle, trigger events, see every station live |

Puzzles are designed so no station can finish alone: e.g. Science finds a
frequency, Engineering must route power to the deflector at that frequency,
Navigation holds position, and the Captain authorizes the burst.

---

## Proposed architecture

```
                 ┌──────────────────────────────────────┐
                 │  Game server (mini PC / Raspberry Pi) │
                 │  Node.js: HTTP + WebSocket            │
                 │  - authoritative story state machine  │
                 │  - serves all station web pages       │
                 │  - optional: sound, lights, props I/O │
                 └───────────────┬──────────────────────┘
                     local Wi-Fi │ (dedicated router, no internet needed)
     ┌───────────┬───────────┬───┴───────┬────────────┬──────────────┐
  Captain     Navigation  Engineering   Science    Main Viewer     GM console
  tablet       tablet       tablet      tablet    (TV via HDMI)   (phone/laptop)
```

### Why a small local server (recommended)

* **One source of truth.** The server owns the game state and the story
  state machine. Tablets only send *intents* ("set power to shields 60%") and
  render the state they receive. A tablet that reboots just reconnects and
  redraws; nothing is lost.
* **Reliable.** A mini PC or Raspberry Pi 5 on a dedicated router is far more
  stable than making a tablet act as a server (Android aggressively sleeps
  background apps).
* **Drives the TV directly.** The server (or a cheap mini PC) plugs into the
  TV over HDMI and shows the Main Viewer page full screen. Samsung's own
  community forums report that the Galaxy Tab A8 does **not** output video over
  USB-C, so the viewer should not depend on a tablet's HDMI. The viewer can
  still be "controlled" from a tablet: the control tablet sends commands, the
  server updates the viewer.
* **Room integration later.** The same server can drive Bluetooth speakers,
  smart lights (red alert), maglocks, or buttons via GPIO/relays.

**Alternative considered:** one tablet acts as host. Possible (e.g. a native
app embedding a WebSocket server), but fragile on Android and makes that one
tablet a single point of failure. Not recommended for a commercial room.

### Tablets

* Each tablet runs a kiosk browser (e.g. Fully Kiosk Browser) or a small
  WebView kiosk app (the *Room Kiosk* app in [`../NFCVideoPlayer`](../NFCVideoPlayer/README.md)
  already handles kiosk lock-down on the Tab A8 and could be reused) locked to one URL, e.g. `http://bridge.local:8080/station/engineering`.
* Screen kept awake, navigation bar hidden, auto-reconnect on Wi-Fi drop.
* Station identity comes from the URL, so any tablet can be swapped in.

### Software stack (proposed)

* **Server:** Node.js + TypeScript, `ws` (or Socket.IO) for real-time sync,
  simple JSON state, story defined as data (scenes, triggers, conditions).
* **Clients:** plain HTML/CSS/JS (or a light framework), one shared LCARS
  component library, one page per station. Works offline, no build tooling
  needed on the tablets.
* **Audio:** Web Audio for button chirps and alerts per station; ambient
  bridge hum and story audio from the server/TV.

### Sync protocol (sketch)

```jsonc
// client -> server
{ "type": "hello",  "station": "engineering" }
{ "type": "action", "station": "engineering", "action": "setPower",
  "payload": { "system": "shields", "level": 60 } }

// server -> all clients
{ "type": "state", "version": 42, "state": { "scene": "ion_storm",
  "power": { "shields": 60, "engines": 25, "sensors": 15 },
  "alert": "yellow", "timer": 1835, "...": "..." } }
{ "type": "event", "name": "hail_incoming", "target": ["captain", "viewer"] }
```

The server validates each action against the current scene, updates state,
checks story triggers (e.g. "shields >= 60 and course locked -> advance to
next scene"), and broadcasts the new state.

---

## Planned folder layout

```
StarTrekRoom/
  server/          game server, state machine, story runner
    story/         mission scripts as data (written later)
  clients/
    shared/        LCARS-style CSS, components, socket client, sounds
    captain/  navigation/  engineering/  science/  viewer/  gm/
  docs/            hardware setup, tablet kiosk setup, room wiring
```

## Roadmap

1. **Prototype:** server + 5 stub pages that share state live, to prove sync.
2. **LCARS UI kit:** reusable original components (frames, buttons, bars, readouts).
3. **Station mechanics:** power routing, star map, scanner, captain authorizations.
4. **Game Master console:** start, reset, hints, overrides, live view.
5. **Story:** mission script, puzzles, pacing for a 60-minute room.
6. **Hardware:** router, server box, TV, tablet mounts, sound and lighting.
7. **Hardening:** reconnect logic, watchdogs, one-button reset between groups.

## Status

Concept and architecture only. Story writing comes later.
