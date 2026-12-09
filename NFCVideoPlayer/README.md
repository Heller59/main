# NFC Video Player

An Android kiosk app for an escape room. Players are handed NFC cards. When a
card touches the reader (or a player taps a hidden corner, entering its code
if one is required), the tablet plays the linked video or shows the linked picture, full
screen, then goes back to a "Tap your card" screen (text or a custom image).

**Demo video:** [Room Kiosk on YouTube](https://youtu.be/hWoT9eW7Xzk)

On the tablet the app is installed as **Room Kiosk** (icon: a hand tapping a
tablet). Built with Expo (SDK 58) / React Native, for a Samsung Galaxy Tab A8 mounted in
a wall or prop box.

## How it works

The Galaxy Tab A8 has no NFC chip, so the cards are read by a **USB
keyboard-emulation NFC reader**. The reader acts like a keyboard: when a card
touches it, it "types" the card's unique ID and presses Enter. The app keeps an
invisible text field focused and listens for those keystrokes.

Cards are not programmed. Every NFC card ships with a unique factory ID, and
staff link each ID to a video in the app's setup screen. To change what a card
does, change the link in the app.

## Hardware

| Item | Notes |
|---|---|
| Samsung Galaxy Tab A8 | Any Android 10+ tablet works. |
| USB NFC reader, keyboard-emulation ("HID") mode | Must read **13.56 MHz, ISO 14443A (NTAG / MIFARE)**. Many cheap "RFID readers" are 125 kHz only and won't read these cards. |
| NFC cards | 13.56 MHz PVC cards: MIFARE Classic 1K, NTAG213 or NTAG215 all work. The app only uses each card's fixed factory ID. |
| USB-C hub with PD pass-through and a USB-A port | The tablet has one USB-C port. The hub lets it charge and use the reader at the same time. |
| USB-C PD wall charger, 25W or more | Plugs into the hub's PD input. |

```
Wall charger ──USB-C──> [Hub: PD-in port]
                         [Hub: USB-A port] <── NFC reader
                         [Hub: USB-C plug] ──> Tab A8
```

Test the hub on a desk before mounting anything: with the charger plugged in,
the tablet should show it's charging **and** a card tap should still type its
ID (try it in any notes app).

### Shopping list

These parts turn any Android tablet with a USB-C port into a card-reading
video player. Prices and ratings are from December 2026.

| Item | Price | What it does here |
|---|---|---|
| [**BUISAMG Small USB-C Hub**](https://www.amazon.com/dp/B0GQT9FNBY), 2-pack | $9.99 ($9.39 with coupon) | Plugs into the tablet's USB-C port. Passes through up to 60W of charging while giving the reader a USB-A port, so the tablet charges and reads cards at the same time. Its data ports are USB 2.0 (480 Mbps), which is plenty for a card reader. The second hub is a spare. 4.3 stars, 29 reviews. |
| [**13.56MHz USB RFID Reader**](https://www.amazon.com/dp/B0BK7ZMDVH) with 3 cards | $29.99 | Keyboard-emulation reader: tapping a card types the card's ID, so it needs no drivers or app. Works with Android (also Windows, macOS, Linux and Raspberry Pi). The 3 included cards are handy for testing. 4.0 stars, 25 reviews. |
| [**IOLUFEC MIFARE Classic 1K RFID Cards**](https://www.amazon.com/dp/B0H118FRR3), 30-pack | $12.99 | Thirty blank 13.56 MHz PVC cards, the same frequency as the reader. Each has a fixed ID that can't be rewritten, which is exactly what the app links to a video. Printable, so they can be themed for the room. 4.7 stars, 33 reviews. |
| USB-C PD wall charger, 25W or more | (any) | Not included with the hub. Powers the hub, which charges the tablet. Many tablets ship with one that works. |

The reader and cards are the same frequency, so they work together out of the
box. Total for the hub, reader and cards: about $53.

## Tablet setup (one time)

1. **Battery protection.** Settings > Battery > Protect battery: **on**. It
   caps charging at about 85%, which matters for a tablet that's plugged in
   all the time inside a warm enclosure.
2. **On-screen keyboard with the reader plugged in.** Android hides the
   on-screen keyboard when it sees a hardware keyboard, and the reader counts
   as one. Turn on Settings > General management > Physical keyboard > Show
   on-screen keyboard, or staff can't type card labels or the PIN in setup.
   The app keeps that keyboard hidden on launch and on the main screen; it
   only appears when staff tap a text field in setup.
3. **Screen timeout** doesn't matter: the app keeps the screen on while open.
   Set brightness to a comfortable fixed level and turn off adaptive brightness.
4. **App pinning** (keeps players in the app). Settings > Security and privacy >
   More security settings > Pin app: **on** (some One UI versions call it
   "Pin windows" under Other security settings), with "Ask for PIN before
   unpinning" on. Then open the app, open Recent apps, tap the app's icon and
   choose **Pin this app**. To unpin, hold Back and Recent apps together.
   Pinning doesn't survive a reboot, so re-pin after a power outage. (A
   tablet set up with the **kiosk build** below doesn't need pinning.)
5. Turn on Do Not Disturb so notifications don't pop up over videos.

## Two builds: test and kiosk

There are two kinds of APK, both built on Expo (EAS) in the cloud. The setup
screen header says which one is installed ("TEST build" or "KIOSK build").

| Build | Command | Use it for |
|---|---|---|
| **test** | `eas build --platform android --profile test` | Everyday work and testing on the Tab A8. A normal app: no start on power-up, no lock. |
| **kiosk** | `eas build --platform android --profile kiosk` | The dedicated room tablet. Starts on power-up and locks the tablet to the app (replaces pinning). |

On expo.dev each build is listed under its profile name (test or kiosk), so
pick the APK by that label. Both install as the same app (Room Kiosk), so one
tablet has one or the other, not both. The kiosk features do nothing on a
tablet that hasn't been through the setup below.

### Kiosk tablet setup (one time, new tablet)

Android only lets an app take over a tablet this way when no accounts are on
it, so do this on a new or factory-reset tablet.

1. Factory reset (or unbox) the tablet. In the setup wizard, connect Wi-Fi if
   you like but **skip every account** (no Google, no Samsung account).
2. Turn on Developer options (Settings > About tablet > Software information >
   tap Build number 7 times) and USB debugging. Connect it to the PC.
3. Install the **kiosk** APK: `adb install room-kiosk.apk` (the file
   downloaded from the kiosk build on expo.dev).
4. Make the app the device owner:
   `adb shell dpm set-device-owner com.escaperoom.nfcvideoplayer/.KioskAdminReceiver`
   It should print "Success". If it says accounts exist, remove them (or
   factory reset) and try again.
5. Open Room Kiosk once. From then on it is the tablet's home screen: it
   starts by itself on power-up, the Home/Recents buttons and notification bar
   are disabled, and the lock screen is skipped.
6. Do the rest of "Tablet setup" above (battery protection, keyboard, Do Not
   Disturb), using step 7 below to get to Settings.

7. **Maintenance:** setup screen > Main Screen > Kiosk mode > **Unlock tablet for
   maintenance** frees Home and the notification bar until the app is reopened
   or the tablet restarts (or tap **Lock Again**). **Stop Kiosk Control** hands
   the tablet back to normal use; turning kiosk mode on again means repeating
   step 4 on a tablet with no accounts.

Updating a kiosk tablet: install a newer kiosk APK over it with
`adb install -r`. It keeps its device-owner setup and all cards and videos.

## Using the app

### Staff setup screen

There are two ways to open the setup screen from the "Tap your card" screen.
Staff choose one on the **Admin** tab; only the chosen one works.

- **Hold Middle + PIN**: hold the middle of the screen for 7
  seconds, then enter the staff PIN in the **Staff Access** keypad. The default PIN is **1234**: change it on the Admin
  access tab, where "Current PIN" shows it as dots (Show reveals it for 10 seconds).
  Admin cards do nothing in this mode.
- **Tap Admin Card**: tapping any admin card opens the setup screen straight
  away, with no PIN (even while a video is playing). Holding the middle of the
  screen does nothing in this mode.

**First launch.** Until a method is chosen, the app opens straight to the setup
screen on the Admin tab, and "Back to Main Screen" stays disabled. This
also happens once on existing tablets after updating to this version.

The setup screen returns to the main screen by itself after 5 minutes without a
touch.

### Admin cards (Admin tab)

1. Tap **Scan Admin Card**, then tap a card on the reader.
2. Give it a name (e.g. "Manager card") and save. Admin cards don't play a
   video.
3. Tap the same card (or its row) later to rename or remove it.

Safeguards against locking staff out:

- **Tap Admin Card** can't be chosen until at least one admin card exists.
- While admin cards are in use, the last admin card can't be removed. Add
  another or switch back to the middle of screen + PIN first.
- A card is either a video card or an admin card, never both: scanning a video
  card on the Admin tab (or an admin card on the Cards tab) shows a
  message instead of adding it.
- If the saved settings ever say "admin cards" but none exist, the app asks for
  the method again on launch.

Keep a spare admin card somewhere safe. If every admin card is lost while card
access is on, the only way back in is clearing the app's data (Settings > Apps
> Room Kiosk > Storage > Clear data), which erases all cards, videos, pictures and settings.

### Adding videos and pictures (Media tab)

1. Copy the files onto the tablet (USB cable to a PC, Google Drive, etc.).
2. Tap **Import Video** or **Import Picture** and pick the file. The app
   copies it into its own storage, so the original can be deleted afterwards.
3. Rename it to something staff will recognize, and use **Preview** to check
   it.
4. For a picture, tap **Seconds** to set how long it stays on screen before
   the main screen comes back (1 to 600 seconds, default **10**).

MP4 with H.264 video and AAC audio plays most reliably. 1080p or lower is
plenty for a 10.5" screen and keeps files small. Pictures are shown whole
(black bars if the shape doesn't match); 1920 × 1200 PNG or JPG fits the
screen exactly.

### Linking cards (Cards tab)

1. Tap **Scan Card**, then tap a card on the reader.
2. Give it a label (for staff, e.g. "Clue 1") and pick the video or picture
   it shows. Save stays disabled until one is picked.
3. Save. Tap the same card later to edit or remove it.

Write the label on the card itself (or on a sticker) so staff can tell them
apart.

### Hidden corners (Corners tab)

Each corner of the main screen can optionally hide a video or picture. A player
taps the corner and its video or picture shows straight away, just like tapping
a card. Each corner has a **Code Required** setting (default **Off**). With it
on, an **Enter Code** keypad asks for that corner's code first, and the right
code shows the video or picture. A wrong code shows "Wrong code"; the keypad
closes by itself after 30 seconds.

1. Tap a corner in the list.
2. Pick the video or picture. To require a code, turn **Code Required** on and
   enter a 4 to 8 digit code. Save stays disabled until everything needed is set.
3. Tap the corner again later to change it, or **Turn Off Corner**.

All four corners are available, and a corner that isn't set up does nothing.
Deleting a video or picture leaves its corners set up but inactive until
another is picked. Corners can't be tapped while a video or picture is showing.

### Main Screen tab

- **Main screen**: what players see while the tablet waits for a card. Choose
  **Show Text** (a title and subtitle you can edit) or **Show Image**. For
  an image, tap **Choose Image** and pick a picture already on the tablet; the
  app keeps its own copy. Make it 1920 × 1200 pixels, landscape, PNG or JPG
  (the Tab A8's screen size). **Fit Image** adds black bars if the
  shape doesn't match the screen; **Fill Screen** crops the edges instead. If
  image mode is on but no image is chosen, the text is shown.
- The message for a card that isn't set up (always shown as text).

### Behavior details

- While a video or picture shows, a small countdown (minutes:seconds left)
  sits in the lower-right corner.
- Once a video or picture is showing, nothing interrupts it: other cards are
  ignored and the corners can't be tapped until it ends. Staff access (admin
  card or the middle long-press) still works.
- Code keypads (Staff Access and Enter Code): after 3 wrong codes in a row,
  across all keypads combined, entry is blocked for 30 seconds with a
  countdown. A right code resets the count. **Cancel** closes a keypad and goes
  back to the main screen; an untouched keypad closes itself after 30 seconds.
- After a card is accepted, other cards and the corners are ignored for 3
  seconds, so two quick taps can't race and start the wrong video. (Admin
  cards still work.)
- The same card tapped again within 2 seconds is ignored (readers can
  double-read).
- In PIN mode an admin card counts as an unknown card.
- An unknown card, a card with nothing assigned, or a missing file shows the
  unknown-card message for 4 seconds.
- After a video ends, or a picture's seconds run out, the app returns to the
  main screen.
- The Back button never leaves the app.

## Development

**Versions.** The setup screen header and Main Screen > About show the version
and build number, e.g. "v1.1.0 · build 12". EAS raises the build number by
itself on every build (`autoIncrement`, remote version source). Bump
`expo.version` in `app.json` (1.1.0 → 1.2.0, and so on) for each release you
hand out.

**CI.** `.github/workflows/nfc-typecheck.yml` runs `npm run typecheck` on
GitHub for every pull request and push to `main` that touches this folder.

Run from `NFCVideoPlayer/`:

```bash
npm install
npm run typecheck              # tsc --noEmit
npx expo-doctor                # config/dependency health check
npm run android                # dev build on a USB-connected tablet (expo run:android)
npm run android:release        # release build installed on the connected tablet
npm run fix-deps               # expo install --fix

eas build --platform android --profile test          # test APK (Tab A8), built in the cloud
eas build --platform android --profile kiosk         # kiosk APK (start on power-up), built in the cloud
eas build --platform android --profile development   # dev-client APK
```

`expo-video` and the other native modules don't run in Expo Go: use a
development build. Without a reader you can test card input with any USB or
Bluetooth keyboard: type an ID and press Enter on the main screen.

To install on the tablet over USB, turn on Developer options (Settings > About
tablet > Software information > tap Build number 7 times), turn on USB
debugging, and connect it to the PC. `adb devices` should list it.

`android/` is generated by `expo prebuild` and gitignored. Make native changes
through `app.json` and config plugins. After changing the app name or icons,
run `npx expo prebuild --clean` before building, or an existing `android/`
folder keeps the old ones.

### Project layout

| Path | What it is |
|---|---|
| `App.tsx` | Keeps the screen awake, hides system bars, blocks Back, switches kiosk/admin. |
| `src/screens/KioskScreen.tsx` | Main screen and full-screen video player. |
| `src/screens/AdminScreen.tsx` | Staff setup shell with Main Screen, Media, Corners, Cards and Admin tabs (`src/screens/admin/`). |
| `src/components/CardReaderInput.tsx` | Hidden text field that receives card IDs from the reader. |
| `src/components/PinPad.tsx` | PIN entry for the staff screen. |
| `src/lib/config.ts` | Saved settings, cards, admin cards, admin access method, corner codes and the video and picture list (`videos`; pictures have `kind: "picture"` and `seconds`) (AsyncStorage key `nfcvideos.config.v1`). |
| `src/lib/videos.ts` | Importing, locating and deleting video and picture files in app storage. |
| `src/lib/images.ts` | Importing and deleting the main screen image in app storage. |
| `src/theme.ts` | Colors and spacing tokens. |
| `app.config.js` | Picks the build flavor from `KIOSK_MODE` (set per EAS profile in `eas.json`). |
| `plugins/withKioskMode.js` | Kiosk build only: device-admin receiver, home-screen intent, lock task on launch, and the `KioskModule` native module (`src/lib/kiosk.ts`). |

Card IDs are normalized (spaces, colons and dashes removed, uppercased) before
matching. If the reader's output format is changed later (for example hex to
decimal), cards must be scanned and linked again.
