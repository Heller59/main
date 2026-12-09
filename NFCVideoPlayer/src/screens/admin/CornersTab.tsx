import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Field, Section, ui } from '../../components/ui';
import { CODE_PATTERN, CORNERS, type Corner, type CornerLink } from '../../lib/config';
import { useConfig } from '../../lib/ConfigContext';
import { colors, radius, spacing } from '../../theme';

type Draft = CornerLink & { corner: Corner };

/**
 * Optional hidden corners on the tap screen. Holding a set-up corner for 3
 * seconds asks for its code; the right code plays its video, like a card.
 * Top left is the staff unlock when admin access is by corner + PIN.
 */
export function CornersTab() {
  const { config, update } = useConfig();
  const [draft, setDraft] = useState<Draft | null>(null);

  const adminCorner = config.adminAccess === 'corner';
  const videoName = (id: string | null) => config.videos.find((v) => v.id === id)?.name;

  const codeOk = !!draft && CODE_PATTERN.test(draft.code);
  const hasVideo = !!draft?.videoId && config.videos.some((v) => v.id === draft.videoId);

  const save = () => {
    if (!draft || !codeOk || !hasVideo) return;
    const { corner, code, videoId } = draft;
    update((c) => ({ ...c, corners: { ...c.corners, [corner]: { code, videoId } } }));
    setDraft(null);
  };

  const turnOff = (corner: Corner) => {
    update((c) => {
      const corners = { ...c.corners };
      delete corners[corner];
      return { ...c, corners };
    });
    setDraft(null);
  };

  const label = (corner: Corner) => CORNERS.find((c) => c.key === corner)!.label;

  return (
    <View>
      <Text style={[ui.muted, styles.intro]}>
        Each corner of the tap screen can hide a video. Players hold the corner for 3 seconds, enter its code, and the
        video plays. Corners are optional: one that isn't set up does nothing.
      </Text>

      {draft && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>{label(draft.corner)} corner</Text>
          <View style={styles.codeField}>
            <Field
              label="Code (4 to 8 digits)"
              value={draft.code}
              onChangeText={(code) => setDraft({ ...draft, code: code.replace(/\D/g, '') })}
              keyboardType="number-pad"
              maxLength={8}
            />
          </View>
          <Text style={styles.pickLabel}>Video to play</Text>
          {config.videos.length === 0 ? (
            <Text style={ui.warn}>No videos yet. Import one on the Videos tab first.</Text>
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
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{v.name}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {(!codeOk || (!hasVideo && config.videos.length > 0)) && (
            <Text style={[ui.warn, styles.hint]}>
              {!codeOk ? 'Enter a code of 4 to 8 digits' : 'Pick a video'} before saving.
            </Text>
          )}
          <View style={styles.actions}>
            <Button label="Save" variant="primary" onPress={save} disabled={!codeOk || !hasVideo} />
            <Button label="Cancel" onPress={() => setDraft(null)} />
            {config.corners[draft.corner] && (
              <Button label="Turn off this corner" variant="danger" onPress={() => turnOff(draft.corner)} />
            )}
          </View>
        </View>
      )}

      <Section title="Corners">
        {CORNERS.map(({ key, label: name }) => {
          if (key === 'topLeft' && adminCorner) {
            return (
              <View key={key} style={ui.row}>
                <View style={ui.rowMain}>
                  <Text style={ui.rowTitle}>{name}</Text>
                  <Text style={ui.rowSub}>Hold 3 seconds, then the staff PIN. Change on the Admin access tab.</Text>
                </View>
                <Text style={styles.admin}>Administrator unlock</Text>
              </View>
            );
          }
          const link = config.corners[key];
          const video = link && videoName(link.videoId);
          return (
            <Pressable
              key={key}
              onPress={() => setDraft({ corner: key, code: link?.code ?? '', videoId: link?.videoId ?? null })}
              style={ui.row}
            >
              <View style={ui.rowMain}>
                <Text style={ui.rowTitle}>{name}</Text>
                <Text style={[ui.rowSub, ui.mono]}>{link ? `Code ${link.code}` : 'Not set up'}</Text>
              </View>
              {!link ? (
                <Text style={ui.muted}>Off</Text>
              ) : video ? (
                <Text style={ui.muted}>▶ {video}</Text>
              ) : (
                <Text style={ui.warn}>No video (does nothing)</Text>
              )}
            </Pressable>
          );
        })}
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: spacing.lg },
  panel: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.accent,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  panelTitle: { color: colors.accent, fontSize: 22, fontWeight: '700', marginBottom: spacing.sm },
  codeField: { width: 240 },
  hint: { marginTop: spacing.md },
  admin: { color: colors.accent, fontSize: 15, fontWeight: '700' },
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
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
});
