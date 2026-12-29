import { ApiClientError, api, newIdempotencyKey } from '@/src/lib/api';
import { formatApiError } from '@/src/lib/api-errors';
import { translate } from '@/src/i18n';
import type { BedLayoutDto, BedLayoutSaveResponse } from '@smart-garden/types';
import type { UpdateBedLayoutInput } from '@smart-garden/validation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { clampToZone, roundCoordM } from '../lib/geometry';
import { useZoneEditorStore, type CanvasPlant } from '../store';

const AUTOSAVE_DELAY_MS = 700;
/**
 * Адаптивний розмір пакета:
 * - На оптимізованому сервері великі партії (50 рослин/запит) зберігаються за лічені запити.
 * - Якщо старий сервер повертає 500/502/503/504 (таймаут транзакції), клієнт
 *   автоматично зменшує пакет до 12 шт. і безперебійно зберігає решту без банера помилки.
 */
export const FAST_CHUNK_SIZE = 50;
export const SAFE_CHUNK_SIZE = 12;
let adaptiveChunkSize = FAST_CHUNK_SIZE;

function isServerTimeoutError(err: unknown): boolean {
  return err instanceof ApiClientError && [500, 502, 503, 504].includes(err.statusCode);
}

function safeCoord(val: number, fallback: number): string {
  const safe = Number.isFinite(val) ? roundCoordM(val) : roundCoordM(fallback);
  return String(safe);
}

function toPlantPayload(
  plant: CanvasPlant,
  safeW: number,
  safeH: number,
  zoneType: ReturnType<typeof useZoneEditorStore.getState>['zoneType'],
  settings: ReturnType<typeof useZoneEditorStore.getState>['settings'],
) {
  if (plant.deleted) {
    return { op: 'delete' as const, id: plant.id };
  }
  const defaultX = safeW / 2;
  const defaultY = safeH / 2;
  const safeSize = Number.isFinite(plant.size) && plant.size > 0 ? plant.size : 0.4;
  const clamped = clampToZone({
    x: Number.isFinite(plant.positionX) ? plant.positionX : defaultX,
    y: Number.isFinite(plant.positionY) ? plant.positionY : defaultY,
    widthM: safeW,
    heightM: safeH,
    sizeM: safeSize,
    zoneType,
    settings,
  });
  return {
    op: 'upsert' as const,
    id: plant.isNew ? undefined : plant.id,
    clientId: plant.clientId ?? (plant.isNew ? plant.id : undefined),
    plantTypeId: plant.plantTypeId,
    name: plant.name,
    variety: plant.variety,
    quantity: plant.quantity,
    status: plant.status,
    plantedAt: plant.plantedAt,
    description: plant.description,
    positionX: String(clamped.x),
    positionY: String(clamped.y),
    size: String(safeSize),
    rotation: safeCoord(plant.rotation, 0),
    version: plant.isNew ? undefined : plant.version,
  };
}

/**
 * Скидає всі dirty/new/deleted рослини у сторі чанками (за замовчуванням по 50 шт.).
 * Винесено для перевикористання в `useZoneAutosave` та стрес-тестах автозбереження.
 */
export async function flushDirtyZoneLayout(params: {
  zoneId: string;
  saveBedLayout: (
    zoneId: string,
    payload: UpdateBedLayoutInput,
    idempotencyKey: string,
  ) => Promise<BedLayoutSaveResponse>;
  onChunkSaved?: (res: BedLayoutSaveResponse, chunkSize: number) => void;
  initialChunkSize?: number;
}): Promise<{
  mergedIdMap: Record<string, string>;
  lastLayout: BedLayoutDto | null;
  sentRevision: number;
  chunkSizes: number[];
}> {
  const initialState = useZoneEditorStore.getState();
  const sentRevision = initialState.editRevision;
  const safeW = Math.max(0.1, Number(initialState.zone.widthM) || 4);
  const safeH = Math.max(0.1, Number(initialState.zone.heightM) || 2);

  // Надсилаємо ТІЛЬКИ змінені/нові/видалені рослини (delta-збереження).
  const dirtyEntries = Object.entries(initialState.plants).filter(
    ([, plant]) => Boolean(plant.dirty || plant.isNew || plant.deleted),
  );
  // Порядок: спочатку delete → потім update → потім create
  dirtyEntries.sort(([, a], [, b]) => {
    const rank = (p: CanvasPlant) => (p.deleted ? 0 : p.isNew ? 2 : 1);
    return rank(a) - rank(b);
  });

  const mergedIdMap: Record<string, string> = {};
  const chunkSizes: number[] = [];
  let lastLayout: BedLayoutDto | null = null;
  let localChunkSize = params.initialChunkSize ?? adaptiveChunkSize;

  const sendChunk = async (chunk: Array<[string, CanvasPlant]>) => {
    const latestState = useZoneEditorStore.getState();
    const chunkKeys = chunk.map(([key]) => key);
    const payload = {
      zoneUpdatedAt: latestState.zone.updatedAt,
      bed: {
        name: latestState.zone.name,
        width: String(safeW),
        height: String(safeH),
      },
      settings: latestState.settings,
      plants: chunk.map(([, plant]) =>
        toPlantPayload(plant, safeW, safeH, latestState.zoneType, latestState.settings),
      ),
    };

    const res = await params.saveBedLayout(
      params.zoneId,
      payload,
      newIdempotencyKey('zone-layout'),
    );

    chunkSizes.push(chunk.length);
    Object.assign(mergedIdMap, res.idMap);
    lastLayout = res.layout;
    params.onChunkSaved?.(res, chunk.length);

    const afterChunk = useZoneEditorStore.getState();
    if (afterChunk.editRevision === sentRevision) {
      afterChunk.applyChunkSaved(chunkKeys, res.idMap, res.layout, true);
    } else {
      afterChunk.applyChunkSaved(chunkKeys, res.idMap, res.layout, false);
      afterChunk.mergeSavedLayout(res.idMap, res.layout);
    }
  };

  if (dirtyEntries.length === 0) {
    await sendChunk([]);
  } else {
    const queue = [...dirtyEntries];
    while (queue.length > 0) {
      const batchSize = Math.min(localChunkSize, queue.length);
      const chunk = queue.slice(0, batchSize);
      try {
        await sendChunk(chunk);
        queue.splice(0, batchSize);
      } catch (err) {
        if (batchSize > SAFE_CHUNK_SIZE && isServerTimeoutError(err)) {
          localChunkSize = SAFE_CHUNK_SIZE;
          adaptiveChunkSize = SAFE_CHUNK_SIZE;
          continue;
        }
        throw err;
      }
    }
  }

  return { mergedIdMap, lastLayout, sentRevision, chunkSizes };
}

