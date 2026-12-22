import { ApiClientError, api, newIdempotencyKey } from '@/src/lib/api';
import { translate } from '@/src/i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { useZoneEditorStore } from '../store';

const AUTOSAVE_DELAY_MS = 1500;

function safeCoord(val: number, fallback: number): string {
  return String(Number.isFinite(val) ? val : fallback);
}

export function useZoneAutosave(zoneId: string) {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef(false);
  const lastSavedPayload = useRef<string>('');

  const mutation = useMutation({
    mutationFn: async () => {
      const state = useZoneEditorStore.getState();
      const sentRevision = state.editRevision;
      const defaultX = state.zone.widthM / 2;
      const defaultY = state.zone.heightM / 2;

      const plants = Object.values(state.plants).map((plant) => {
        if (plant.deleted) {
          return { op: 'delete' as const, id: plant.id };
        }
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
          positionX: safeCoord(plant.positionX, defaultX),
          positionY: safeCoord(plant.positionY, defaultY),
          size: safeCoord(plant.size, 0.4),
          rotation: safeCoord(plant.rotation, 0),
          version: plant.isNew ? undefined : plant.version,
        };
      });

      const payload = {
        zoneUpdatedAt: state.zone.updatedAt,
        bed: {
          name: state.zone.name,
          width: safeCoord(state.zone.widthM, 4),
          height: safeCoord(state.zone.heightM, 2),
        },
        settings: state.settings,
        plants,
      };

      const payloadStr = JSON.stringify(payload);
      if (payloadStr === lastSavedPayload.current) {
        return { res: null, sentRevision };
      }

      const res = await api.saveBedLayout(
        zoneId,
        payload,
        newIdempotencyKey('zone-layout'),
      );
      lastSavedPayload.current = payloadStr;
      return { res, sentRevision };
    },
    onMutate: () => {
      inflight.current = true;
      useZoneEditorStore.getState().setSaveStatus('saving');
    },
    onSuccess: async ({ res, sentRevision }) => {
      const store = useZoneEditorStore.getState();
      if (!res) {
        if (store.editRevision === sentRevision) {
          store.setSaveStatus('saved');
        } else {
          store.setSaveStatus('dirty');
        }
        return;
      }

      queryClient.setQueryData(['bed-layout', zoneId], res.layout);

      if (store.editRevision === sentRevision) {
        store.applyIdMap(res.idMap, res.layout);
        useZoneEditorStore.getState().setSaveStatus('saved');
      } else {
        // Під час запиту користувач зробив нові правки — не затираємо їх, лише оновлюємо ID і updatedAt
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
    onSettled: () => {
      inflight.current = false;
    },
  });

  const saveNow = useCallback(() => {
    if (inflight.current) {
      return;
    }
    mutation.mutate();
  }, [mutation]);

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
      saveNow();
    }, AUTOSAVE_DELAY_MS);
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [saveStatus, editRevision, isDragging, saveNow]);

  return { saveNow, saving: mutation.isPending };
}
