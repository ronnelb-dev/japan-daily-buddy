import * as Clipboard from 'expo-clipboard';

export async function copyPhraseToClipboard(text: string) {
  try {
    await Clipboard.setStringAsync(text);
    return true;
  } catch {
    return false;
  }
}
