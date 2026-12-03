import { useContext } from 'react';
import { useStore } from 'zustand';
import type { AppState } from './appStore';
import { StoreContext } from './storeContext';

/** Reads from the app store; re-renders only when the selected value changes. */
export function useAppStore<T>(selector: (state: AppState) => T): T {
  const store = useContext(StoreContext);
  if (store === null) throw new Error('useAppStore must be used inside <StoreProvider>.');
  return useStore(store, selector);
}
