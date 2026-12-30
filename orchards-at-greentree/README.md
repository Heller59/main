# Orchards at Greentree

Trash, recycling and bulk collection calendar with reminders, for the Orchards at
Greentree HOA in Marlton, NJ. One React Native codebase, shipped as both an iOS app
and an Android app.

---

## Why one codebase instead of two

Expo builds a genuine native iOS app **and** a genuine native Android app from this
single project — two separate store listings, two separate binaries, one set of
source files. The alternative (SwiftUI for iOS, Kotlin for Android) would mean
writing the calendar, the schedule logic and the notification scheduling twice, and
the iOS half could not be built on Windows at all, since Xcode is macOS-only.

Practically, that means your yearly update is one JSON edit instead of two.

---

## Getting set up

The app lives in the `orchards-at-greentree/` folder of this repo. From a clone:

```bash
cd orchards-at-greentree
npm install
code .          # open in VSCode
npm start       # start the dev server
```

`npm start` prints a QR code. Scan it with the Expo Go app on your phone and the
calendar loads over your local network.

VSCode will prompt to install the recommended extensions (Expo Tools, ESLint,
Prettier) on first open. `F5` runs the dev server through the debugger.

### Testing notifications

The calendar, the day pop-ups and the schedule list all work in Expo Go. **Scheduled
notifications do not reliably fire in Expo Go** — Expo has been pulling notification
support out of it over recent SDKs. To test reminders properly, make a development
build:

```bash
npx expo run:android      # needs Android Studio + a device or emulator
```

For iOS you need a Mac, or EAS Build in the cloud:

```bash
npm install -g eas-cli
eas login
eas build --platform ios --profile development
```

Notifications are on by default and prompt for permission the first time the app
opens. Toggling **Settings → Collection reminders** off and back on re-requests
permission and reschedules the queue, which is the quickest way to confirm it's
wired up.

### Trying iOS builds in the browser (Appetize)

