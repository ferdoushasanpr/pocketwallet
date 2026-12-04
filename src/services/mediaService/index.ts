import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { generateId } from '@/utils/id';

export interface PickedImageResult {
  uri: string | null;
  canceled: boolean;
  permissionDenied?: boolean;
}

async function persistPickedImage(
  sourceUri: string,
  folder: 'receipts' | 'profile',
): Promise<string> {
  if (Platform.OS === 'web') return sourceUri;

  const targetDir = new Directory(Paths.document, folder);
  if (!targetDir.exists) {
    targetDir.create({ intermediates: true, idempotent: true });
  }

  const extMatch = /\.([a-zA-Z0-9]+)(?:\?.*)?$/.exec(sourceUri);
  const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
  const destFile = new File(targetDir, `${generateId(folder)}.${ext}`);
  const srcFile = new File(sourceUri);
  await srcFile.copy(destFile);
  return destFile.uri;
}

export const mediaService = {
  async pickFromLibrary(folder: 'receipts' | 'profile'): Promise<PickedImageResult> {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      return { uri: null, canceled: true, permissionDenied: true };
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.78,
    });

    if (result.canceled || !result.assets?.[0]?.uri) {
      return { uri: null, canceled: true };
    }

    const persistedUri = await persistPickedImage(result.assets[0].uri, folder);
    return { uri: persistedUri, canceled: false };
  },

  async captureWithCamera(folder: 'receipts' | 'profile'): Promise<PickedImageResult> {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      return { uri: null, canceled: true, permissionDenied: true };
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.78,
    });

    if (result.canceled || !result.assets?.[0]?.uri) {
      return { uri: null, canceled: true };
    }

    const persistedUri = await persistPickedImage(result.assets[0].uri, folder);
    return { uri: persistedUri, canceled: false };
  },
};
