import { useCallback, useState } from "react";

export function useHistory<T>(initial: () => T) {
  const [{ items, cursor }, setState] = useState(() => ({ items: [initial()], cursor: 0 }));

  const push = useCallback(
    (next: T) =>
      setState((prev) => ({
        items: [...prev.items.slice(0, prev.cursor + 1), next],
        cursor: prev.cursor + 1,
      })),
    [],
  );
  const move = useCallback(
    (by: number) =>
      setState((prev) => ({
        ...prev,
        cursor: Math.min(Math.max(prev.cursor + by, 0), prev.items.length - 1),
      })),
    [],
  );

  return {
    current: items[cursor],
    canUndo: cursor > 0,
    canRedo: cursor < items.length - 1,
    push,
    undo: useCallback(() => move(-1), [move]),
    redo: useCallback(() => move(1), [move]),
  };
}
