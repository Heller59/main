import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button, Field, Section, ui } from '../../components/ui';
import { VideoPreview } from '../../components/VideoPreview';
import type { Video } from '../../lib/config';
import { useConfig } from '../../lib/ConfigContext';
import { deleteVideoFile, freeSpaceGb, importVideo, videoSizeMb } from '../../lib/videos';
import { spacing } from '../../theme';

export function VideosTab() {
  const { config, update } = useConfig();
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const [preview, setPreview] = useState<Video | null>(null);

  const doImport = async () => {
    setBusy(true);
    try {
      const video = await importVideo();
      if (video) update((c) => ({ ...c, videos: [...c.videos, video] }));
    } catch (e) {
      Alert.alert('Import failed', String(e));
    } finally {
      setBusy(false);
    }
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
      used ? `${used} card(s) or corner(s) use this video and will play nothing until you pick another.` : undefined,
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
        <Button label={busy ? 'Copying video…' : 'Import a video'} variant="primary" onPress={doImport} disabled={busy} />
        <Text style={ui.muted}>{freeSpaceGb().toFixed(1)} GB free on the tablet</Text>
      </View>
      <Text style={[ui.muted, styles.hint]}>
        Copy videos to the tablet first (USB cable, Google Drive, etc.), then import them here. The app keeps its own
        copy, so you can delete the original afterwards. MP4 (H.264) plays most reliably.
      </Text>

      <Section title={`Videos (${config.videos.length})`}>
        {config.videos.length === 0 && <Text style={ui.muted}>No videos imported yet.</Text>}
        {config.videos.map((video) => {
          const size = videoSizeMb(video);
          const used =
      config.cards.filter((c) => c.videoId === video.id).length +
      Object.values(config.corners).filter((c) => c?.videoId === video.id).length;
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
                <Text style={ui.rowTitle}>{video.name}</Text>
                {size === null ? (
                  <Text style={ui.warn}>File is missing. Delete this entry and import it again.</Text>
                ) : (
                  <Text style={ui.rowSub}>
                    {size.toFixed(1)} MB · used by {used} card{used === 1 ? '' : 's'}
                  </Text>
                )}
              </View>
              <Button label="Preview" onPress={() => setPreview(video)} disabled={size === null} />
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