Without a Mac or an iPhone, you can still run the iOS app in Apple's Simulator
through [Appetize](https://appetize.io), which streams it to a browser. The
`simulator` profile in `eas.json` builds a Simulator `.app` with the same Xcode
image as `production`. The **iOS preview (Appetize)** GitHub workflow
(`.github/workflows/ios-preview.yml`) builds it on EAS, uploads it to Appetize and
posts the link on the pull request.

It runs automatically on every pull request that changes the app, and again on
each new push to it. Pull requests that only change this README are skipped. You
can also run it by hand from the repo's **Actions** tab and pick a branch.

Each run uses one EAS iOS build and some Appetize minutes. The free Appetize plan
allows 30 minutes a month in sessions of up to 3 minutes, which is enough to check
that the app launches on iOS 27 and to click through the screens. It doesn't
replace a real iPhone for reminders. Use TestFlight testers for that.

One-time setup:

1. Create an access token at expo.dev (**Account settings → Access tokens**) and an
   API token in Appetize (**Account → API token**), then store them as repo secrets:
   ```bash
   gh secret set EXPO_TOKEN
   gh secret set APPETIZE_API_TOKEN
   ```
2. After the first run, the job summary prints the new Appetize app's public key.
   Save it so later runs update the same app (and keep the same link) instead of
   creating a new one each time:
   ```bash
   gh variable set APPETIZE_PUBLIC_KEY --body <publicKey>
   ```

To do the same by hand, run `eas build --platform ios --profile simulator`, then
download the `.tar.gz`, unpack the `.app`, zip it and upload the zip on appetize.io.

---

## The yearly update

This is the whole job. When the township publishes next year's schedule:

### 1. Add the new year to one file

Edit `src/data/schedule.json`. Nothing else in the codebase references a
specific year — the years, the community name, the zones and every date are read
from this file.

The township publishes the next year's schedule in late fall, while the current
year still has weeks left. So the file can hold two consecutive years at once:
`startYear` is the earliest year in the file and `year` is the latest. Append the
new year's trash, recycling and bulk entries, set `year` to the new year and
`startYear` to the old one, and update `source` and `holidayScheduleUrl` (the
township posts each year's schedule at a new address). While both are present the header
reads "2026-2027 schedule". The following fall, delete the oldest year's entries
and move `startYear` forward (or drop it once the file holds a single year).

### 2. Check it

```bash
npm run check-schedule
```

This validates the file without needing the app to run. It catches malformed dates,
dates outside `startYear`-`year`, duplicates, bulk `curbsideBy` values that aren't Mondays,
windows that end before they start, and gaps in the weekly trash run. It exits
non-zero on any error, so you can gate a release on it.

```
Zones found: 3-4

Orchards at Greentree years 2026-2027: 105 trash, 52 recycling, 8 bulk windows

Schedule looks good. Safe to ship.
```

If the file is broken and you ship anyway, the app shows a plain-language error
screen naming the problem rather than a white screen.

### 3. Bump the version and ship

In `app.json`, raise the user-facing version (`2027.1.0`, then `2027.1.1` for the next update):

```jsonc
"version": "2027.1.1",        // both platforms
```

You don't need to touch the iOS `buildNumber` or the Android `versionCode`.
`eas.json` sets `"appVersionSource": "remote"` with `autoIncrement`, so EAS stores
those numbers and bumps them on every build. The values in `app.json` are ignored.

```bash
eas build --platform all --profile production
eas submit --platform all
```

The `production` profile produces an `.aab` for Google Play and a store build for
iOS. `eas submit` uses the App Store Connect app ID in `eas.json`, so it runs without
prompting. For Android it creates a draft release in the closed test (`"track": "alpha"`),
because EAS can't send Google Play release notes: add them in Play Console, then roll
the release out. This needs a Google service account key saved on EAS (none is set up as
of December 2026); without one, download the `.aab` from the Expo build page and upload
it in Play Console. For a sideloadable Android test build, use
`eas build --platform android --profile apk`.

Before a release, `npx expo-doctor` should report every check passing.

Android release builds are minified and shrunk with R8 (`expo-build-properties` in
`app.json`, required by Google Play starting February 2027). If a release build
crashes but a dev build doesn't, that's the first thing to suspect — check
`android/app/build/outputs/mapping/release/mapping.txt` (bundled automatically into
the `.aab`, no manual Play Console upload needed) before assuming it's a logic bug.

The app is locked to portrait (`"orientation": "portrait"`), which makes Android
infer a required `android.hardware.screen.portrait` feature. Google Play flags that
as restricting availability on tablets, Chromebooks and XR devices.
`plugins/withOptionalPortrait.js` (listed in the `app.json` plugins) declares the
feature with `android:required="false"`, so the app stays portrait-only but remains
installable everywhere. Keep it if you change orientation settings.

iOS store builds are pinned to the `macos-tahoe-26.6-xcode-27.2` EAS image
(`build.production.ios.image` in `eas.json`). From April 2027 App Store Connect
rejects uploads not built with the iOS 27 SDK, and the SDK 57 default image ships
Xcode 26.6. Apps built with Xcode 27 only launch on iOS 27 if they use the UIKit
scene life cycle, so `expo-build-properties` also sets `ios.enableSceneSupport`
(requires `expo` 57.0.23 or newer). Both can be dropped after upgrading to Expo
SDK 58, whose default image and template already cover this. Check the
"Spin up build environment" step of the build log to confirm the Xcode version.

---

## The schedule file

```jsonc
{
  "year": 2027,          // the latest year in the file
  "startYear": 2026,     // optional: the earliest year, when the file holds two
  "community": "Orchards at Greentree",
  "township": "Evesham Township, NJ",
  "website": "https://portal.targetpm.com/",
  "source": "Evesham Township 2026 and 2027 Holiday Trash, Recycling & Bulk Collection Schedules",
  "regularTrashDay": "Thursday",
  "setOutHour": 18,
  "recyclingUrl": "https://www.burlingtoncountynj.gov/345/Recycling",
  "holidayScheduleUrl": "https://evesham-nj.org/government/forms/public-works/documents/2958-holiday-trash-and-recycling-schedules-2027/file", // changes every year

  // Every pickup date, already adjusted for holiday shifts.
  // Add a "note" on any date that moved, and it shows in the app. Add a
  // "noteEs" alongside it for the Spanish translation — "npm run check-schedule"
  // warns (but doesn't fail) if a note is missing its Spanish counterpart.
  "trash": [
    { "date": "2026-01-08" },
    {
      "date": "2026-01-23",
      "note": "Moved to Friday for Martin Luther King Jr. Day",
      "noteEs": "Trasladado al viernes por el Día de Martin Luther King Jr."
    }
  ],

  "recycling": [
    { "date": "2026-01-09" },
    {
      "date": "2026-05-30",
      "note": "Saturday pickup (Memorial Day week)",
      "noteEs": "Recolección el sábado (semana del Día de los Caídos)"
    }
  ],

  // curbsideBy is the Monday residents may start putting items out (6 AM).
  // windowStart/windowEnd is when crews actually work the zone.
  "bulk": [
    { "zones": "3-4", "curbsideBy": "2026-10-12",
      "windowStart": "2026-10-13", "windowEnd": "2026-10-16" }
  ]
}
```

A few things worth knowing:

- **Trash dates are absolute, not computed.** The township's holiday table shifts the
  Thursday route to Friday (and once to Saturday, for Thanksgiving). Rather than
  encode holiday rules, every date is listed outright. Nothing to
  re-derive, nothing to get subtly wrong.
- **`curbsideBy` must be a Monday.** The township's rule is "curbside by 6 AM on the
  Monday of the designated week," which is not always the first collection day — in
  October 2026, Zones 3 & 4 are collected Tue 13th–Fri 16th, but items go out Monday
  the 12th. The bulk reminder counts back from `curbsideBy`, so it lands correctly.
- **Only the Orchards' zone is included.** The schedule data holds bulk windows for
  Zones 3 & 4 only; Zones 1 & 2 were removed since no resident here needs them.
  Settings shows the zone as a read-only About row rather than a picker.

---

## Language

The app ships in English and Spanish. It follows the phone's system language by
default; **Settings → Language** has a manual System / English / Español override,
persisted independently of the rest of Settings.

Everything is translated: calendar, reminders, notification text, and the holiday
notes in `schedule.json` (via the `note` / `noteEs` pair described above). There's no
translation service involved — `src/i18n/translations.ts` is a plain object with
parallel `en` and `es` copies of every string, typed against a shared `Strings`
interface so the two can't drift out of shape. `src/i18n/LocaleContext.tsx` reads the
device locale with `expo-localization`, resolves the active locale, and exposes it
through `useLocale()` (`{ locale, t, override, setOverride }`) to any component.

To add a new string: add the key to the `Strings` interface, then fill it in on both
the `en` and `es` objects — TypeScript won't compile if either is missing it.

---

## How the app behaves

**Calendar** — opens on the current month. Swipe or use the arrows to move through
every month in the schedule. Days with collections show their icons: black trash can,
blue recycling arrows, brown couch for bulk. Tapping a day with events opens a
detail sheet; tapping an empty day does nothing.

**Below the calendar** — "Coming up next" shows the next trash, next recycling and
next bulk pickup, then the full remaining schedule runs month by month to the end of
the year.

**Reminders** — on by default; the app asks for notification permission the first
time it opens. Default is one day before, at noon.
Each collection type has its own lead time, adjustable 0–14 days. Bulk counts back
from the Monday you may start setting items out, not from when crews arrive, so the
default puts the reminder on Sunday.

iOS caps an app at 64 pending local notifications, so the app schedules the soonest
60 and rebuilds the queue every time it opens or a setting changes.

Reminders are ordinary scheduled notifications, not exact alarms. The app
deliberately doesn't request Android's `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM`.
Google Play restricts those permissions to alarm-clock and calendar apps, and a noon
"put the bins out" reminder doesn't need to fire to the second.

**Today** — the calendar highlight and "Coming up next" refresh whenever the app
comes back to the foreground. If the app is left open past midnight, they move to
the new day.

**Settings → About** — every row is tappable and opens in the browser: Regular Trash
Collection opens the township's regular collection schedule, Holiday Trash and Recycling
opens its holiday schedule for the latest year in the file (`holidayScheduleUrl`), Bulk
Pickup Zone opens the trash zone map, and the others open the county recycling page and
the resident portal.

---

## Project layout

```
App.tsx                      root, safe-area provider, error boundary
index.js                     Expo entry point
app.json                     name, icons, permissions, store version
scripts/validate-schedule.js the pre-ship data check
plugins/withOptionalPortrait.js  marks the portrait-screen feature optional (see below)

src/
  data/
    schedule.json            >>> the file you replace each year <<<
    index.ts                 loads and validates it at startup
  i18n/
    translations.ts          en/es strings, typed against one shared interface
    LocaleContext.tsx        device-locale detection + the Settings override
  lib/
    dates.ts                 timezone-safe, locale-aware date handling
    schedule.ts              turns JSON into calendar events (locale-aware)
    notifications.ts         permissions and local scheduling
    settings.ts              persisted user preferences
    useSafeArea.ts
  icons/index.tsx            all SVG icons, including the three markers
  components/
    Calendar.tsx             swipeable month grid
    EventModal.tsx           day detail pop-up
    UpcomingList.tsx         next-up cards + full schedule
    Header.tsx
  screens/
    HomeScreen.tsx           composes everything, drives scheduling
    SettingsScreen.tsx       also has the Language picker
  theme.ts                   colors sampled from orchardsatgreentree.com
```

### A note on dates

`new Date("2026-10-12")` parses as **UTC** midnight, which in New Jersey renders as
October 11th. Every date in this app goes through `parseISO()` in `src/lib/dates.ts`,
which splits the string and builds a local date. If you add date handling, use those
helpers rather than the `Date` constructor.

---

## Useful commands

| Command | What it does |
| --- | --- |
| `npm start` | Dev server + QR code |
| `npm run android` / `npm run ios` | Launch on a connected device or simulator |
| `npm run check-schedule` | Validate `schedule.json` before shipping |
| `npm run typecheck` | Full TypeScript check |
| `npm run fix-deps` | Realign package versions with the Expo SDK |
| `npx expo-doctor` | Check `app.json` and dependencies against the current SDK |
| `eas build --platform all --profile production` | Store builds (`.aab` + iOS) |
| `eas build --platform android --profile apk` | Sideloadable Android test APK |
| `eas build --platform ios --profile simulator` | iOS Simulator build (for Appetize) |
| `eas submit --platform all` | Upload the latest builds to the stores |

Add new dependencies with `npx expo install <package>` rather than `npm install`,
so they get a version that matches the Expo SDK.

---

## Store listing details

- **Store name:** The Orchards Trash & Recycling. **Bundle ID / package:**
  `com.theorchardstrashrecycling`. Both are kept separate from the HOA's name
  because the HOA hasn't endorsed this as an official app.
- **iPhone only:** `ios.supportsTablet` is `false`. The layout was never designed
  for iPad.
- **Export compliance:** `ITSAppUsesNonExemptEncryption: false` is declared in
  `app.json`, so App Store Connect doesn't ask on each upload.
- **Privacy policy and support pages:** `docs/privacy-policy.html` and
  `docs/support.html` at the repo root, served by GitHub Pages from `main` `/docs`.
  The privacy policy states that the app collects no personal data: settings stay
  on the device in AsyncStorage, and there are no accounts or analytics. Update it
  if that ever changes.
- **Android tester sign-up page:** `docs/android.html`
  (https://heller59.github.io/main/android.html) walks Android users through the
  closed test: join the Google Group, opt in at
  `play.google.com/apps/testing/com.theorchardstrashrecycling`, then install. The
  postcard's Android QR code points here, so keep the URL stable.
- **Native folders:** `android/` and `ios/` are generated by Expo (`expo prebuild` /
  `expo run:*`) and gitignored. Make native changes in `app.json` or a config
  plugin, not in those folders.

---

Schedule data transcribed from the Evesham Township 2026 Holiday Trash, Recycling &
Bulk Collection Schedules. The township's published schedule is authoritative if the
two ever disagree.
