import { useState } from 'react';
import { Alert, Image, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';

import { Button, Field, Section, ui } from '../../components/ui';
import { useConfig } from '../../lib/ConfigContext';
import { deleteImage, imageExists, importImage, imageUri } from '../../lib/images';
import { colors, radius, spacing } from '../../theme';

export function SettingsTab() {
  const { config, update } = useConfig();
  const [texts, setTexts] = useState({
    idleTitle: config.idleTitle,
    idleSubtitle: config.idleSubtitle,
    unknownCardMessage: config.unknownCardMessage,
  });
  const [textsSaved, setTextsSaved] = useState(false);

  const [imageBusy, setImageBusy] = useState(false);
  const hasImage = imageExists(config.idleImageFileName);

  const chooseImage = async () => {
    setImageBusy(true);
    try {
      const fileName = await importImage();
      if (fileName) {
        const old = config.idleImageFileName;
        update((c) => ({ ...c, idleImageFileName: fileName, idleDisplay: 'image' }));
        if (old && old !== fileName) deleteImage(old);
      }
    } catch (e) {
      Alert.alert('Image import failed', String(e));
    } finally {
      setImageBusy(false);
    }
  };

  const removeImage = () => {
    deleteImage(config.idleImageFileName);
    update((c) => ({ ...c, idleImageFileName: null }));
  };

  const saveTexts = () => {
    update((c) => ({ ...c, ...texts }));
    setTextsSaved(true);
  };

  return (
    <View>
      <Section title="Tap screen (while waiting for a card)">
        <View style={[styles.inline, styles.gap]}>
          <Button
            label="Show text"
            variant={config.idleDisplay === 'text' ? 'primary' : 'secondary'}
            onPress={() => update((c) => ({ ...c, idleDisplay: 'text' }))}
          />
          <Button
            label="Show an image"
            variant={config.idleDisplay === 'image' ? 'primary' : 'secondary'}
            onPress={() => update((c) => ({ ...c, idleDisplay: 'image' }))}
          />
        </View>

        {config.idleDisplay === 'image' ? (
          <View style={styles.gap}>
            <View style={styles.imageRow}>
              <View style={styles.previewBox}>
                {hasImage ? (
                  <Image
                    source={{ uri: imageUri(config.idleImageFileName!) }}
                    style={StyleSheet.absoluteFill}
                    resizeMode={config.idleImageFit}
                  />
                ) : (
                  <Text style={[ui.muted, styles.previewEmpty]}>No image chosen</Text>
                )}
              </View>
              <View style={styles.imageControls}>
                <Button
                  label={imageBusy ? 'Copying image…' : hasImage ? 'Replace image' : 'Choose image'}
                  variant="primary"
                  onPress={chooseImage}
                  disabled={imageBusy}
                />
                {hasImage && <Button label="Remove image" variant="danger" onPress={removeImage} />}
                <Text style={[ui.muted, styles.fitLabel]}>How the image fits the screen</Text>
                <View style={styles.inline}>
                  <Button
                    label="Show whole image"
                    variant={config.idleImageFit === 'contain' ? 'primary' : 'secondary'}
                    onPress={() => update((c) => ({ ...c, idleImageFit: 'contain' }))}
                  />
                  <Button
                    label="Fill screen"
                    variant={config.idleImageFit === 'cover' ? 'primary' : 'secondary'}
                    onPress={() => update((c) => ({ ...c, idleImageFit: 'cover' }))}
                  />
                </View>
              </View>
            </View>
            <Text style={ui.muted}>
              Best size: 1920 × 1200 pixels (landscape), PNG or JPG. "Show whole image" adds black bars if the shape
              doesn't match; "Fill screen" crops the edges instead.
            </Text>
            {!hasImage && <Text style={ui.warn}>Until an image is chosen, the tap screen shows the text below.</Text>}
          </View>
        ) : null}

        {(config.idleDisplay === 'text' || !hasImage) && (
          <>
            <Field
              label="Title"
              value={texts.idleTitle}
              onChangeText={(idleTitle) => {
                setTexts({ ...texts, idleTitle });
                setTextsSaved(false);
              }}
            />
            <Field
              label="Subtitle (leave empty to hide)"
              value={texts.idleSubtitle}
              onChangeText={(idleSubtitle) => {
                setTexts({ ...texts, idleSubtitle });
                setTextsSaved(false);
              }}
            />
          </>
        )}
        <Field
          label="Message for a card that isn't set up"
          value={texts.unknownCardMessage}
          onChangeText={(unknownCardMessage) => {
            setTexts({ ...texts, unknownCardMessage });
            setTextsSaved(false);
          }}
        />
        <View style={styles.inline}>
          <Button label="Save text" variant="primary" onPress={saveTexts} />
          {textsSaved && <Text style={styles.ok}>Saved.</Text>}
        </View>
      </Section>

      <Section title="Card tapped while a video is playing">
        <View style={styles.inline}>
          <Button
            label="Switch to the new video"
            variant={config.tapWhilePlaying === 'switch' ? 'primary' : 'secondary'}
            onPress={() => update((c) => ({ ...c, tapWhilePlaying: 'switch' }))}
          />
          <Button
            label="Ignore it until the video ends"
            variant={config.tapWhilePlaying === 'ignore' ? 'primary' : 'secondary'}
            onPress={() => update((c) => ({ ...c, tapWhilePlaying: 'ignore' }))}
          />
        </View>
      </Section>

      <Section title="About">
        <Text style={ui.muted}>Version {Constants.expoConfig?.version ?? 'unknown'}</Text>
        <Text style={ui.muted}>
          {config.adminAccess === 'cards'
            ? 'To open this screen from the tap screen, tap an admin card.'
            : 'To open this screen from the tap screen, hold the middle of the screen for 7 seconds and enter the PIN.'}{' '}
          Change this on the Admin access tab.
        </Text>
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  ok: { color: colors.success, fontSize: 14 },
  gap: { marginBottom: spacing.md },
  imageRow: { flexDirection: 'row', gap: spacing.lg, marginBottom: spacing.md },
  // Same 16:10 shape as the Tab A8 screen, so the preview matches what players see.
  previewBox: {
    width: 320,
    height: 200,
    backgroundColor: '#000',
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewEmpty: { textAlign: 'center' },
  imageControls: { flex: 1, gap: spacing.sm, alignItems: 'flex-start' },
  fitLabel: { marginTop: spacing.sm },
});
