# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

This repo holds several independent projects that share nothing at build or run time:

| Path | Project | Stack | README |
|---|---|---|---|
| `ChatBotAdmin/`, `ChatBotServer/`, `SampleApplication/` | Mentor Chatbot platform | .NET 9 / .NET 4.8 | `CHATBOT.md` |
| `orchards-at-greentree/` | The Orchards Trash & Recycling phone app | React Native (Expo SDK 57), iOS + Android | `orchards-at-greentree/README.md` |
| `DocBot/` | Doc Chatbot homebrew prototype | Python, Ollama, Chroma | `DocBot/README.md` |
| `NFCVideoPlayer/` | NFC Video Player: escape room card video kiosk (Galaxy Tab A8) | React Native (Expo SDK 58), Android only | `NFCVideoPlayer/README.md` |
| `StarTrekRoom/` | Starship escape room: networked LCARS-inspired tablet stations + main viewer (concept stage) | Planned: Node.js + WebSocket server, browser kiosk pages | `StarTrekRoom/README.md` |
| `docs/` | Static privacy policy and support pages for the phone app's store listings (served by GitHub Pages from `main` `/docs`) | HTML | — |

## README maintenance

The root `README.md` is just an index linking to each project's own README. Keep each project's README current with that project's code:

- **ChatBot**: after any ChatBot code change that affects user-facing behaviour, new capabilities, configuration, architecture, or the embed/deployment workflow, update `CHATBOT.md`. This includes (but is not limited to): new pages or API endpoints, changes to `appsettings.json` keys, changes to the widget embed contract, new rate-limit or kill-switch behaviour, and changes to the processing pipeline.
- **NFC card videos**: after any change to user-facing behaviour, the hardware setup, the saved config shape, or the build process, update `NFCVideoPlayer/README.md`.
- **StarTrekRoom**: after any change to stations, the sync protocol, the architecture, or hardware setup, update `StarTrekRoom/README.md`. Styling must stay original and LCARS-inspired: no copied trademarked logos, artwork, fonts or audio.
- **Phone app**: after any change to the app's user-facing behaviour, the `schedule.json` format or validation rules, settings, localization, the release/version process, build configuration, or project layout, update `orchards-at-greentree/README.md`. If a change affects what data the app stores or sends, or how users get support, also update `docs/privacy-policy.html` / `docs/support.html`.

---

# ChatBot platform

## Commands

```bash
# Build
dotnet build ChatBotAdmin/ChatBotAdmin.csproj
dotnet build ChatBotServer/ChatBotServer.csproj

# Run (start Admin first — it owns migrations)
dotnet run --project ChatBotAdmin --urls "http://0.0.0.0:5021"
dotnet run --project ChatBotServer --urls "http://0.0.0.0:5017"

# EF Core migrations (always run from repo root, always target ChatBotAdmin)
dotnet ef migrations add <Name> --project ChatBotAdmin
dotnet ef migrations remove --project ChatBotAdmin
dotnet ef database update --project ChatBotAdmin
```

No .NET test projects exist in this repo.

## Architecture

### Three projects

| Project | Type | Purpose |
|---|---|---|
| `ChatBotAdmin` | Blazor Server (.NET 9) | Admin UI — upload docs, configure bots, monitor sessions and rate limits |
| `ChatBotServer` | ASP.NET Minimal API (.NET 9) | Public widget backend — handles chat requests, serves `chatbot.js` |
| `SampleApplication` | ASP.NET MVC 5 (.NET 4.8) | Demo site showing the single-script embed pattern |

### Shared SQLite database

Both .NET 9 apps point at the same `.db` file (`ChatBotAdmin/chatbotadmin.db`). **ChatBotAdmin owns all EF migrations**; ChatBotServer calls `db.Database.Migrate()` at startup to apply them. Never add migrations to ChatBotServer.

Both projects have parallel `Models/` and `Data/AppDbContext.cs` files that map to the same tables. When adding a new column, update both models and both `OnModelCreating` configs, then add the migration in ChatBotAdmin only.

### RAG pipeline (document → chat)

