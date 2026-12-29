import { ApiClientError, api, newIdempotencyKey } from '@/src/lib/api';
import { translate } from '@/src/i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { clampToZone, roundCoordM } from '../lib/geometry';
import { useZoneEditorStore } from '../store';

const AUTOSAVE_DELAY_MS = 1500;

function safeCoord(val: number, fallback: number): string {
  const safe = Number.isFinite(val) ? roundCoordM(val) : roundCoordM(fallback);
  return String(safe);
}

export function useZoneAutosave(zoneId: string) {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflightPromiseRef = useRef<Promise<boolean> | null>(null);
  const pendingFollowUpRef = useRef(false);

  const mutation = useMutation({
    mutationFn: async () => {
      const state = useZoneEditorStore.getState();
      const sentRevision = state.editRevision;
      const safeW = Math.max(0.1, Number(state.zone.widthM) || 4);
      const safeH = Math.max(0.1, Number(state.zone.heightM) || 2);
      const defaultX = safeW / 2;
      const defaultY = safeH / 2;

      const plants = Object.values(state.plants).map((plant) => {
        if (plant.deleted) {
          return { op: 'delete' as const, id: plant.id };
        }
        const safeSize = Number.isFinite(plant.size) && plant.size > 0 ? plant.size : 0.4;
        const clamped = clampToZone({
          x: Number.isFinite(plant.positionX) ? plant.positionX : defaultX,
          y: Number.isFinite(plant.positionY) ? plant.positionY : defaultY,
          widthM: safeW,
          heightM: safeH,
          sizeM: safeSize,
          zoneType: state.zoneType,
          settings: state.settings,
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
      });

      const payload = {
        zoneUpdatedAt: state.zone.updatedAt,
        bed: {
          name: state.zone.name,
          width: String(safeW),
          height: String(safeH),
        },
        settings: state.settings,
        plants,
      };

      const res = await api.saveBedLayout(
        zoneId,
        payload,
        newIdempotencyKey('zone-layout'),
      );
      return { res, sentRevision };
    },
    onMutate: () => {
      useZoneEditorStore.getState().setSaveStatus('saving');
    },
    onSuccess: ({ res, sentRevision }) => {
      const store = useZoneEditorStore.getState();
      queryClient.setQueryData(['bed-layout', zoneId], res.layout);

      if (store.editRevision === sentRevision) {
        store.applyIdMap(res.idMap, res.layout);
        useZoneEditorStore.getState().setSaveStatus('saved');
      } else {
        // Під час запиту користувач зробив нові правки — не затираємо їх, лише оновлюємо ID, версії та updatedAt
        store.mergeSavedLayout(res.idMap, res.layout);
      }

      void Promise.all([
        queryClient.invalidateQueries({ queryKey: ['plants', 'zone', zoneId] }),
        queryClient.invalidateQueries({ queryKey: ['plants'] }),
        queryClient.invalidateQueries({ queryKey: ['zones'] }),
        queryClient.invalidateQueries({ queryKey: ['gardens'] }),
      ]);
    },
    onError: (err) => {
      const conflict =
        err instanceof ApiClientError && (err.statusCode === 409 || /інш/i.test(err.message));
      const message = conflict
        ? translate('zoneEditor.conflictErr')
        : err instanceof ApiClientError
          ? err.message
          : translate('zoneEditor.saveErr');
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
