import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

// The listing snapshot can be several MB. Keep it independent of personal records.
const prefix = 'career-book-search-v1-';
export async function readCache(key) {
  const name = prefix + key;
  let value;
  if (Platform.OS === 'web') value = window.localStorage.getItem(name);
  else {
    const path = FileSystem.documentDirectory + name;
    if (!(await FileSystem.getInfoAsync(path)).exists) return null;
    value = await FileSystem.readAsStringAsync(path);
  }
  return value ? JSON.parse(value) : null;
}

export async function writeCache(key, data) {
  const name = prefix + key;
  const text = JSON.stringify(data);
  if (Platform.OS === 'web') window.localStorage.setItem(name, text);
  else {
    const path = FileSystem.documentDirectory + name;
    await FileSystem.writeAsStringAsync(path + '.tmp', text);
    await FileSystem.moveAsync({ from: path + '.tmp', to: path });
  }
}
