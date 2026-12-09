import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

import { CardReaderInput } from '../components/CardReaderInput';
import { PinPad } from '../components/PinPad';
import { CORNERS, isPicture, pictureSeconds, type Corner, type Video } from '../lib/config';
import { useConfig } from '../lib/ConfigContext';
import { imageExists, imageUri } from '../lib/images';
import { videoExists, videoUri } from '../lib/videos';
import { colors, spacing } from '../theme';

/** Ignore the same card again within this window (readers can double-read). */
const SAME_CARD_DEBOUNCE_MS = 2000;
/** After a card is accepted, ignore other cards and corners this long so two quick taps can't race. */
/** How far the finger may wander off the middle area during the staff hold. */
const HOLD_SLOP = { top: 200, bottom: 200, left: 200, right: 200 };

const SCAN_COOLDOWN_MS = 3000;
const MESSAGE_MS = 4000;
/** Long on purpose, so players don't stumble into the staff keypad. */
const ADMIN_HOLD_MS = 7000;
/** Wrong codes allowed (any keypad, combined) before entry is blocked for LOCKOUT_MS. */
const MAX_WRONG_CODES = 3;
const LOCKOUT_MS = 30_000;

type Mode = 'idle' | 'playing' | 'message';

/**
 * The player-facing screen: waits for a card, plays its video full screen,
 * then returns to the "tap your card" screen. Staff open the admin screen
 * either by long-pressing the middle of the screen for 7 seconds and entering
 * the PIN, or by tapping an admin card, depending on config.adminAccess (never both).
 * Each corner can hold a code that plays a video (config.corners).
 */
