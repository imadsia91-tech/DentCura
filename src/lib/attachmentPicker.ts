import { Alert } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

export interface PickedFile {
  uri: string;
  name: string;
  mimeType?: string;
}

/**
 * Offers a native choice between taking a photo, picking one from the library, and (when
 * `allowPdf`) choosing a PDF file — the one shared entry point for every upload spot in the app
 * (patient photo, attachments, lab order documents, ...). Returns null if the person cancels at
 * any step.
 */
export function pickAttachment(options: { allowPdf?: boolean; title?: string } = {}): Promise<PickedFile | null> {
  const { allowPdf = true, title = 'Ajouter un fichier' } = options;

  return new Promise((resolve) => {
    const buttons = [
      { text: 'Prendre une photo', onPress: () => resolve(fromCamera()) },
      { text: 'Choisir une photo', onPress: () => resolve(fromLibrary()) },
      ...(allowPdf ? [{ text: 'Choisir un PDF', onPress: () => resolve(fromDocument()) }] : []),
      { text: 'Annuler', style: 'cancel' as const, onPress: () => resolve(null) },
    ];
    Alert.alert(title, undefined, buttons, { cancelable: true, onDismiss: () => resolve(null) });
  });
}

async function fromCamera(): Promise<PickedFile | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    Alert.alert("Permission refusée", "Autorisez l'accès à l'appareil photo dans les réglages du téléphone pour utiliser cette fonction.");
    return null;
  }
  const result = await ImagePicker.launchCameraAsync({ quality: 0.7, mediaTypes: ['images'] });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, name: asset.fileName ?? `photo-${Date.now()}.jpg`, mimeType: asset.mimeType ?? 'image/jpeg' };
}

async function fromLibrary(): Promise<PickedFile | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Permission refusée', "Autorisez l'accès aux photos dans les réglages du téléphone pour utiliser cette fonction.");
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.7, mediaTypes: ['images'] });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, name: asset.fileName ?? `photo-${Date.now()}.jpg`, mimeType: asset.mimeType ?? 'image/jpeg' };
}

async function fromDocument(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? 'application/pdf' };
}
