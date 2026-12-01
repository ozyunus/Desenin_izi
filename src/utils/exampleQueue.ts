import {ARCHITECTURAL_EXAMPLES, type ArchitecturalExample} from '../data/examples';

const STORAGE_KEY = 'desenin_izi_queue_v1';

interface QueueState {
  order: string[];
  index: number;
  lastShownId: string | null;
}

let memoryFallbackState: QueueState | null = null;

function shuffleIds(ids: string[], avoidFirstId: string | null): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (copy.length > 1 && avoidFirstId && copy[0] === avoidFirstId) {
    const swapIdx = 1 + Math.floor(Math.random() * (copy.length - 1));
    [copy[0], copy[swapIdx]] = [copy[swapIdx], copy[0]];
  }
  return copy;
}

function readState(): QueueState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return memoryFallbackState;
    const parsed = JSON.parse(raw) as Partial<QueueState>;
    if (
      Array.isArray(parsed.order) &&
      typeof parsed.index === 'number' &&
      (typeof parsed.lastShownId === 'string' || parsed.lastShownId === null)
    ) {
      return {
        order: parsed.order,
        index: parsed.index,
        lastShownId: parsed.lastShownId,
      };
    }
  } catch {
    return memoryFallbackState;
  }
  return memoryFallbackState;
}

function writeState(state: QueueState): void {
  memoryFallbackState = state;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Gizli sekme veya depolama kısıtlamasında bellek içi sıra kullanılır.
  }
}

function isValidQueueForCurrentExamples(state: QueueState | null, validIds: string[]): state is QueueState {
  if (!state) return false;
  if (state.order.length !== validIds.length) return false;
  const set = new Set(validIds);
  const seen = new Set<string>();
  for (const id of state.order) {
    if (!set.has(id) || seen.has(id)) return false;
    seen.add(id);
  }
  return state.index >= 0 && state.index < state.order.length;
}

/**
 * Tarayıcıda saklanan karıştırılmış sıradan geçerli örneği döndürür.
 * İlk açılışta örnekleri karıştırır ve aynı örneğin peş peşe gelmesini engeller.
 */
export function getInitialExample(): ArchitecturalExample {
  const validIds = ARCHITECTURAL_EXAMPLES.map((item) => item.id);
  const existing = readState();

  if (isValidQueueForCurrentExamples(existing, validIds)) {
    const currentId = existing.order[existing.index];
    const found = ARCHITECTURAL_EXAMPLES.find((item) => item.id === currentId);
    if (found) {
      if (existing.lastShownId !== found.id) {
        writeState({
          ...existing,
          lastShownId: found.id,
        });
      }
      return found;
    }
  }

  const shuffled = shuffleIds(validIds, existing?.lastShownId ?? null);
  const initialId = shuffled[0];
  writeState({
    order: shuffled,
    index: 0,
    lastShownId: initialId,
  });

  return ARCHITECTURAL_EXAMPLES.find((item) => item.id === initialId) ?? ARCHITECTURAL_EXAMPLES[0];
}

/**
 * Sıradaki örneğe geçer. Liste bittiğinde son gösterilen örneğin
 * hemen ardından tekrar gelmeyeceği şekilde yeniden karıştırır.
 */
export function advanceToNextExample(currentId: string): ArchitecturalExample {
  const validIds = ARCHITECTURAL_EXAMPLES.map((item) => item.id);
  if (validIds.length <= 1) {
    return ARCHITECTURAL_EXAMPLES[0];
  }

  const existing = readState();
  if (isValidQueueForCurrentExamples(existing, validIds)) {
    const nextIndex = existing.index + 1;
    if (nextIndex < existing.order.length) {
      const nextId = existing.order[nextIndex];
      if (nextId !== currentId) {
        writeState({
          order: existing.order,
          index: nextIndex,
          lastShownId: nextId,
        });
        return ARCHITECTURAL_EXAMPLES.find((item) => item.id === nextId) ?? ARCHITECTURAL_EXAMPLES[0];
      }
    }
  }

  const reshuffled = shuffleIds(validIds, currentId);
  const nextId = reshuffled[0];
  writeState({
    order: reshuffled,
    index: 0,
    lastShownId: nextId,
  });

  return ARCHITECTURAL_EXAMPLES.find((item) => item.id === nextId) ?? ARCHITECTURAL_EXAMPLES[0];
}
