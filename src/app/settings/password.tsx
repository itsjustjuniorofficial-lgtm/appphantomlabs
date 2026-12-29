import { useState } from 'react';
import { Text } from 'react-native';
import { Field } from '../../components/forms';
import { BackHeader, Button, Card, Screen } from '../../components/ui';
import { changePassword } from '../../lib/api';
import { errorText } from '../../lib/store';
import { colors, space, type } from '../../lib/theme';

/** You → Settings → Change password. */
export default function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  async function save() {
    setBusy(true);
    setNote(null);
    try {
      await changePassword(current, next);
      setCurrent('');
      setNext('');
      setNote({ text: 'Password changed.' });
    } catch (e) {
      setNote({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <BackHeader eyebrow="Settings" title="Change password" />
      <Card style={{ gap: space.md }}>
        <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoCapitalize="none" autoComplete="current-password" accessibilityLabel="Current password" />
        <Field
          label="New password"
          value={next}
          onChangeText={setNext}
          placeholder="At least 8 characters"
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          accessibilityLabel="New password"
        />
        <Button label={busy ? 'Saving…' : 'Save password'} disabled={busy || !current || next.length < 8} onPress={save} />
        {note ? <Text style={[type.body, { color: note.bad ? colors.danger : colors.text }]}>{note.text}</Text> : null}
      </Card>
    </Screen>
  );
}