1. **Ingest** (`DocumentChatBotService.CreateAsync`): `.docx` uploaded → saved to `Uploads/` → `RunPipelineAsync` fires as a background `Task.Run`
2. **Chunk** (`DocumentChunkerService.Chunk`): OpenXml walks paragraphs in order; headings start new sections; sections are split into ~150-word chunks with 30-word overlap; images are extracted per-paragraph and attached to the chunk whose words came from that paragraph
3. **Embed** (`OllamaService.EmbedAsync`): each chunk text is sent to Ollama (`nomic-embed-text`); the float[] is serialized and stored in `DocumentChunk.Embedding`
4. **Retrieve** (`VectorSearchService.RetrieveAsync`): loads all chunks for a bot, scores by cosine similarity in-process (no vector DB), returns top-k
5. **Answer** (`ChatService.AnswerAsync`): embeds the question, retrieves chunks, builds a system prompt from `bot.Instructions` + `bot.ChatInstructions`, calls Ollama chat model; `[IMAGE: url]` markers in the LLM response are extracted and returned as a separate list

### Widget (`ChatBotServer/wwwroot/chatbot.js`)

Self-contained Shadow DOM widget. Key internals:
- Reads `data-org-id` from its own `<script>` tag at load time
- Calls `/api/info/{botId}` for branding; `/api/history/{botId}/{sessionToken}` to restore prior conversation (sessionToken persisted in `localStorage`)
- Calls `POST /api/chat/{botId}` for each message
- `applyBrandColor(hex)` replaces a hardcoded teal token (`#499CB4`) in all generated inline CSS via regex
- `formatAnswer(text)` is a block-level markdown renderer (tables, blockquotes, lists, headings, bold, italic, inline code)
- HTTP 429 and 503 responses are surfaced as readable chat bubbles, not error alerts

### Rate limiting (`RateLimitService` — singleton in ChatBotServer)

- Sliding window per `"{botId}:{clientIp}"` key; tracks minute / hour / day counts via a `ConcurrentDictionary<string, Queue<long>>`
- Config (RPM, RPH, RPD, `IsEnabled`, `ServiceEnabled`, `UnavailableMessage`) loaded from `RateLimitConfigs` table, cached 60 seconds
- `ServiceEnabled = false` is the kill switch — middleware returns 503 before any rate check
- `RequestLog` rows are written via a `Channel<T>` drain loop every 5 seconds; purged after 7 days
- **DI rule**: ChatBotServer registers only `AddDbContextFactory<AppDbContext>()` (no `AddDbContext`). The factory is singleton; it also implicitly registers a scoped `AppDbContext` for the endpoints. Never re-add `AddDbContext` alongside it — this causes a captive-dependency error at startup.

### Blazor patterns

- `@inject AppInfo AppMeta` is global via `Components/_Imports.razor` — use `@AppMeta.Name` everywhere for the product name; never hardcode "Mentor Chatbot"
- `AppInfo` reads `App:Name` from `appsettings.json`
- `StatusBadge` shared component maps `ProcessingStatus` → CSS pill class (`badge-pill-success`, `badge-pill-danger`, etc.)
- Pages that need interactivity declare `@rendermode InteractiveServer`
- Inside an `else { }` block in Razor, variables are declared as plain C# — no `@{ }` wrapper needed (already in C# context)
- The `/simulate/{botId}` page uses `@layout BlankLayout` (no sidebar/header) and injects the live `chatbot.js` script for testing

### Styling

`wwwroot/app.css` is a full custom design system — do not use raw Bootstrap color utilities for brand colors. Use CSS custom properties defined at `:root`:
- `--brand-primary: #3C6B85`, `--brand-accent: #499DB5`, `--brand-orange: #E27023`
- Alert classes (`alert-success`, etc.) are overridden to solid full-color with white text
- Breadcrumb nav (`article > nav[aria-label="breadcrumb"]`) uses a full-bleed gradient via negative margins on desktop
- Nav icons are CSS `background-image` SVG data URIs with `fill='%23499DB5'`; active items invert to white via `filter: brightness(0) invert(1)`

### File locations

- Uploaded `.docx` files → `ChatBotAdmin/Uploads/` (flat, GUID filename)
- Extracted images → `ChatBotAdmin/Uploads/images/{botId}/`
- Bot icon → `ChatBotAdmin/Uploads/images/{botId}/icon{ext}` (always same name, re-upload replaces)
- Both apps serve `/uploads/*` pointing at this same directory

