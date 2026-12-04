import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus, useColorScheme } from 'react-native';

import { getDatabase } from '@/database/client';
import { settingsRepository } from '@/database/repositories/settingsRepository';
import { budgetService } from '@/services/budgetService';
import { configureNotificationsHandler, notificationService } from '@/services/notificationService';
import { securityService } from '@/services/securityService';
import { DarkPalette, LightPalette, ThemePalette } from '@/theme/tokens';
import { AppSettings } from '@/types';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  currency: 'BDT',
  dateFormat: 'DD/MM/YYYY',
  firstDayOfWeek: 6,
  profileName: '',
  profileEmail: '',
  profilePhone: '',
  profileBio: '',
  profilePhotoUri: null,
  onboardingCompleted: false,
  pinEnabled: false,
  biometricEnabled: false,
  autoLockSeconds: 0,
};

interface AppContextValue {
  ready: boolean;
  initError: string | null;
  settings: AppSettings;
  palette: ThemePalette;
  isDark: boolean;
  isLocked: boolean;
  dataVersion: number;
  unlockApp: () => void;
  lockApp: () => void;
  refreshSettings: () => Promise<void>;
  updateSetting: (key: string, value: string) => Promise<void>;
  updateMultipleSettings: (entries: Record<string, string>) => Promise<void>;
  invalidateData: (options?: { checkBudgets?: boolean }) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isLocked, setIsLocked] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  const backgroundedAtRef = useRef<number | null>(null);
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        configureNotificationsHandler();
        await getDatabase();
        const loaded = await settingsRepository.getAppSettings();
        const hasPin = loaded.pinEnabled ? await securityService.hasPinConfigured() : false;
        const effectiveSettings =
          loaded.pinEnabled && !hasPin
            ? { ...loaded, pinEnabled: false, biometricEnabled: false }
            : loaded;

        if (!active) return;
        setSettings(effectiveSettings);
        if (effectiveSettings.onboardingCompleted && effectiveSettings.pinEnabled) {
          setIsLocked(true);
        }

        // Sync system notification schedules quietly if already granted
        const perm = await notificationService.getPermissionStatus();
        if (perm === 'granted') {
          const ns = await settingsRepository.getNotificationSettings();
          notificationService.syncSystemSchedules(ns).catch(() => {});
        }

        if (active) setReady(true);
      } catch (err) {
        if (!active) return;
        setInitError(
          err instanceof Error ? err.message : 'Failed to initialize local database.',
        );
        setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Auto-lock when app returns from background if PIN is enabled
  useEffect(() => {
    const handleAppState = (nextState: AppStateStatus) => {
      const cur = settingsRef.current;
      if (!cur.onboardingCompleted || !cur.pinEnabled) return;

      if (nextState === 'background' || nextState === 'inactive') {
        backgroundedAtRef.current = Date.now();
      } else if (nextState === 'active' && backgroundedAtRef.current !== null) {
        const elapsedSec = (Date.now() - backgroundedAtRef.current) / 1000;
        backgroundedAtRef.current = null;
        if (elapsedSec >= cur.autoLockSeconds) {
          setIsLocked(true);
        }
      }
    };

    const sub = AppState.addEventListener('change', handleAppState);
    return () => sub.remove();
  }, []);

  const refreshSettings = useCallback(async () => {
    const loaded = await settingsRepository.getAppSettings();
    setSettings(loaded);
  }, []);

  const updateSetting = useCallback(
    async (key: string, value: string) => {
      await settingsRepository.setSetting(key, value);
      await refreshSettings();
    },
    [refreshSettings],
  );

  const updateMultipleSettings = useCallback(
    async (entries: Record<string, string>) => {
      await settingsRepository.setMultipleSettings(entries);
      await refreshSettings();
    },
    [refreshSettings],
  );

  const invalidateData = useCallback(
    (options?: { checkBudgets?: boolean }) => {
      setDataVersion((v) => v + 1);
      if (options?.checkBudgets) {
        budgetService
          .evaluateAndNotifyAlerts(settingsRef.current.firstDayOfWeek)
          .catch(() => {});
      }
    },
    [],
  );

  const unlockApp = useCallback(() => setIsLocked(false), []);
  const lockApp = useCallback(() => {
    if (settingsRef.current.pinEnabled) {
      setIsLocked(true);
    }
  }, []);

  const isDark = useMemo(() => {
    if (settings.theme === 'dark') return true;
    if (settings.theme === 'light') return false;
    return systemScheme === 'dark';
  }, [settings.theme, systemScheme]);

  const palette = isDark ? DarkPalette : LightPalette;

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      initError,
      settings,
      palette,
      isDark,
      isLocked,
      dataVersion,
      unlockApp,
      lockApp,
      refreshSettings,
      updateSetting,
      updateMultipleSettings,
      invalidateData,
    }),
    [
      ready,
      initError,
      settings,
      palette,
      isDark,
      isLocked,
      dataVersion,
      unlockApp,
      lockApp,
      refreshSettings,
      updateSetting,
      updateMultipleSettings,
      invalidateData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
