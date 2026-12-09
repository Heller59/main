import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CardReaderInput } from '../../components/CardReaderInput';
import { Button, Field, Section, ui } from '../../components/ui';
import { isPicture, type CardLink } from '../../lib/config';
import { useConfig } from '../../lib/ConfigContext';
import { colors, radius, spacing } from '../../theme';

type Draft = CardLink & { isNew: boolean };

export function CardsTab() {
  const { config, update } = useConfig();
  const [scanning, setScanning] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const videoName = (id: string | null) => {
    const v = config.videos.find((x) => x.id === id);
    return v && `${isPicture(v) ? '🖼' : '▶'} ${v.name}`;
  };

  const onScan = (uid: string) => {
    setScanning(false);
    // A card is either a video card or an admin card, never both.
    const adminCard = config.adminCards.find((c) => c.uid === uid);
    if (adminCard) {
      setScanError(
        `That card is an admin card ("${adminCard.label}"). Use a different card, or remove it on the Admin access tab first.`,
      );
      return;
    }
    setScanError(null);
    const existing = config.cards.find((c) => c.uid === uid);
    setDraft(
      existing
        ? { ...existing, isNew: false }
        : { uid, label: `Card ${config.cards.length + 1}`, videoId: null, isNew: true },
    );
  };

  // A card can only be saved once it points at a video or picture that still exists.
  const hasVideo = !!draft?.videoId && config.videos.some((v) => v.id === draft.videoId);

  const save = () => {
    if (!draft || !hasVideo) return;
    const { isNew: _isNew, ...card } = draft;
    const saved: CardLink = { ...card, label: card.label.trim() || card.uid };
    update((c) => ({
      ...c,
      cards: [...c.cards.filter((x) => x.uid !== saved.uid), saved],
    }));
    setDraft(null);
  };

  const remove = () => {
    if (!draft) return;
    update((c) => ({ ...c, cards: c.cards.filter((x) => x.uid !== draft.uid) }));
    setDraft(null);
  };

  const sorted = [...config.cards].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  return (
    <View>
      {scanning ? (
        <View style={styles.panel}>
          <CardReaderInput onScan={onScan} />
          <Text style={styles.panelTitle}>Tap a card on the reader now</Text>
          <Text style={ui.muted}>A new card gets added. A card that's already set up opens for editing.</Text>
          <View style={styles.actions}>
            <Button label="Cancel" onPress={() => setScanning(false)} />
          </View>
        </View>
      ) : draft ? (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{draft.isNew ? 'New card' : 'Edit card'}</Text>
          <Text style={[ui.muted, ui.mono, styles.uid]}>Card ID: {draft.uid}</Text>
          <Field
            label="Label (for staff, e.g. Clue 1 or Red card)"
            value={draft.label}
            onChangeText={(label) => setDraft({ ...draft, label })}
          />
          <Text style={styles.pickLabel}>Video or picture to show</Text>
          {config.videos.length === 0 ? (
            <Text style={ui.warn}>Nothing to show yet. Import a video or picture on the Videos & pictures tab first.</Text>
          ) : (
            <View style={styles.chips}>
              {config.videos.map((v) => {
                const selected = draft.videoId === v.id;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => setDraft({ ...draft, videoId: v.id })}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {isPicture(v) ? '🖼 ' : '▶ '}
                      {v.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {!hasVideo && config.videos.length > 0 && (
            <Text style={[ui.warn, styles.hint]}>Pick a video or picture for this card before saving.</Text>
          )}
          <View style={styles.actions}>
            <Button label="Save" variant="primary" onPress={save} disabled={!hasVideo} />
            <Button label="Cancel" onPress={() => setDraft(null)} />
            {!draft.isNew && <Button label="Remove card" variant="danger" onPress={remove} />}
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          <Button
            label="Scan a card to add or edit"
            variant="primary"
            onPress={() => {
              setScanError(null);
              setScanning(true);
            }}
          />
        </View>
      )}
      {scanError && <Text style={[ui.warn, styles.error]}>{scanError}</Text>}

      <Section title={`Cards (${config.cards.length})`}>
        {sorted.length === 0 && <Text style={ui.muted}>No cards set up yet.</Text>}
        {sorted.map((card) => {
          const name = videoName(card.videoId);
          return (
            <Pressable
              key={card.uid}
              onPress={() => {
                setScanning(false);
                setDraft({ ...card, isNew: false });
              }}
              style={ui.row}
            >
              <View style={ui.rowMain}>
                <Text style={ui.rowTitle}>{card.label}</Text>
                <Text style={[ui.rowSub, ui.mono]}>{card.uid}</Text>
              </View>
              {name ? <Text style={ui.muted}>{name}</Text> : <Text style={ui.warn}>Nothing assigned</Text>}
            </Pressable>
          );
        })}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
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
  hint: { marginTop: spacing.md },
  error: { marginBottom: spacing.lg },
  pickLabel: {
    color: colors.tealBright,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: spacing.xs,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { color: colors.text, fontSize: 15 },
  chipTextSelected: { color: colors.accentText, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.lg },
});
