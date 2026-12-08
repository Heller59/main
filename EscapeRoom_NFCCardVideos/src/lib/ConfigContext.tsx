import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { type AppConfig, loadConfig, saveConfig } from './config';

type ConfigContextValue = {
  config: AppConfig;
  /** Applies a change and saves it. */
  update: (change: (current: AppConfig) => AppConfig) => void;
};

const ConfigContext = createContext<ConfigContextValue | null>(null);

export function ConfigProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [config, setConfig] = useState<AppConfig | null>(null);

  useEffect(() => {
    loadConfig().then(setConfig);
  }, []);

  const update = useCallback((change: (current: AppConfig) => AppConfig) => {
    setConfig((current) => {
      if (!current) return current;
      const next = change(current);
      saveConfig(next).catch((e) => console.warn('Could not save config', e));
      return next;
    });
  }, []);

  if (!config) return <>{fallback}</>;
  return <ConfigContext.Provider value={{ config, update }}>{children}</ConfigContext.Provider>;
}

export function useConfig(): ConfigContextValue {
  const value = useContext(ConfigContext);
  if (!value) throw new Error('useConfig must be used inside ConfigProvider');
  return value;
}
