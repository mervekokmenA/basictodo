import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { getRandomBytes } from 'expo-crypto';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { SaveRepository } from '../logic/data';
import { award } from '../logic/economy';
import { setFeedback } from './audio';

export const GAME = Constants.expoConfig?.extra?.game || 'cay';
export const MARKET = Constants.expoConfig?.extra?.market || 'play';
export const VERIFY_URL = Constants.expoConfig?.extra?.verifyUrl || '';

const Ctx = createContext(null);
export const useGame = () => useContext(Ctx);

async function openRepo() {
  let key = await SecureStore.getItemAsync('save-key');
  if (!key) {
    key = Array.from(getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
    await SecureStore.setItemAsync('save-key', key);
  }
  return new SaveRepository(AsyncStorage, key);
}

export function GameProvider({ children }) {
  const repo = useRef(null);
  const data = useRef(null);
  const queue = useRef(Promise.resolve());
  const [, setVersion] = useState(0);
  const [status, setStatus] = useState('loading');
  const [saveFailed, setSaveFailed] = useState(false);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      repo.current = await openRepo();
      data.current = await repo.current.load();
      setFeedback(data.current);
      setStatus('ready');
    } catch (e) {
      console.warn(e);
      setStatus('error');
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  /** Call after mutating data: re-renders and writes in order. */
  const save = useCallback(() => {
    award(data.current);
    setFeedback(data.current);
    setVersion((v) => v + 1);
    queue.current = queue.current
      .then(() => repo.current.store(data.current))
      .then(() => setSaveFailed(false))
      .catch(() => setSaveFailed(true));
    return queue.current;
  }, []);

  if (status !== 'ready')
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {status === 'loading' ? (
          <ActivityIndicator />
        ) : (
          <Pressable onPress={load} accessibilityRole="button">
            <Text>Retry / Tekrar dene</Text>
          </Pressable>
        )}
      </View>
    );

  const d = data.current;
  const lang = d.lang || (getLocales()[0]?.languageCode === 'tr' ? 'tr' : 'en');
  const t = (tr, en) => (lang === 'tr' ? tr : en);
  const accent = d.owned.includes('theme_gold') ? '#9a7410' : { cay: '#b03a2e', coffee: '#00695c', basket: '#4e6e28' }[GAME];
  return (
    <Ctx.Provider value={{ data: d, save, t, lang, accent, saveFailed, recovered: repo.current.recovered }}>
      {children}
    </Ctx.Provider>
  );
}
