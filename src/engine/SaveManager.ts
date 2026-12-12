import { GameMode, SaveStateV1 } from './types';

export const SAVE_VERSION = 1;
const STORAGE_KEY_PREFIX = 'philly_hustle_save_v1_';
const SETTINGS_KEY = 'philly_hustle_settings_v1';

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  sfxVolume: number;
  musicVolume: number;
  reducedMotion: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  sfxVolume: 0.7,
  musicVolume: 0.35,
  reducedMotion: false,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getSafeStorage(customStorage?: StorageLike): StorageLike | null {
  if (customStorage) return customStorage;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getSaveKey(mode: GameMode): string {
  return `${STORAGE_KEY_PREFIX}${mode}`;
}

export function saveGameState(
  state: SaveStateV1,
  customStorage?: StorageLike
): boolean {
  const storage = getSafeStorage(customStorage);
  if (!storage) return false;
  try {
    const payload: SaveStateV1 = {
      ...state,
      version: SAVE_VERSION,
      savedAtIso: new Date().toISOString(),
    };
    storage.setItem(getSaveKey(state.mode), JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGameState(
  mode: GameMode,
  customStorage?: StorageLike
): SaveStateV1 | null {
  const storage = getSafeStorage(customStorage);
  if (!storage) return null;
  try {
    const raw = storage.getItem(getSaveKey(mode));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveStateV1>;
    if (!isValidSaveState(parsed)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearGameState(
  mode: GameMode,
  customStorage?: StorageLike
): void {
  const storage = getSafeStorage(customStorage);
  if (!storage) return;
  try {
    storage.removeItem(getSaveKey(mode));
  } catch {
    // ignore storage errors
  }
}

export function hasSavedGame(
  mode: GameMode,
  customStorage?: StorageLike
): boolean {
  return loadGameState(mode, customStorage) !== null;
}

export function isValidSaveState(data: unknown): data is SaveStateV1 {
  if (!data || typeof data !== 'object') return false;
  const d = data as Partial<SaveStateV1>;
  if (d.version !== SAVE_VERSION) return false;
  if (typeof d.day !== 'number' || !Number.isFinite(d.day) || d.day < 1) return false;
  if (typeof d.cash !== 'number' || !Number.isFinite(d.cash)) return false;
  if (typeof d.reputation !== 'number' || !Number.isFinite(d.reputation)) return false;
  if (!d.inventory || typeof d.inventory !== 'object') return false;
  if (!d.equipmentLevels || typeof d.equipmentLevels !== 'object') return false;
  if (!Array.isArray(d.employees)) return false;
  if (!Array.isArray(d.unlockedAchievements)) return false;
  if (!d.stats || typeof d.stats !== 'object') return false;
  return true;
}

export function saveSettings(
  settings: GameSettings,
  customStorage?: StorageLike
): void {
  const storage = getSafeStorage(customStorage);
  if (!storage) return;
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSettings(customStorage?: StorageLike): GameSettings {
  const storage = getSafeStorage(customStorage);
  if (!storage) return { ...DEFAULT_SETTINGS };
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled,
      musicEnabled: typeof parsed.musicEnabled === 'boolean' ? parsed.musicEnabled : DEFAULT_SETTINGS.musicEnabled,
      sfxVolume: typeof parsed.sfxVolume === 'number' ? Math.max(0, Math.min(1, parsed.sfxVolume)) : DEFAULT_SETTINGS.sfxVolume,
      musicVolume: typeof parsed.musicVolume === 'number' ? Math.max(0, Math.min(1, parsed.musicVolume)) : DEFAULT_SETTINGS.musicVolume,
      reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : DEFAULT_SETTINGS.reducedMotion,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
