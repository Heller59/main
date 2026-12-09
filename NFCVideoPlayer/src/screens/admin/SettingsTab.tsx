import { useState } from 'react';
import { Alert, Image, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';

import { Button, Field, Section, ui } from '../../components/ui';
import { DEFAULT_PIN } from '../../lib/config';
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
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinMessage, setPinMessage] = useState<{ ok: boolean; text: string } | null>(null);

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

      <Section title="Staff PIN">
        {config.pin === DEFAULT_PIN && (
          <Text style={[ui.warn, styles.gap]}>Still using the default PIN ({DEFAULT_PIN}). Change it before the room opens.</Text>
        )}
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

      <Section title="About">
        <Text style={ui.muted}>Version {Constants.expoConfig?.version ?? 'unknown'}</Text>
        <Text style={ui.muted}>To open this screen from the tap screen, hold the top-left corner for 3 seconds.</Text>
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  ok: { color: colors.success, fontSize: 14 },
  gap: { marginBottom: spacing.md },
  pinField: { width: 180 },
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
