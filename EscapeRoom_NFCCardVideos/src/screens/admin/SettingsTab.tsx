import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';

import { Button, Field, Section, ui } from '../../components/ui';
import { DEFAULT_PIN } from '../../lib/config';
import { useConfig } from '../../lib/ConfigContext';
import { colors, spacing } from '../../theme';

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
      <Section title="Tap screen text">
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
});
