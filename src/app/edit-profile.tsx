import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Avatar, Button } from '../components/ui';
import { checkBio } from '../lib/moderation';
import { pickAvatar } from '../lib/photos';
import { rankFor } from '../lib/ranks';
import { errorText, useStore } from '../lib/store';
import { colors, radius, space, type } from '../lib/theme';

/** Change your profile picture and bio. */
export default function EditProfile() {
  const { user, totalXp, updateProfile } = useStore();
  const [avatarUri, setAvatarUri] = useState(user?.avatarUri);
  const [bio, setBio] = useState(user?.bio ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function choosePhoto() {
    const res = await pickAvatar();
    if (res && 'uri' in res) setAvatarUri(res.uri);
  }

  async function save() {
    const check = checkBio(bio);
    if (!check.ok) {
      setError(check.reason);
      return;
    }
    setSaving(true);
    try {
      // null = remove the current picture; undefined = no picture to begin with.
      await updateProfile({ avatarUri: !avatarUri && user?.avatarUri ? null : avatarUri, bio: bio.trim() });
      router.back();
    } catch (e) {
      setError(errorText(e));
      setSaving(false);
    }
  }

  if (!user) return null;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={{ color: colors.textMuted, fontSize: 16 }}>Cancel</Text>
        </Pressable>
        <Text style={type.heading}>Edit profile</Text>
        <Pressable onPress={save} hitSlop={12}>
          <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '700' }}>Save</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Pressable onPress={choosePhoto} style={{ alignItems: 'center', gap: space.md }} accessibilityLabel="Change profile picture">
            <View>
              <Avatar uri={avatarUri} name={user.username} size={108} me ringColor={rankFor(totalXp).color} />
              <View style={styles.camBadge}>
                <Ionicons name="camera" size={16} color={colors.onPrimary} />
              </View>
            </View>
            <Text style={{ color: colors.accent, fontWeight: '600' }}>{avatarUri ? 'Change photo' : 'Add a profile picture'}</Text>
          </Pressable>
          {avatarUri ? (
            <Pressable onPress={() => setAvatarUri(undefined)} style={{ alignSelf: 'center' }}>
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>Remove photo</Text>
            </Pressable>
          ) : null}

          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={type.label}>Bio</Text>
              <Text style={[type.small, { fontSize: 12 }]}>{bio.length}/160</Text>
            </View>
            <TextInput
              value={bio}
              onChangeText={(t) => {
                setBio(t);
                if (error) setError(null);
              }}
              placeholder={"Who you are and what you're working on.\nig @yourhandle · yourlink.com"}
              placeholderTextColor={colors.textFaint}
              style={styles.input}
              multiline
              maxLength={160}
            />
            {error ? <Text style={[type.small, { color: colors.danger }]}>{error}</Text> : null}
            <Text style={[type.small, { fontSize: 12 }]}>
              People who open your profile can see your bio. Handles and links are fine; phone numbers and emails aren’t.
            </Text>
          </View>

          <Button label={saving ? 'Saving…' : 'Save'} disabled={saving} onPress={save} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  body: { padding: space.xl, gap: space.xl },
  camBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 100,
    textAlignVertical: 'top',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
  },
});
