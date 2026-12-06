"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

const LIMIT = 100;

/**
 * Undo/redo for an immutable value.
 * apply(): one undoable step. begin()/live()/end(): a drag, which becomes a single step when it ends.
 */
export function useHistory<T>(initial: T) {
  const [state, setState] = useState({ past: [] as T[], present: initial, future: [] as T[] });
  const current = useRef(initial);
  const dragStart = useRef<T | null>(null);
  useLayoutEffect(() => {
    current.current = state.present;
  }, [state.present]);

  const apply = useCallback((next: T | ((prev: T) => T)) => {
    setState((s) => {
      const value = typeof next === "function" ? (next as (p: T) => T)(s.present) : next;
      if (value === s.present) return s;
      return { past: [...s.past, s.present].slice(-LIMIT), present: value, future: [] };
    });
  }, []);

  const begin = useCallback(() => {
    dragStart.current = current.current;
  }, []);

  const live = useCallback((value: T) => {
    setState((s) => ({ ...s, present: value }));
  }, []);

  const end = useCallback(() => {
    const start = dragStart.current;
    dragStart.current = null;
    if (start === null) return;
    setState((s) => (s.present === start ? s : { past: [...s.past, start].slice(-LIMIT), present: s.present, future: [] }));
  }, []);

  const undo = useCallback(() => {
    setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] } : s));
  }, []);

  const redo = useCallback(() => {
    setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s));
  }, []);

  return {
    value: state.present,
    /** Latest value, also inside stale closures (event handlers of a running drag). */
    ref: current,
    apply, begin, live, end, undo, redo,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}