---

# Orchards phone app (`orchards-at-greentree/`)

Trash, recycling and bulk-pickup calendar with local reminders for the Orchards at Greentree community (Evesham Township, NJ). One Expo/React Native TypeScript codebase builds both the iOS and Android apps. Store name is **The Orchards Trash & Recycling**; bundle ID / package is `com.theorchardstrashrecycling`. The app is deliberately *not* branded as an official HOA app: don't put the HOA name back into the store name or the package ID. The in-app header still shows the community name, read from `schedule.json`.

## Commands

Run all of these from `orchards-at-greentree/`:

```bash
npm install
npm start                    # Expo dev server + QR code (Expo Go)
npm run android / npm run ios  # dev build on a device or simulator (expo run:*)
npm run typecheck            # tsc --noEmit
npm run check-schedule       # validate src/data/schedule.json (exits non-zero on errors)
npm run fix-deps             # expo install --fix: realign deps to the SDK
npx expo-doctor              # config/dependency health check; keep it at all checks passed

eas build --platform all --profile production   # store builds (.aab / iOS store)
eas build --platform android --profile apk      # sideloadable test APK
eas build --platform ios --profile simulator    # iOS Simulator .app (Appetize previews)
eas submit --platform all                       # uses submit.production (ascAppId set for iOS)
```

There's no test runner. Verify changes with `npm run typecheck` and, if the schedule data or its rules changed, `npm run check-schedule`. Run `npx expo-doctor` after changing dependencies or `app.json`.

Scheduled notifications don't reliably fire in Expo Go. Test reminders in a dev build (`npx expo run:android`, or `eas build --profile development` for iOS).

## Architecture

- **Entry**: `index.js` → `App.tsx` (`SafeAreaProvider` → `LocaleProvider` → `ErrorBoundary` → `HomeScreen`). The error boundary shows a readable "schedule could not be loaded" screen when `schedule.json` is invalid.
- **Data**: `src/data/schedule.json` is the only year-specific file. `src/data/index.ts` imports it, validates it at import time (and throws on bad data), and exports the typed `ScheduleFile`. `src/data/schedule.schema.json` gives editor validation (wired up in `.vscode/settings.json`). `scripts/validate-schedule.js` is a standalone Node validator with stricter checks: duplicates, gaps in the weekly trash run, window ordering, and missing `noteEs` (a warning only). **If you change the schedule format, update all three**: the TS types/validator, the JSON schema, and the Node script.
- **Events**: `src/lib/schedule.ts` `buildEvents(zone, locale)` turns the JSON into `CollectionEvent`s (`kind`: `trash | recycling | bulk`). Each event has a `markerDate` (the day shown on the calendar) and an `anchorDate` (the day reminders count back from). For bulk, both are `curbsideBy`, the Monday residents may start putting items out, not the day crews arrive.
- **Dates**: always use `parseISO` / `toISO` / `addDays` / `todayISO` from `src/lib/dates.ts`. `new Date("YYYY-MM-DD")` parses as UTC and shows the previous day in New Jersey. Dates are passed around as ISO `YYYY-MM-DD` strings and compared as strings.
- **"Today"**: `HomeScreen` keeps `today` in state and refreshes it when `AppState` returns to `active`. Pass that value down (to `Calendar` and to `upcoming` / `nextOfEachKind`); don't call `todayISO()` inside render or memos. Doing that caused the stale-highlight bug when the app stayed open past midnight.
- **Notifications** (`src/lib/notifications.ts`): `rescheduleAll` cancels everything and rebuilds the queue on every app open and every settings change. It schedules only the soonest 60 reminders (iOS caps an app at 64 pending), at noon local (`REMINDER_HOUR`), N days before `anchorDate`. Android uses the `collections` channel. Triggers are regular `DATE` triggers. **Don't add `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM`**: they were removed on purpose because Google Play restricts them, and noon reminders don't need exact timing.
- **Settings** (`src/lib/settings.ts`): stored in AsyncStorage under `orchards.settings.v1`. Reminders are on by default, with a lead time of 1 day per kind (allowed range 0–14). The zone is fixed at `3-4`: only the Orchards' bulk zone is in the data, and Settings shows it as a read-only About row. If you add a settings field, merge it with defaults in `loadSettings` so older saved settings still load. Bump the key only for a breaking shape change.
- **Localization** (`src/i18n/`): English and Spanish. `translations.ts` has parallel `en` / `es` objects typed against one `Strings` interface, so a key missing from either language fails `typecheck`. Components get strings from `useLocale().t`. Non-React code such as `notifications.ts` reads `translations[locale]` directly, with `locale` passed in by the caller. Notification text must be localized too. Holiday notes in `schedule.json` come as `note` / `noteEs` pairs. The language override (System / English / Español) is saved separately from the other settings.
- **UI**: `screens/HomeScreen.tsx` composes `Header`, `Calendar` (swipeable month grid), `UpcomingList`, and `EventModal`, and drives rescheduling. `SettingsScreen.tsx` holds the reminder, language and About settings. All icons are SVG components in `src/icons/index.tsx` (`react-native-svg`). Colors, spacing and typography come from `src/theme.ts`; use those tokens rather than adding new literal colors. The brand teal is `#527F7A`.

