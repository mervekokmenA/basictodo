import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { GAME } from '../config/env';
import { SaveRepository } from '../data/saveRepository';
import { deviceSecret } from '../data/secrets';
import { award } from '../domain/economy';
import { setFeedback } from '../services/audio';
import { report } from '../services/logger';

const Ctx = createContext(null);
export const useGame = () => useContext(Ctx);

async function openRepo() {
  return new SaveRepository(AsyncStorage, await deviceSecret('save-key', 32));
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
      report('load', e);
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
      .then(() => {
        setSaveFailed(false);
        return true;
      })
      .catch((e) => {
        report('save', e);
        setSaveFailed(true);
        return false;
      });
    return queue.current;
  }, []);

  /** Wipes progress. Permanent purchases and paid receipts are kept. */
  const erase = useCallback(async () => {
    const { owned, granted, lang } = data.current;
    data.current = await repo.current.erase({ owned, granted, lang });
    save();
  }, [save]);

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
    <Ctx.Provider value={{ data: d, save, erase, t, lang, accent, saveFailed, recovered: repo.current.recovered }}>
      {children}
    </Ctx.Provider>
  );
}
