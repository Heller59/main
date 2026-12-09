import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CardReaderInput } from '../../components/CardReaderInput';
import { Button, Field, Section, ui } from '../../components/ui';
import { type AdminCard, DEFAULT_PIN } from '../../lib/config';
import { useConfig } from '../../lib/ConfigContext';
import { colors, radius, spacing } from '../../theme';

type Draft = AdminCard & { isNew: boolean };

const PIN_REVEAL_MS = 10_000;

/**
 * How staff open the setup screen: a long press in the middle of the screen + PIN, or admin cards.
 * Guards against lockout: card access can't be chosen without at least one
 * admin card, and the last admin card can't be removed while it's in use.
 */
export function AccessTab() {
  const { config, update } = useConfig();
  const [scanning, setScanning] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMessage, setPinMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [showPin, setShowPin] = useState(false);

  // A revealed PIN hides itself again after a few seconds.
  useEffect(() => {
    if (!showPin) return;
    const timer = setTimeout(() => setShowPin(false), PIN_REVEAL_MS);
    return () => clearTimeout(timer);
  }, [showPin]);

  const hasAdminCards = config.adminCards.length > 0;
  const usingCards = config.adminAccess === 'cards';

  const onScan = (uid: string) => {
    setScanning(false);
    const videoCard = config.cards.find((c) => c.uid === uid);
    if (videoCard) {
      setScanError(
        `That card already plays a video ("${videoCard.label}"). Use a different card, or remove it on the Cards tab first.`,
      );
      return;
    }
    setScanError(null);
    const existing = config.adminCards.find((c) => c.uid === uid);
    setDraft(
      existing
        ? { ...existing, isNew: false }
        : { uid, label: `Admin card ${config.adminCards.length + 1}`, isNew: true },
    );
  };

  const save = () => {
    if (!draft) return;
    const saved: AdminCard = { uid: draft.uid, label: draft.label.trim() || draft.uid };
    update((c) => ({
      ...c,
      adminCards: [...c.adminCards.filter((x) => x.uid !== saved.uid), saved],
    }));
    setDraft(null);
  };

  // Removing the only admin card while card access is on would lock staff out.
  const canRemove = !usingCards || config.adminCards.length > 1;

  const remove = () => {
    if (!draft || !canRemove) return;
    update((c) => ({ ...c, adminCards: c.adminCards.filter((x) => x.uid !== draft.uid) }));
    setDraft(null);
  };

  const choosePin = () => update((c) => ({ ...c, adminAccess: 'pin' }));
  const chooseCards = () => {
    if (!hasAdminCards) return;
    update((c) => (c.adminCards.length > 0 ? { ...c, adminAccess: 'cards' } : c));
  };

  const savePin = () => {
    if (!/^\d{4,8}$/.test(newPin)) {
      setPinMessage({ ok: false, text: 'PIN must be 4 to 8 digits.' });
    } else if (newPin !== confirmPin) {
      setPinMessage({ ok: false, text: "The two PINs don't match." });
    } else {
      update((c) => ({ ...c, pin: newPin }));
      setNewPin('');
      setConfirmPin('');
      setPinMessage({ ok: true, text: 'PIN changed.' });
    }
  };

  const sorted = [...config.adminCards].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  return (
    <View>
      <Section title="How staff open this screen">
        <View style={styles.inline}>
          <Button
            label="Hold middle of screen + PIN"
            variant={config.adminAccess === 'pin' ? 'primary' : 'secondary'}
            onPress={choosePin}
          />
          <Button
            label="Tap an admin card"
            variant={usingCards ? 'primary' : 'secondary'}
            onPress={chooseCards}
            disabled={!hasAdminCards}
          />
        </View>
        {config.adminAccess === null && <Text style={[ui.warn, styles.hint]}>Not chosen yet. Pick one to continue.</Text>}
        {!hasAdminCards && (
          <Text style={[ui.muted, styles.hint]}>To use admin cards, add at least one admin card below first.</Text>
        )}
        {config.adminAccess === 'pin' && (
          <Text style={[ui.muted, styles.hint]}>
            On the main screen, hold the middle of the screen for 7 seconds, then enter the PIN. Admin cards do nothing.
          </Text>
        )}
        {usingCards && (
          <Text style={[ui.muted, styles.hint]}>
            On the main screen, tap any admin card to open this screen straight away. Holding the middle of the screen does nothing.
          </Text>
        )}
      </Section>

      {config.adminAccess === 'pin' && (
        <Section title="Staff PIN">
          {config.pin === DEFAULT_PIN && (
            <Text style={[ui.warn, styles.gap]}>
              Still using the default PIN ({DEFAULT_PIN}). Change it before the room opens.
            </Text>
          )}
          <View style={[styles.inline, styles.gap]}>
            <Text style={styles.currentPin}>
              Current PIN: <Text style={ui.mono}>{showPin ? config.pin : '•'.repeat(config.pin.length)}</Text>
            </Text>
            <Button label={showPin ? 'Hide' : 'Show'} variant="secondary" onPress={() => setShowPin((v) => !v)} />
          </View>
          <View style={styles.inline}>
            <View style={styles.pinField}>
              <Field label="New PIN" value={newPin} onChangeText={setNewPin} keyboardType="number-pad" secureTextEntry maxLength={8} />
            </View>
            <View style={styles.pinField}>
              <Field label="Confirm PIN" value={confirmPin} onChangeText={setConfirmPin} keyboardType="number-pad" secureTextEntry maxLength={8} />
            </View>
            <Button label="Change PIN" variant="primary" onPress={savePin} />
          </View>
          {pinMessage && <Text style={pinMessage.ok ? styles.ok : ui.warn}>{pinMessage.text}</Text>}
        </Section>
      )}

      <Section title={`Admin cards (${config.adminCards.length})`}>
        {scanning ? (
          <View style={styles.panel}>
            <CardReaderInput onScan={onScan} />
            <Text style={styles.panelTitle}>Tap a card on the reader now</Text>
            <Text style={ui.muted}>A new card is added as an admin card. An existing admin card opens for editing.</Text>
            <View style={styles.actions}>
              <Button label="Cancel" onPress={() => setScanning(false)} />
            </View>
          </View>
        ) : draft ? (
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>{draft.isNew ? 'New admin card' : 'Edit admin card'}</Text>
            <Text style={[ui.muted, ui.mono, styles.uid]}>Card ID: {draft.uid}</Text>
            <Field
              label="Name (for staff, e.g. Manager card)"
              value={draft.label}
              onChangeText={(label) => setDraft({ ...draft, label })}
            />
            {!draft.isNew && !canRemove && (
              <Text style={ui.warn}>This is the only admin card. Add another, or switch to the middle of screen + PIN, before removing it.</Text>
            )}
            <View style={styles.actions}>
              <Button label="Save" variant="primary" onPress={save} />
              <Button label="Cancel" onPress={() => setDraft(null)} />
              {!draft.isNew && <Button label="Remove card" variant="danger" onPress={remove} disabled={!canRemove} />}
            </View>
          </View>
        ) : (
          <View style={styles.actions}>
            <Button
              label="Scan an admin card to add or edit"
              variant="primary"
              onPress={() => {
                setScanError(null);
                setScanning(true);
              }}
            />
          </View>
        )}
        {scanError && <Text style={[ui.warn, styles.gap]}>{scanError}</Text>}

        {sorted.length === 0 && <Text style={ui.muted}>No admin cards yet.</Text>}
        {sorted.map((card) => (
          <Pressable
            key={card.uid}
            onPress={() => {
              setScanning(false);
              setScanError(null);
              setDraft({ ...card, isNew: false });
            }}
            style={ui.row}
          >
            <View style={ui.rowMain}>
              <Text style={ui.rowTitle}>{card.label}</Text>
              <Text style={[ui.rowSub, ui.mono]}>{card.uid}</Text>
            </View>
            <Text style={ui.muted}>Opens setup</Text>
          </Pressable>
        ))}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  hint: { marginTop: spacing.md },
  gap: { marginBottom: spacing.md },
  ok: { color: colors.success, fontSize: 14 },
  pinField: { width: 180 },
  currentPin: { color: colors.text, fontSize: 16, marginRight: spacing.sm },
  panel: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  panelTitle: { color: colors.accent, fontSize: 22, fontWeight: '700', marginBottom: spacing.sm },
  uid: { marginBottom: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.lg },
});
