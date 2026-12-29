import type { PaginatedResponse, PlantDto } from '@smart-garden/types';
import { api } from './api';

const PAGE_LIMIT = 100;
const MAX_PAGES = 5;

/**
 * Завантажує всі рослини користувача по курсору (до 500 записів),
 * щоб великі сади з > 100 рослинами не обрізалися на вкладці «Сади».
 */
export async function fetchAllPlants(): Promise<PaginatedResponse<PlantDto>> {
  const first = await api.listPlants({ limit: PAGE_LIMIT });
  const collected: PlantDto[] = [...first.data];
  let cursor = first.meta?.nextCursor ?? null;
  let hasMore = Boolean(first.meta?.hasMore && cursor);
  let page = 1;

  while (hasMore && cursor && page < MAX_PAGES) {
    const next = await api.listPlants({ limit: PAGE_LIMIT, cursor });
    if (!next.data.length) break;
    collected.push(...next.data);
    cursor = next.meta?.nextCursor ?? null;
    hasMore = Boolean(next.meta?.hasMore && cursor);
    page += 1;
  }

  return {
    data: collected,
    meta: {
      nextCursor: hasMore ? cursor : null,
      hasMore,
      limit: collected.length || PAGE_LIMIT,
    },
  };
}

