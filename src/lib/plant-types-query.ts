import type { PlantTypeDto } from '@smart-garden/types';
import { api } from './api';

type PlantTypesPage = {
  data: PlantTypeDto[];
  meta: { total: number; limit: number; offset: number };
};

const PAGE_SIZE = 100;
const MAX_PAGES = 3;

/**
 * Завантажує всі типи рослин (до 300 записів), сумісно з поточним лімітом API (100)
 * та майбутнім розширеним лімітом (250).
 */
export async function fetchAllPlantTypes(params?: {
  q?: string;
  category?: string;
}): Promise<PlantTypesPage> {
  const first = await api.listPlantTypes({
    q: params?.q,
    category: params?.category,
    limit: PAGE_SIZE,
    offset: 0,
  });

  const collected: PlantTypeDto[] = [...first.data];
  const total = first.meta?.total ?? collected.length;
  let lastBatchLen = first.data.length;
  let page = 1;

  while (collected.length < total && lastBatchLen >= PAGE_SIZE && page < MAX_PAGES) {
    const next = await api.listPlantTypes({
      q: params?.q,
      category: params?.category,
      limit: PAGE_SIZE,
      offset: collected.length,
    });
    if (!next.data.length) break;
    collected.push(...next.data);
    lastBatchLen = next.data.length;
    page += 1;
  }

  return {
    data: collected,
    meta: {
      total: Math.max(total, collected.length),
      limit: collected.length || PAGE_SIZE,
      offset: 0,
    },
  };
}

