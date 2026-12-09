import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button, Field, Section, ui } from '../../components/ui';
import { VideoPreview } from '../../components/VideoPreview';
import { isPicture, pictureSeconds, type Video } from '../../lib/config';
import { useConfig } from '../../lib/ConfigContext';
import { deleteVideoFile, freeSpaceGb, importPicture, importVideo, videoSizeMb } from '../../lib/videos';
import { spacing } from '../../theme';

export function MediaTab() {
  const { config, update } = useConfig();
  const [busy, setBusy] = useState<'video' | 'picture' | null>(null);
  const [seconds, setSeconds] = useState<{ id: string; text: string } | null>(null);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [preview, setPreview] = useState<Video | null>(null);

  const doImport = async (kind: 'video' | 'picture') => {
    setBusy(kind);
    try {
      const item = kind === 'video' ? await importVideo() : await importPicture();
      if (item) update((c) => ({ ...c, videos: [...c.videos, item] }));
    } catch (e) {
      Alert.alert('Import failed', String(e));
    } finally {
      setBusy(null);
    }
  };

  /** Pictures: whole seconds, 1 to 600. Anything else keeps the old value. */
  const saveSeconds = () => {
    if (!seconds) return;
    const n = Math.round(Number(seconds.text));
    if (Number.isFinite(n) && n >= 1 && n <= 600) {
      update((c) => ({ ...c, videos: c.videos.map((v) => (v.id === seconds.id ? { ...v, seconds: n } : v)) }));
    }
    setSeconds(null);
  };

  const saveRename = () => {
    if (!renaming) return;
    const name = renaming.name.trim();
    if (name) {
      update((c) => ({ ...c, videos: c.videos.map((v) => (v.id === renaming.id ? { ...v, name } : v)) }));
    }
    setRenaming(null);
  };

  const confirmDelete = (video: Video) => {
    const used =
      config.cards.filter((c) => c.videoId === video.id).length +
      Object.values(config.corners).filter((c) => c?.videoId === video.id).length;
    Alert.alert(
      `Delete "${video.name}"?`,
      used ? `${used} card(s) or corner(s) use this and will show nothing until you pick another.` : undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            deleteVideoFile(video);
            update((c) => ({
              ...c,
              videos: c.videos.filter((v) => v.id !== video.id),
              cards: c.cards.map((card) => (card.videoId === video.id ? { ...card, videoId: null } : card)),
              corners: Object.fromEntries(
                Object.entries(c.corners).map(([k, v]) => [k, v && v.videoId === video.id ? { ...v, videoId: null } : v]),
              ),
            }));
          },
        },
      ],
    );
  };

  return (
    <View>
      <View style={styles.top}>
        <Button
          label={busy === 'video' ? 'Copying video…' : 'Import a video'}
          variant="primary"
          onPress={() => doImport('video')}
          disabled={!!busy}
        />
        <Button
          label={busy === 'picture' ? 'Copying picture…' : 'Import a picture'}
          variant="primary"
          onPress={() => doImport('picture')}
          disabled={!!busy}
        />
        <Text style={ui.muted}>{freeSpaceGb().toFixed(1)} GB free on the tablet</Text>
      </View>
      <Text style={[ui.muted, styles.hint]}>
        Copy videos and pictures to the tablet first (USB cable, Google Drive, etc.), then import them here. The app
        keeps its own copy, so you can delete the original afterwards. MP4 (H.264) plays most reliably. Pictures show
        full screen for the number of seconds set on each one (10 by default), then the main screen comes back.
      </Text>

      <Section title={`Videos and pictures (${config.videos.length})`}>
        {config.videos.length === 0 && <Text style={ui.muted}>Nothing imported yet.</Text>}
        {config.videos.map((video) => {
          const size = videoSizeMb(video);
          const used =
            config.cards.filter((c) => c.videoId === video.id).length +
            Object.values(config.corners).filter((c) => c?.videoId === video.id).length;
          const picture = isPicture(video);
          if (seconds?.id === video.id) {
            return (
              <View key={video.id} style={ui.row}>
                <View style={ui.rowMain}>
                  <Field
                    label={`Seconds "${video.name}" stays on screen (1 to 600)`}
                    autoFocus
                    value={seconds.text}
                    keyboardType="number-pad"
                    maxLength={3}
                    onChangeText={(text) => setSeconds({ ...seconds, text: text.replace(/\D/g, '') })}
                    onSubmitEditing={saveSeconds}
                  />
                </View>
                <Button label="Save" variant="primary" onPress={saveSeconds} />
                <Button label="Cancel" onPress={() => setSeconds(null)} />
              </View>
            );
          }
          if (renaming?.id === video.id) {
            return (
              <View key={video.id} style={ui.row}>
                <View style={ui.rowMain}>
                  <Field
                    label="Name"
                    autoFocus
                    value={renaming.name}
                    onChangeText={(name) => setRenaming({ ...renaming, name })}
                    onSubmitEditing={saveRename}
                  />
                </View>
                <Button label="Save" variant="primary" onPress={saveRename} />
                <Button label="Cancel" onPress={() => setRenaming(null)} />
              </View>
            );
          }
          return (
            <View key={video.id} style={ui.row}>
              <View style={ui.rowMain}>
                <Text style={ui.rowTitle}>
                  {picture ? '🖼 ' : '▶ '}
                  {video.name}
                </Text>
                {size === null ? (
                  <Text style={ui.warn}>File is missing. Delete this entry and import it again.</Text>
                ) : (
                  <Text style={ui.rowSub}>
                    {picture ? `Picture · shows ${pictureSeconds(video)} s` : 'Video'} · {size.toFixed(1)} MB · used by{' '}
                    {used} card{used === 1 ? '' : 's'} or corner{used === 1 ? '' : 's'}
                  </Text>
                )}
              </View>
              <Button label="Preview" onPress={() => setPreview(video)} disabled={size === null} />
              {picture && (
                <Button
                  label="Seconds"
                  onPress={() => setSeconds({ id: video.id, text: String(pictureSeconds(video)) })}
                />
              )}
              <Button label="Rename" onPress={() => setRenaming({ id: video.id, name: video.name })} />
              <Button label="Delete" variant="danger" onPress={() => confirmDelete(video)} />
            </View>
          );
        })}
      </Section>

      <VideoPreview video={preview} onClose={() => setPreview(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  hint: { marginBottom: spacing.lg, fontSize: 13 },
});
