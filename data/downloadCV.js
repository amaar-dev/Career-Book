import { Platform, Share } from 'react-native';
import { Buffer } from 'buffer';
import * as FS from 'expo-file-system/legacy';
import { createCVPDF, pdfFileName } from '../logic/cvPDF';

export async function downloadCV(cv) {
  const name = pdfFileName(cv.name);
  const pdf = createCVPDF(cv);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    try { link.click(); } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return true;
  }
  const base64 = Buffer.from(pdf, 'ascii').toString('base64');
  if (Platform.OS === 'android') {
    const picker = FS.StorageAccessFramework;
    const { granted, directoryUri } = await picker.requestDirectoryPermissionsAsync();
    if (!granted) return false;
    const uri = await picker.createFileAsync(directoryUri, name.slice(0, -4), 'application/pdf');
    await picker.writeAsStringAsync(uri, base64, { encoding: FS.EncodingType.Base64 });
    return true;
  }
  const directory = FS.cacheDirectory + 'cv-export-' + Date.now() + '/';
  await FS.makeDirectoryAsync(directory, { intermediates: true });
  const url = directory + encodeURIComponent(name);
  await FS.writeAsStringAsync(url, base64, { encoding: FS.EncodingType.Base64 });
  const result = await Share.share({ url, title: name });
  return result.action === Share.sharedAction;
}