export function KioskScreen({ onOpenAdmin }: { onOpenAdmin: () => void }) {
  const { config } = useConfig();
  const [mode, setMode] = useState<Mode>('idle');
  const [message, setMessage] = useState('');
  /** While a picture card/corner is showing (mode 'playing'), its file URI. */
  const [picture, setPicture] = useState<string | null>(null);
  /** When the current picture goes away (Date.now() ms), for the countdown. */
  const pictureEndsAtRef = useRef(0);
  /** Which hidden corner's keypad is open: the staff unlock or a video corner. */
  const [pinFor, setPinFor] = useState<'admin' | Corner | null>(null);

  // Staff hold on the middle of the screen. Timed by hand rather than with
  // onLongPress, which gives up if the finger drifts more than 10 px, and a
  // finger held for 7 seconds nearly always drifts that much.
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startHold = () => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      setPinFor('admin');
    }, ADMIN_HOLD_MS);
  };
  const endHold = () => {
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = null;
  };
  useEffect(() => endHold, []);
  const pinVisible = pinFor !== null;
  // Shared by the staff keypad and every corner keypad, so switching keypads doesn't reset it.
  const wrongCodesRef = useRef(0);
  const [lockedUntil, setLockedUntil] = useState(0);
  const onWrongCode = () => {
    wrongCodesRef.current += 1;
    if (wrongCodesRef.current >= MAX_WRONG_CODES) {
      wrongCodesRef.current = 0;
      setLockedUntil(Date.now() + LOCKOUT_MS);
    }
  };
  const modeRef = useRef<Mode>('idle');
  const lastScanRef = useRef({ uid: '', at: 0 });
  const messageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Image mode falls back to the text prompt if no image is chosen or the file is gone.
  const idleImage = useMemo(
    () =>
      config.idleDisplay === 'image' && imageExists(config.idleImageFileName)
        ? imageUri(config.idleImageFileName)
        : null,
    [config.idleDisplay, config.idleImageFileName],
  );

  const player = useVideoPlayer(null, (p) => {
    p.loop = false;
  });

  const changeMode = (next: Mode) => {
    modeRef.current = next;
    setMode(next);
  };

  const clearMessageTimer = () => {
    if (messageTimerRef.current) clearTimeout(messageTimerRef.current);
    messageTimerRef.current = null;
  };

  const showMessage = (text: string) => {
    player.pause();
    clearMessageTimer();
    setMessage(text);
    changeMode('message');
    messageTimerRef.current = setTimeout(() => changeMode('idle'), MESSAGE_MS);
  };

  useEffect(() => {
    const ended = player.addListener('playToEnd', () => changeMode('idle'));
    const status = player.addListener('statusChange', ({ status }) => {
      if (status === 'error' && modeRef.current === 'playing') {
        showMessage('This video could not be played');
      }
    });
    return () => {
      ended.remove();
      status.remove();
      clearMessageTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [player]);

  const cooldownUntilRef = useRef(0);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** True right after a scan: hides the corners until the cooldown ends. */
  const [coolingDown, setCoolingDown] = useState(false);
  const startCooldown = () => {
    cooldownUntilRef.current = Date.now() + SCAN_COOLDOWN_MS;
    setCoolingDown(true);
    if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    cooldownTimerRef.current = setTimeout(() => setCoolingDown(false), SCAN_COOLDOWN_MS);
  };
  useEffect(
    () => () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    },
    [],
  );

  /** A corner with no code shows its content at once (like a card); otherwise it asks for the code. */
  const openCorner = (corner: Corner) => {
    const link = config.corners[corner];
    if (!link) return;
    if (link.codeRequired) {
      setPinFor(corner);
      return;
    }
    if (modeRef.current === 'playing' || Date.now() < cooldownUntilRef.current) return;
    const video = config.videos.find((v) => v.id === link.videoId);
    if (!video) return;
    startCooldown();
    playVideo(video);
  };

  const handleScan = async (uid: string) => {
    const now = Date.now();
    const last = lastScanRef.current;
    lastScanRef.current = { uid, at: now };
    if (uid === last.uid && now - last.at < SAME_CARD_DEBOUNCE_MS) return;

    if (config.adminAccess === 'cards' && config.adminCards.some((c) => c.uid === uid)) {
      clearMessageTimer();
      player.pause();
      onOpenAdmin();
      return;
    }
    // Nothing interrupts a video or picture once it starts (admin cards above still work).
    if (modeRef.current === 'playing') return;
    // One card at a time: the first scan wins, and everything else waits out the cooldown.
    if (now < cooldownUntilRef.current) return;
    startCooldown();

    const card = config.cards.find((c) => c.uid === uid);
    const video = card && config.videos.find((v) => v.id === card.videoId);
    if (!video || !videoExists(video)) {
      showMessage(config.unknownCardMessage);
      return;
    }
    await playVideo(video);
  };

  /** Shows a video, or a picture for its number of seconds, then returns to the tap screen. */
  const playVideo = async (video: Video) => {
    if (!videoExists(video)) {
      showMessage(isPicture(video) ? 'This picture could not be shown' : 'This video could not be played');
      return;
    }
    clearMessageTimer();
    if (isPicture(video)) {
      player.pause();
      setPicture(videoUri(video));
      changeMode('playing');
      pictureEndsAtRef.current = Date.now() + pictureSeconds(video) * 1000;
      messageTimerRef.current = setTimeout(() => changeMode('idle'), pictureSeconds(video) * 1000);
      return;
    }
    setPicture(null);
    changeMode('playing');
    try {
      await player.replaceAsync({ uri: videoUri(video) });
      player.currentTime = 0;
      player.play();
    } catch (e) {
      console.warn('Could not start video', e);
      showMessage('This video could not be played');
    }
  };

  return (
    <View style={styles.root}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        nativeControls={false}
        contentFit="contain"
        allowsPictureInPicture={false}
      />

      {mode === 'playing' && picture && (
        <View style={styles.imageOverlay}>
          <Image source={{ uri: picture }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        </View>
      )}

      {mode === 'playing' && (
        <Countdown
          secondsLeft={() =>
            picture
              ? (pictureEndsAtRef.current - Date.now()) / 1000
              : player.duration > 0
                ? player.duration - player.currentTime
                : null
          }
        />
      )}

      {mode === 'idle' && idleImage ? (
        <View style={styles.imageOverlay}>
          <Image source={{ uri: idleImage }} style={StyleSheet.absoluteFill} resizeMode={config.idleImageFit} />
        </View>
      ) : (
        mode !== 'playing' && (
          <View style={styles.overlay}>
            {mode === 'idle' ? (
              <IdlePrompt title={config.idleTitle} subtitle={config.idleSubtitle} />
            ) : (
              <Text style={styles.message}>{message}</Text>
            )}
          </View>
        )
      )}

      {/* Hidden staff entry: long-press the middle of the screen (PIN mode only). */}
      {config.adminAccess === 'pin' && (
        <View style={styles.middleWrap} pointerEvents="box-none">
          <Pressable
            style={styles.middle}
            onPressIn={startHold}
            onPressOut={endHold}
            pressRetentionOffset={HOLD_SLOP}
          />
        </View>
      )}

      {/* Optional hidden corners: tap (and enter the code, if one is required), it plays. Off while something is showing. */}
      {mode !== 'playing' && !coolingDown && CORNERS.map(({ key }) => {
        const link = config.corners[key];
        if (!link?.videoId || !config.videos.some((v) => v.id === link.videoId)) return null;
        return (
          <Pressable
            key={key}
            style={[styles.corner, styles[key]]}
            onPress={() => openCorner(key)}
          />
        );
      })}

      {!pinVisible && <CardReaderInput onScan={handleScan} />}

      <PinPad
        visible={pinVisible}
        pin={pinFor === 'admin' ? config.pin : (pinFor && config.corners[pinFor]?.code) || config.pin}
        title={pinFor === 'admin' ? 'Staff Access' : 'Enter Code'}
        errorText={pinFor === 'admin' ? 'Wrong PIN' : 'Wrong code'}
        lockedUntil={lockedUntil}
        onWrong={onWrongCode}
        onCancel={() => setPinFor(null)}
        onSuccess={() => {
          wrongCodesRef.current = 0;
          const target = pinFor;
          setPinFor(null);
          if (target === 'admin') {
            player.pause();
            onOpenAdmin();
            return;
          }
          const link = target && config.corners[target];
          const video = link && config.videos.find((v) => v.id === link.videoId);
          if (video) playVideo(video);
        }}
      />
    </View>
  );
}

/** Small time-left readout (m:ss) in the lower-right corner while a video or picture shows. */
function Countdown({ secondsLeft }: { secondsLeft: () => number | null }) {
  const [text, setText] = useState<string | null>(null);
  const read = useRef(secondsLeft);
  read.current = secondsLeft;

  useEffect(() => {
    const tick = () => {
      const s = read.current();
      if (s === null || !Number.isFinite(s)) return setText(null);
      const total = Math.max(0, Math.ceil(s));
      setText(`${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, []);

  if (text === null) return null;
  return (
    <View style={styles.countdown} pointerEvents="none">
      <Text style={styles.countdownText}>{text}</Text>
    </View>
  );
}

function IdlePrompt({ title, subtitle }: { title: string; subtitle: string }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.15] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });

  return (
    <View style={styles.prompt}>
      <Animated.View style={[styles.ring, { transform: [{ scale }], opacity }]}>
        <View style={styles.cardShape} />
      </Animated.View>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  imageOverlay: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  prompt: { alignItems: 'center' },
  ring: {
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 4,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  cardShape: {
    width: 90,
    height: 60,
    borderRadius: 8,
    borderWidth: 3,
    borderColor: colors.accent,
  },
  title: { color: colors.text, fontSize: 48, fontWeight: '700', textAlign: 'center' },
  subtitle: { color: colors.textMuted, fontSize: 24, marginTop: spacing.md, textAlign: 'center' },
  message: { color: colors.text, fontSize: 40, fontWeight: '600', textAlign: 'center' },
  middleWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  middle: { width: 240, height: 240 },
  corner: { position: 'absolute', width: 100, height: 100 },
  countdown: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 6,
    backgroundColor: colors.overlay,
  },
  countdownText: { color: colors.text, fontSize: 18, fontWeight: '600', fontVariant: ['tabular-nums'] },
  topLeft: { top: 0, left: 0 },
  topRight: { top: 0, right: 0 },
  bottomLeft: { bottom: 0, left: 0 },
  bottomRight: { bottom: 0, right: 0 },
});
