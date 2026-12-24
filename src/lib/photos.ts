import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';
import { uid } from './uid';

/**
 * Photos picked or taken are first written to a temporary cache the phone may
 * clear, so we copy them into the app's own folder. On the web preview the
 * picker already returns a self-contained image, so it's kept as is.
 */
function keep(uri: string): string {
  if (Platform.OS === 'web') return uri;
  try {
    const dir = new Directory(Paths.document, 'photos');
    dir.create({ idempotent: true, intermediates: true });
    const ext = uri.split('.').pop()?.split('?')[0] || 'jpg';
    const dest = new File(dir, `${uid()}.${ext}`);
    new File(uri).copySync(dest);
    return dest.uri;
  } catch {
    return uri;
  }
}

export type PhotoResult = { uri: string } | { error: string } | null;

/** Opens the camera (not the gallery) so proof photos are taken on the spot. */
export async function takeProofPhoto(): Promise<PhotoResult> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { error: 'Camera access is off. Turn it on in Settings to earn XP with a photo.' };
  }
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.4 });
  if (res.canceled || !res.assets?.[0]) return null;
  return { uri: keep(res.assets[0].uri) };
}

/** Pick a square profile picture from the photo library. */
export async function pickAvatar(): Promise<PhotoResult> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.5,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  return { uri: keep(res.assets[0].uri) };
}

/** A progress photo: from the camera, or from the library. */
export async function pickProgressPhoto(from: 'camera' | 'library'): Promise<PhotoResult> {
  if (from === 'camera' && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { error: 'Camera access is off. Turn it on in Settings, or pick a photo from your library.' };
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [3, 4], quality: 0.6 };
  const res = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (res.canceled || !res.assets?.[0]) return null;
  return { uri: keep(res.assets[0].uri) };
}
