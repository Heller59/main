import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

import { CardReaderInput } from '../components/CardReaderInput';
import { PinPad } from '../components/PinPad';
import { useConfig } from '../lib/ConfigContext';
import { imageExists, imageUri } from '../lib/images';
import { videoExists, videoUri } from '../lib/videos';
import { colors, spacing } from '../theme';

/** Ignore the same card again within this window (readers can double-read). */
const SAME_CARD_DEBOUNCE_MS = 2000;
const MESSAGE_MS = 4000;
const ADMIN_HOLD_MS = 3000;

type Mode = 'idle' | 'playing' | 'message';

/**
 * The player-facing screen: waits for a card, plays its video full screen,
 * then returns to the "tap your card" screen. Staff open the admin screen
 * either by holding the top-left corner for 3 seconds and entering the PIN, or
 * by tapping an admin card, depending on config.adminAccess (never both).
 */
export function KioskScreen({ onOpenAdmin }: { onOpenAdmin: () => void }) {
  const { config } = useConfig();
  const [mode, setMode] = useState<Mode>('idle');
  const [message, setMessage] = useState('');
  const [pinVisible, setPinVisible] = useState(false);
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
    if (modeRef.current === 'playing' && config.tapWhilePlaying === 'ignore') return;

    const card = config.cards.find((c) => c.uid === uid);
    const video = card && config.videos.find((v) => v.id === card.videoId);
    if (!video || !videoExists(video)) {
      showMessage(config.unknownCardMessage);
      return;
    }

    clearMessageTimer();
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

      {/* Hidden staff entry: hold the top-left corner (corner mode only). */}
      {config.adminAccess === 'corner' && (
        <Pressable
          style={styles.adminCorner}
          delayLongPress={ADMIN_HOLD_MS}
          onLongPress={() => setPinVisible(true)}
        />
      )}

      {!pinVisible && <CardReaderInput onScan={handleScan} />}

      <PinPad
        visible={pinVisible}
        pin={config.pin}
        onCancel={() => setPinVisible(false)}
        onSuccess={() => {
          setPinVisible(false);
          player.pause();
          onOpenAdmin();
        }}
      />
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
  adminCorner: { position: 'absolute', top: 0, left: 0, width: 100, height: 100 },
});