## Config and release gotchas

- `android/` and `ios/` are gitignored and generated by `expo prebuild` / `expo run:*` (Continuous Native Generation). Make native changes through `app.json` and config plugins, never by editing the generated folders.
- **Dependencies**: use `npx expo install <pkg>` or `npm run fix-deps` so versions match SDK 57. Don't hand-bump Expo packages, and don't list a package in both `dependencies` and `devDependencies` (a duplicate `typescript` entry once broke expo-doctor).
- **`app.json`**: keep it valid against the current schema. `newArchEnabled` and `android.edgeToEdgeEnabled` are gone (both are mandatory now), and splash screen config belongs in the `expo-splash-screen` plugin, not a top-level `splash` key.
- **Settings to leave alone**:
  - `ios.supportsTablet: false`: the app is iPhone-only.
  - `ITSAppUsesNonExemptEncryption: false`: the export compliance declaration.
  - R8 minify/shrink via `expo-build-properties`: Google Play requires it from Feb 2027.
  - `promptToConfigurePushNotifications: false` in `eas.json`.
  - `build.production.ios.image` and `build.simulator.ios.image` (`"macos-tahoe-26.6-xcode-27.2"`) in `eas.json` plus `ios.enableSceneSupport: true` in `expo-build-properties`: App Store Connect requires the iOS 27 SDK from April 2027, and Xcode 27 builds only launch on iOS 27 with the scene life cycle. Remove both after moving to Expo SDK 58.
  - `appVersionSource: "remote"` with `autoIncrement`: EAS manages build numbers.
- If a release build crashes and a dev build doesn't, suspect R8 first: check `android/app/build/outputs/mapping/release/mapping.txt`, and add keep rules through `expo-build-properties`.
- **Yearly update**:
  1. Add the new year to `schedule.json` (it can hold two years: set `year` to the new one, `startYear` to the old one; drop the oldest year the following fall).
  2. Run `npm run check-schedule`.
  3. Bump `expo.version` in `app.json` (`YYYY.N.0`). iOS `buildNumber` and Android `versionCode` are handled by EAS remote versioning.
  4. `eas build` + `eas submit`.

  The app README has the full walkthrough.
- **Secrets**: never commit signing credentials (`credentials.json`, `credentials/`, `*.jks`). They're gitignored.

---

# NFC Video Player (`NFCVideoPlayer/`)

Android-only kiosk app (installed name "Room Kiosk", set in `app.json` `expo.name`; Expo project `@toddmclain/nfc-video-player`) for a friend's escape room. A Galaxy Tab A8 is mounted in a wall/box; players tap NFC cards and the tablet plays the linked video full screen, then returns to a "Tap your card" screen.

## Commands

Run from `NFCVideoPlayer/`: `npm run typecheck` (also runs in CI: `.github/workflows/nfc-typecheck.yml`), `npx expo-doctor`, `npm run android` (dev build), `npm run android:release`, `eas build --platform android --profile test` (Tab A8 testing) or `--profile kiosk` (start on power-up). No test runner. Use `npx expo install` for dependencies.

## Architecture