export function useZoneAutosave(zoneId: string) {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflightPromiseRef = useRef<Promise<boolean> | null>(null);
  const pendingFollowUpRef = useRef(false);

  const mutation = useMutation({
    mutationFn: () =>
      flushDirtyZoneLayout({
        zoneId,
        saveBedLayout: (zid, payload, key) => api.saveBedLayout(zid, payload, key),
        onChunkSaved: (res) => {
          queryClient.setQueryData(['bed-layout', zoneId], res.layout);
        },
      }),
    onMutate: () => {
      useZoneEditorStore.getState().setSaveStatus('saving');
    },
    onSuccess: ({ mergedIdMap, lastLayout, sentRevision }) => {
      const store = useZoneEditorStore.getState();
      if (lastLayout) {
        queryClient.setQueryData(['bed-layout', zoneId], lastLayout);
        if (store.editRevision === sentRevision) {
          store.applyIdMap(mergedIdMap, lastLayout);
          useZoneEditorStore.getState().setSaveStatus('saved');
        } else {
          store.mergeSavedLayout(mergedIdMap, lastLayout);
        }
      } else if (store.editRevision === sentRevision) {
        useZoneEditorStore.getState().setSaveStatus('saved');
      }

      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['plants', 'zone', zoneId] }),
        queryClient.invalidateQueries({ queryKey: ['plants'] }),
        queryClient.invalidateQueries({ queryKey: ['zones'] }),
        queryClient.invalidateQueries({ queryKey: ['gardens'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
    },
    onError: (err) => {
      const conflict =
        err instanceof ApiClientError && (err.statusCode === 409 || /інш/i.test(err.message));
      const message = conflict
        ? translate('zoneEditor.conflictErr')
        : formatApiError(err, translate('zoneEditor.saveErr'));
      useZoneEditorStore.getState().setSaveStatus('error', message);
    },
  });

  const { mutateAsync } = mutation;

  const runSave = useCallback(async (): Promise<boolean> => {
    try {
      await mutateAsync();
      return true;
    } catch {
      return false;
    }
  }, [mutateAsync]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }

    if (inflightPromiseRef.current) {
      pendingFollowUpRef.current = true;
      const prevOk = await inflightPromiseRef.current;
      if (!prevOk) {
        pendingFollowUpRef.current = false;
        return false;
      }
      if (useZoneEditorStore.getState().saveStatus !== 'dirty') {
        pendingFollowUpRef.current = false;
        return true;
      }
    }

    const current = useZoneEditorStore.getState();
    const status = current.saveStatus;
    if (status === 'saved' || status === 'idle') {
      return true;
    }
    if (!zoneId || !current.zone.updatedAt) {
      return false;
    }

    const promise = (async () => {
      let ok = await runSave();
      while (ok && pendingFollowUpRef.current && useZoneEditorStore.getState().saveStatus === 'dirty') {
        pendingFollowUpRef.current = false;
        ok = await runSave();
      }
      pendingFollowUpRef.current = false;
      return ok;
    })();

    inflightPromiseRef.current = promise;
    try {
      return await promise;
    } finally {
      if (inflightPromiseRef.current === promise) {
        inflightPromiseRef.current = null;
      }
    }
  }, [runSave]);

  const saveStatus = useZoneEditorStore((s) => s.saveStatus);
  const editRevision = useZoneEditorStore((s) => s.editRevision);
  const isDragging = useZoneEditorStore((s) => s.isDragging);

  useEffect(() => {
    if (saveStatus !== 'dirty' || isDragging) {
      return;
    }
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => {
      void saveNow();
    }, AUTOSAVE_DELAY_MS);
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [saveStatus, editRevision, isDragging, saveNow]);

  return { saveNow, saving: mutation.isPending };
}
