'use client'; // This hook interacts with localStorage, a browser API

import { useState, useEffect, Dispatch, SetStateAction } from 'react';

/**
 * useLocalStorage.ts
 *
 * This directory (app/hooks/) is intended for custom React hooks.
 * Custom hooks are a mechanism to reuse stateful logic between components.
 * They should typically start with the word "use".
 *
 * This example hook, useLocalStorage, provides a simple way to synchronize
 * component state with the browser's localStorage.
 */

// <T> is a generic type parameter. It allows this hook to work with different data types (string, number, object, etc.) while maintaining type safety. T is inferred from the initialValue you pass in.
function useLocalStorage<T>(key: string, initialValue: T): [T, Dispatch<SetStateAction<T>>] {
  // Dispatch<SetStateAction<T>> is the standard React type for a state setter function
  // Start from initialValue on the server *and* on the first client render, so the HTML matches
  // and React does not report a hydration mismatch. The saved value is read right after mounting.
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  // false until the saved value has been read, so the first render cannot overwrite it
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const item = window.localStorage.getItem(key);
      if (item) setStoredValue(JSON.parse(item) as T);
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
    }
    setLoaded(true);
  }, [key]);

  // useEffect to update local storage when storedValue changes
  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(key, JSON.stringify(storedValue));
    } catch (error) {
      // More advanced implementations might allow passing an error handler
      console.error(`Error writing to localStorage key "${key}":`, error);
    }
  }, [key, storedValue, loaded]);

  return [storedValue, setStoredValue];
}

export default useLocalStorage;
