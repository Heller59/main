import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../theme';

const AUTO_CLOSE_MS = 30_000;

type Props = {
  visible: boolean;
  /** The PIN to check against. */
  pin: string;
  title?: string;
  errorText?: string;
  onSuccess: () => void;
  onCancel: () => void;
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];

export function PinPad({ visible, pin, title = 'Staff Access', errorText = 'Wrong PIN', onSuccess, onCancel }: Props) {
  const [entry, setEntry] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!visible) {
      setEntry('');
      setError(false);
      return;
    }
    // Close on its own if someone opens it and walks away.
    const timer = setTimeout(onCancel, AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [visible, entry, onCancel]);

  const press = (key: string) => {
    setError(false);
    if (key === 'C') return setEntry('');
    if (key === '⌫') return setEntry((e) => e.slice(0, -1));
    const next = entry + key;
    if (next.length < pin.length) return setEntry(next);
    if (next === pin) {
      setEntry('');
      onSuccess();
    } else {
      setEntry('');
      setError(true);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <View style={styles.dots}>
            {Array.from({ length: pin.length }, (_, i) => (
              <View key={i} style={[styles.dot, i < entry.length && styles.dotFilled]} />
            ))}
          </View>
          <Text style={[styles.error, !error && styles.errorHidden]}>{errorText}</Text>
          <View style={styles.grid}>
            {KEYS.map((key) => (
              <Pressable
                key={key}
                onPress={() => press(key)}
                style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
              >
                <Text style={styles.keyText}>{key}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={onCancel} style={styles.cancel}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const KEY_SIZE = 72;

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: { color: colors.text, fontSize: 22, fontWeight: '600', marginBottom: spacing.md },
  dots: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.sm },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.textMuted,
  },
  dotFilled: { backgroundColor: colors.accent, borderColor: colors.accent },
  error: { color: colors.danger, marginBottom: spacing.sm },
  errorHidden: { opacity: 0 },
  grid: {
    width: KEY_SIZE * 3 + spacing.sm * 2,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  key: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: KEY_SIZE / 2,
    backgroundColor: colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyPressed: { backgroundColor: colors.border },
  keyText: { color: colors.text, fontSize: 26 },
  cancel: { marginTop: spacing.md, padding: spacing.sm },
  cancelText: { color: colors.textMuted, fontSize: 16 },
});
