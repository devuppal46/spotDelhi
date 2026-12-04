import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

export type ThemeMode = 'system' | 'light' | 'dark';
const STORAGE_KEY = 'spot.theme.mode';
const Preference = createContext({
  mode: 'system' as ThemeMode,
  setMode: async (_mode: ThemeMode): Promise<void> => {},
});

function applyNative(mode: ThemeMode) {
  if (Platform.OS !== 'web') Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
}

export function ThemePreferenceProvider({ children }: { children: ReactNode }) {
  const [mode, update] = useState<ThemeMode>('system');
  const [ready, setReady] = useState(false);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    let active = true;
    async function restore() {
      let saved: string | null = null;
      try { saved = await AsyncStorage.getItem(STORAGE_KEY); } catch { /* Use the system theme when storage is unavailable. */ }
      if (!active) return;
      const initial = saved === 'light' || saved === 'dark' ? saved : 'system';
      applyNative(initial);
      update(initial);
      setReady(true);
    }
    void restore();
    return () => { active = false; };
  }, []);

  function setMode(next: ThemeMode) {
    applyNative(next);
    update(next);
    const write = writes.current.then(() => AsyncStorage.setItem(STORAGE_KEY, next));
    writes.current = write.catch(() => {});
    return write;
  }

  return <Preference.Provider value={{ mode, setMode }}>{ready && children}</Preference.Provider>;
}

export function useThemePreference() {
  return useContext(Preference);
}

export function useAppColorScheme() {
  const { mode } = useThemePreference();
  const system = useColorScheme();
  return mode === 'system' ? system : mode;
}
