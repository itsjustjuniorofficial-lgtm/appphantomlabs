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

export type FacePhoto = { uri: string; base64: string; mediaType: string } | { error: string } | null;

/**
 * A face photo for the face check: square, small, and read as base64 so it can
 * be sent once and then forgotten. It's never copied into the app's folder.
 */
export async function pickFacePhoto(from: 'camera' | 'library'): Promise<FacePhoto> {
  if (from === 'camera' && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return { error: 'Camera access is off. Turn it on in Settings, or pick a photo from your library.' };
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.3,
    base64: true,
    cameraType: ImagePicker.CameraType.front,
  };
  const res = from === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  const a = res.canceled ? null : res.assets?.[0];
  if (!a) return null;
  let base64 = a.base64 ?? '';
  let mediaType = a.mimeType ?? 'image/jpeg';
  // On the web the picker gives a data: address instead.
  const m = /^data:([^;]+);base64,(.*)$/.exec(base64 || a.uri);
  if (m) {
    mediaType = m[1];
    base64 = m[2];
  }
  if (!base64) return { error: 'Couldn’t read that photo. Try another one.' };
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(mediaType)) return { error: 'Use a JPG or PNG photo.' };
  if (base64.length > 6_500_000) return { error: 'That photo is too big. Crop it closer to your face or pick a smaller one.' };
  return { uri: a.uri, base64, mediaType };
}
