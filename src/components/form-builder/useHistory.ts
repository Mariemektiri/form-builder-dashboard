import { useCallback, useRef, useState } from 'react';

const LIMIT = 100;
const COALESCE_MS = 1000;

interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

/**
 * État avec annuler/rétablir. Les modifications successives qui partagent la même `key`
 * (ex. frappe dans un même champ) en moins d'une seconde forment une seule étape.
 */
export function useHistory<T>(initial: T) {
  const [state, setState] = useState<HistoryState<T>>({ past: [], present: initial, future: [] });
  const last = useRef<{ key: string | null; time: number }>({ key: null, time: 0 });

  const set = useCallback((updater: T | ((prev: T) => T), key?: string) => {
    // Calculé hors de setState : le callback peut être rejoué en mode strict.
    const now = Date.now();
    const coalesce = key != null && key === last.current.key && now - last.current.time < COALESCE_MS;
    last.current = { key: key ?? null, time: now };

    setState((s) => {
      const next = typeof updater === 'function' ? (updater as (prev: T) => T)(s.present) : updater;
      if (Object.is(next, s.present)) return s;
      return {
        past: coalesce ? s.past : [...s.past, s.present].slice(-LIMIT),
        present: next,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    last.current = { key: null, time: 0 };
    setState((s) =>
      s.past.length === 0
        ? s
        : { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] }
    );
  }, []);

  const redo = useCallback(() => {
    last.current = { key: null, time: 0 };
    setState((s) =>
      s.future.length === 0
        ? s
        : { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) }
    );
  }, []);

  const reset = useCallback((value: T) => {
    last.current = { key: null, time: 0 };
    setState({ past: [], present: value, future: [] });
  }, []);

  return {
    value: state.present,
    set,
    undo,
    redo,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
