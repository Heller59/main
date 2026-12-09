import { Image, Modal, StyleSheet, Text, View } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

import { isPicture, type Video } from '../lib/config';
import { videoUri } from '../lib/videos';
import { colors, spacing } from '../theme';
import { Button } from './ui';

/** Staff-side preview: a video with normal playback controls, or a picture. */
export function VideoPreview({ video, onClose }: { video: Video | null; onClose: () => void }) {
  return (
    <Modal visible={!!video} animationType="fade" onRequestClose={onClose}>
      {video && (isPicture(video) ? <PicturePreview video={video} onClose={onClose} /> : <PreviewBody video={video} onClose={onClose} />)}
    </Modal>
  );
}

function PicturePreview({ video, onClose }: { video: Video; onClose: () => void }) {
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {video.name}
        </Text>
        <Button label="Close" onPress={onClose} />
      </View>
      <Image source={{ uri: videoUri(video) }} style={styles.video} resizeMode="contain" />
    </View>
  );
}

function PreviewBody({ video, onClose }: { video: Video; onClose: () => void }) {
  const player = useVideoPlayer({ uri: videoUri(video) }, (p) => p.play());

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {video.name}
        </Text>
        <Button label="Close" onPress={onClose} />
      </View>
      <VideoView player={player} style={styles.video} nativeControls contentFit="contain" />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    backgroundColor: colors.surface,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: '600', flex: 1, marginRight: spacing.md },
  video: { flex: 1 },
});