- **The Tab A8 has no NFC.** Cards are read by a USB keyboard-emulation reader that types the card UID + Enter. `src/components/CardReaderInput.tsx` is a hidden, always-refocusing `TextInput` (`showSoftInputOnFocus={false}`) that collects the keystrokes and also submits after a 300 ms pause. Don't switch to Android NFC APIs (`react-native-nfc-manager`) unless the hardware changes. Only mount one `CardReaderInput` at a time, and never while another text field is in use.
- **Cards aren't programmed.** Factory UIDs are linked to videos in the app (`CardLink`). UIDs pass through `normalizeUid` before matching.
- **Config** (`src/lib/config.ts`): one `AppConfig` object in AsyncStorage under `nfcvideos.config.v1`, accessed through `useConfig()` (`src/lib/ConfigContext.tsx`). New fields need a default in `defaultConfig`; `loadConfig` merges saved data over it.
- **Videos and the tap screen image** (`src/lib/videos.ts`, `src/lib/images.ts`): picked with `expo-document-picker` (`src/lib/pickFile.ts`; it reports the real file name, which `File.pickFileAsync` does not: that only sees a content link like `video:1000…`), copied straight from the content URI with the new `expo-file-system` API (not `/legacy`) into `Paths.document/videos/` and `Paths.document/images/`. Playback uses `expo-video`. `config.videos` also holds pictures (`kind: 'picture'`, `seconds`, default 10; missing `kind` means video), stored in the same folder; a card or corner pointing at a picture shows it full screen for that many seconds (still mode `'playing'` in `KioskScreen`). While mode is `'playing'`, card scans (except admin cards) are ignored and corners aren't rendered: nothing interrupts a video or picture (the old `tapWhilePlaying` setting is gone). A `Countdown` (m:ss, lower right) shows time left, polling `player.duration - currentTime` or the picture's end time. The tap screen shows text or an image (`idleDisplay`), falling back to text if the image is missing.
- **Kiosk**: `App.tsx` keeps the screen awake, hides status/navigation bars and swallows Back. Staff open `AdminScreen` one of two ways, chosen in `config.adminAccess` on the Admin tab: `'pin'` (long-press the middle of the screen 7 s, then the PIN in the "Staff Access" keypad, default `1234`) or `'cards'` (tap an admin card from `config.adminCards`; the middle long-press is not rendered). While `adminAccess` is `null` (first launch), `App.tsx` keeps the admin screen open and it can't be left. A UID is never both a video card and an admin card, and card mode always keeps at least one admin card (UI guards plus a `loadConfig` fallback to `null`). Optional hidden corners (`config.corners`, Corners tab): tap (no hold) and its video or picture plays; with the per-corner `codeRequired` on (default off), the corner's code must be entered in `PinPad` first (keypad titled "Enter Code"). Scan cooldown: after an accepted card, other cards and corners are ignored for 3 s (`SCAN_COOLDOWN_MS`). Wrong-code lockout: 3 wrong codes across all keypads (shared counter in `KioskScreen`) block `PinPad` for 30 s. All four corners are available. Admin auto-exits after 5 minutes idle. Colors/spacing come from `src/theme.ts`; the palette matches the escape room's (Lock & Logic) website: navy-charcoal backgrounds, gold primary buttons and headings, teal secondary buttons and labels.
- Version: `expo.version` in `app.json` (bump per release); build number comes from EAS remote `autoIncrement`, shown via `expo-application` in the admin header and Main Screen > About. Builds always go through EAS (cloud), never local Gradle, per Todd.
- **Build flavors**: `app.config.js` reads `KIOSK_MODE` (set by the `test`/`kiosk` profiles in `eas.json`) into `extra.buildFlavor` and, for kiosk only, adds `plugins/withKioskMode.js`: device-admin receiver, HOME intent filter, `KioskSetup.apply` in `MainActivity.onCreate` (lock task, persistent home, keyguard/status bar off, only when device owner) and `KioskModule` (status/unlock/lock/releaseDeviceOwner, used by Main Screen > Kiosk mode via `src/lib/kiosk.ts`). Keep all kiosk behaviour behind that flag so test builds on the A8 are unaffected.
- `android/` is generated (CNG) and gitignored: change native config through `app.json` and plugins only.
