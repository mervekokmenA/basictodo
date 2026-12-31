import { getRandomBytes } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

export const randomHex = (bytes) => Array.from(getRandomBytes(bytes), (b) => b.toString(16).padStart(2, '0')).join('');

/** A random value kept in the Keychain / Keystore, created on first use. */
export async function deviceSecret(name, bytes) {
  let value = await SecureStore.getItemAsync(name);
  if (!value) {
    value = randomHex(bytes);
    await SecureStore.setItemAsync(name, value);
  }
  return value;
}
