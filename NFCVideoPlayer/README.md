# NFC Video Player

An Android kiosk app for an escape room. Players are handed NFC cards. When a
card touches the reader, the tablet plays the video linked to that card, full
screen, then goes back to a "Tap your card" screen (text or a custom image).

Built with Expo (SDK 58) / React Native, for a Samsung Galaxy Tab A8 mounted in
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
| NFC cards | NTAG213 or NTAG215 PVC cards. |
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

## Tablet setup (one time)

1. **Battery protection.** Settings > Battery > Protect battery: **on**. It
   caps charging at about 85%, which matters for a tablet that's plugged in
   all the time inside a warm enclosure.
2. **On-screen keyboard with the reader plugged in.** Android hides the
   on-screen keyboard when it sees a hardware keyboard, and the reader counts
   as one. Turn on Settings > General management > Physical keyboard > Show
   on-screen keyboard, or staff can't type card labels or the PIN in setup.
3. **Screen timeout** doesn't matter: the app keeps the screen on while open.
   Set brightness to a comfortable fixed level and turn off adaptive brightness.
4. **App pinning** (keeps players in the app). Settings > Security and privacy >
   More security settings > Pin app: **on** (some One UI versions call it
   "Pin windows" under Other security settings), with "Ask for PIN before
   unpinning" on. Then open the app, open Recent apps, tap the app's icon and
   choose **Pin this app**. To unpin, hold Back and Recent apps together.
   Pinning doesn't survive a reboot, so re-pin after a power outage.
5. Turn on Do Not Disturb so notifications don't pop up over videos.

## Using the app

### Staff setup screen

On the "Tap your card" screen, **hold the top-left corner for 3 seconds**,
then enter the staff PIN. The default PIN is **1234**: change it on the
Settings tab. The setup screen returns to the tap screen by itself after 5
minutes without a touch.

### Adding videos (Videos tab)

1. Copy the video files onto the tablet (USB cable to a PC, Google Drive,
   etc.).
2. Tap **Import a video** and pick the file. The app copies it into its own
   storage, so the original can be deleted afterwards.
3. Rename it to something staff will recognize, and use **Preview** to check
   it plays.

MP4 with H.264 video and AAC audio plays most reliably. 1080p or lower is
plenty for a 10.5" screen and keeps files small.

### Linking cards (Cards tab)

1. Tap **Scan a card to add or edit**, then tap a card on the reader.
2. Give it a label (for staff, e.g. "Clue 1") and pick the video it plays.
   Save stays disabled until a video is picked.
3. Save. Tap the same card later to edit or remove it.

Write the label on the card itself (or on a sticker) so staff can tell them
apart.

### Settings tab

- **Tap screen**: what players see while the tablet waits for a card. Choose
  **Show text** (a title and subtitle you can edit) or **Show an image**. For
  an image, tap **Choose image** and pick a picture already on the tablet; the
  app keeps its own copy. Make it 1920 × 1200 pixels, landscape, PNG or JPG
  (the Tab A8's screen size). **Show whole image** adds black bars if the
  shape doesn't match the screen; **Fill screen** crops the edges instead. If
  image mode is on but no image is chosen, the text is shown.
- The message for a card that isn't set up (always shown as text).
- What happens when a card is tapped while a video is playing: switch to the
  new video (default), or ignore taps until the video ends.
- Change the staff PIN.

### Behavior details

- The same card tapped again within 2 seconds is ignored (readers can
  double-read).
- An unknown card, a card with no video, or a missing video file shows the
  unknown-card message for 4 seconds.
- After a video ends, the app returns to the tap screen.
- The Back button never leaves the app.

## Development

Run from `NFCVideoPlayer/`:

```bash
npm install
npm run typecheck              # tsc --noEmit
npx expo-doctor                # config/dependency health check
npm run android                # dev build on a USB-connected tablet (expo run:android)
npm run android:release        # release build installed on the connected tablet
npm run fix-deps               # expo install --fix

eas build --platform android --profile apk           # installable APK, built in the cloud
eas build --platform android --profile development   # dev-client APK
```

`expo-video` and the other native modules don't run in Expo Go: use a
development build. Without a reader you can test card input with any USB or
Bluetooth keyboard: type an ID and press Enter on the tap screen.

To install on the tablet over USB, turn on Developer options (Settings > About
tablet > Software information > tap Build number 7 times), turn on USB
debugging, and connect it to the PC. `adb devices` should list it.

`android/` is generated by `expo prebuild` and gitignored. Make native changes
through `app.json` and config plugins.

### Project layout

| Path | What it is |
|---|---|
| `App.tsx` | Keeps the screen awake, hides system bars, blocks Back, switches kiosk/admin. |
| `src/screens/KioskScreen.tsx` | Tap screen and full-screen video player. |
| `src/screens/AdminScreen.tsx` | Staff setup shell with Cards, Videos and Settings tabs (`src/screens/admin/`). |
| `src/components/CardReaderInput.tsx` | Hidden text field that receives card IDs from the reader. |
| `src/components/PinPad.tsx` | PIN entry for the staff screen. |
| `src/lib/config.ts` | Saved settings, cards and video list (AsyncStorage key `nfcvideos.config.v1`). |
| `src/lib/videos.ts` | Importing, locating and deleting video files in app storage. |
| `src/lib/images.ts` | Importing and deleting the tap screen image in app storage. |
| `src/theme.ts` | Colors and spacing tokens. |

Card IDs are normalized (spaces, colons and dashes removed, uppercased) before
matching. If the reader's output format is changed later (for example hex to
decimal), cards must be scanned and linked again.
