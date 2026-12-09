import { useEffect, useRef } from 'react';
import { AppState, Keyboard, StyleSheet, TextInput, type TextInputInstance } from 'react-native';

import { normalizeUid } from '../lib/config';

/** Readers type a whole card ID in well under this; a pause means it's done. */
const IDLE_SUBMIT_MS = 300;
const MIN_UID_LENGTH = 4;

type Props = {
  onScan: (uid: string) => void;
};

/**
 * Receives card IDs from a USB keyboard-emulation NFC reader.
 *
 * The reader acts like a keyboard: it "types" the card ID and usually presses
 * Enter. This invisible text field keeps focus, collects those keystrokes and
 * reports the ID. It also submits after a short pause, for readers set up
 * without the Enter suffix. The on-screen keyboard is suppressed.
 *
 * Mount only one at a time, and only while no other text field is in use.
 */
export function CardReaderInput({ onScan }: Props) {
  const inputRef = useRef<TextInputInstance>(null);
  const bufferRef = useRef('');
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const clearTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
  };

  const submit = () => {
    clearTimer();
    const uid = normalizeUid(bufferRef.current);
    bufferRef.current = '';
    inputRef.current?.clear();
    if (uid.length >= MIN_UID_LENGTH) onScanRef.current(uid);
  };

  // Take focus on mount (not with autoFocus, which pops the on-screen keyboard
  // on Android despite showSoftInputOnFocus) and keep it. Anything that steals
  // it (a tap, a dialog) gets it taken back.
  useEffect(() => {
    inputRef.current?.focus();
    Keyboard.dismiss();
    const interval = setInterval(() => {
      if (!inputRef.current?.isFocused()) inputRef.current?.focus();
    }, 1000);
    // Coming back to the front can bring the keyboard up again.
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') Keyboard.dismiss();
    });
    return () => {
      sub.remove();
      clearInterval(interval);
      clearTimer();
    };
  }, []);

  return (
    <TextInput
      ref={inputRef}
      showSoftInputOnFocus={false}
      caretHidden
      autoCorrect={false}
      autoCapitalize="none"
      autoComplete="off"
      importantForAutofill="no"
      submitBehavior="submit"
      onChangeText={(text) => {
        bufferRef.current = text;
        clearTimer();
        timerRef.current = setTimeout(submit, IDLE_SUBMIT_MS);
      }}
      onSubmitEditing={submit}
      onBlur={() => setTimeout(() => inputRef.current?.focus(), 50)}
      style={styles.hidden}
    />
  );
}

const styles = StyleSheet.create({
  // Must stay rendered (not display: none) or it can't hold focus.
  hidden: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    top: 0,
    left: 0,
  },
});
