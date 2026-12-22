/**
 * Стан редактора зони (мобільний порт zone-editor-store.ts з вебу).
 * Позиції рослин зберігаються у МЕТРАХ (не пікселях).
 */

import type {
  BedLayoutDto,
  BedLayoutPlantDto,
  PlantStatus,
  PlantTypeCategory,
  PlantTypeDto,
  ZoneType,
} from '@smart-garden/types';
import {
  DEFAULT_PLANT_SIZE_M,
  defaultZoneSettings,
  parseZoneSettings,
  type ZoneSettingsInput,
} from '@smart-garden/validation';
import { create } from 'zustand';
import { translate } from '../../i18n';
import {
  MAX_CANVAS_SCALE,
  MIN_CANVAS_SCALE,
  placePoint,
  rowLayout,
  shouldSnapToRows,
  suggestedPlantSizeM,
} from './lib/geometry';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

export type CanvasPlant = {
  id: string;
  clientId?: string;
  isNew?: boolean;
  deleted?: boolean;
  plantTypeId: string;
  name: string;
  variety: string | null;
  description: string | null;
  quantity: number;
  positionX: number;
  positionY: number;
  size: number;
  rotation: number;
  plantedAt: string | null;
  status: PlantStatus;
  version: number;
  plantType: Pick<PlantTypeDto, 'id' | 'name' | 'scientificName' | 'category' | 'iconKey'>;
  openProblemsCount: number;
};

/** Знімок для undo/redo. */
type Snapshot = {
  plants: Record<string, CanvasPlant>;
  zone: { name: string; widthM: number; heightM: number };
  settings: ZoneSettingsInput;
};

export type ZoneEditorState = {
  zoneId: string;
  gardenId: string;
  gardenName: string;
  zoneType: ZoneType;
  settings: ZoneSettingsInput;
  zone: { name: string; widthM: number; heightM: number; updatedAt: string };
  plants: Record<string, CanvasPlant>;
  selectedId: string | null;
  catalog: { q: string; category: PlantTypeCategory | 'ALL'; tab: 'catalog' | 'mine' };
  view: { scale: number; offsetX: number; offsetY: number };
  showGrid: boolean;
  snapToGrid: boolean;
  gridStepM: number;
  isDragging: boolean;
  saveStatus: SaveStatus;
  editRevision: number;
  lastError: string | null;
  history: { past: Snapshot[]; future: Snapshot[] };

  hydrate: (layout: BedLayoutDto) => void;
  select: (id: string | null) => void;
  setCatalog: (patch: Partial<ZoneEditorState['catalog']>) => void;
  addPlantFromType: (type: PlantTypeDto, at: { x: number; y: number }) => void;
  commitPlantPosition: (id: string, xM: number, yM: number, options?: { snap?: boolean }) => void;
  previewPlantPosition: (id: string, xM: number, yM: number) => void;
  updatePlantFields: (id: string, patch: Partial<CanvasPlant>) => void;
  duplicateSelected: () => void;
  deleteSelected: () => void;
  setView: (patch: Partial<ZoneEditorState['view']>) => void;
  zoomBy: (factor: number) => void;
  resetView: () => void;
  toggleGrid: () => void;
  toggleSnap: () => void;
  setDragging: (value: boolean) => void;
  undo: () => void;
  redo: () => void;
  markDirty: () => void;
  setSaveStatus: (status: SaveStatus, error?: string | null) => void;
  applyIdMap: (idMap: Record<string, string>, layout: BedLayoutDto) => void;
  mergeSavedLayout: (idMap: Record<string, string>, layout: BedLayoutDto) => void;
  getActivePlants: () => CanvasPlant[];
  getSelectedPlant: () => CanvasPlant | null;
  reset: () => void;
};

function toCanvasPlant(plant: BedLayoutPlantDto): CanvasPlant {
  const rawX = Number(plant.positionX);
  const rawY = Number(plant.positionY);
  const rawSize = Number(plant.size);
  // Рослини, створені у вебі через форму (не в редакторі), мають positionX/Y = NULL,
  // які бекенд серіалізує як рядок '0'. Рослина, дійсно перетягнута в редакторі,
  // ніколи не стоїть рівно в (0,0) — placePoint тримає центр на відстані radius
  // від краю. Тому (0,0) — надійний маркер «немає позиції»: ставимо NaN, і
  // hydrate() розкидає таку рослину по вільному місцю зони.
  const unplaced = rawX === 0 && rawY === 0;
  return {
    id: plant.id,
    plantTypeId: plant.plantTypeId,
    name: plant.name,
    variety: plant.variety,
    description: plant.description,
    quantity: plant.quantity,
    positionX: !unplaced && Number.isFinite(rawX) ? rawX : Number.NaN,
    positionY: !unplaced && Number.isFinite(rawY) ? rawY : Number.NaN,
    size: Number.isFinite(rawSize) && rawSize > 0 ? rawSize : DEFAULT_PLANT_SIZE_M,
    rotation: Number(plant.rotation) || 0,
    plantedAt: plant.plantedAt,
    status: plant.status,
    version: plant.version,
    plantType: plant.plantType,
    openProblemsCount: plant.openProblemsCount,
  };
}

function snapshotFrom(state: Pick<ZoneEditorState, 'plants' | 'zone' | 'settings'>): Snapshot {
  return {
    plants: { ...state.plants },
    zone: { name: state.zone.name, widthM: state.zone.widthM, heightM: state.zone.heightM },
    settings: { ...state.settings },
  };
}

function pushHistory(state: ZoneEditorState): Pick<ZoneEditorState, 'history'> {
  const past = [...state.history.past, snapshotFrom(state)].slice(-50);
  return { history: { past, future: [] } };
}

function newClientId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `tmp-${rand}`;
}

/** Обчислює фінальну позицію з урахуванням рядів, snap і меж зони. */
function computePlacement(
  state: ZoneEditorState,
  x: number,
  y: number,
  sizeM: number,
  snap = state.snapToGrid,
): { x: number; y: number } {
  return placePoint({
    x,
    y,
    sizeM,
    widthM: state.zone.widthM,
    heightM: state.zone.heightM,
    zoneType: state.zoneType,
    settings: state.settings,
    snap,
    snapToRows: false,
    gridStepM: state.gridStepM,
  });
}

function plantSizeForZone(state: ZoneEditorState, preferred?: number): number {
  return suggestedPlantSizeM({
    widthM: state.zone.widthM,
    heightM: state.zone.heightM,
    settings: state.settings,
    preferred,
  });
}

/**
 * Знаходить вільне місце у зоні для рослини без координат (null/NaN) або при
 * накладанні під час масового додавання.
 * Оптимізація:
 * - Для BED/FIELD із прив'язкою до рядів одразу перебираємо центри рядів,
 *   а не порожній простір між ними (прибирає 100× зайвих викликів placePoint).
 * - Перевіряємо квадрат відстані замість Math.hypot та обмежуємо кількість кандидатів.
 */
function findFreeSpot(
  existing: CanvasPlant[],
  sizeM: number,
  zone: { widthM: number; heightM: number },
  settings: ZoneSettingsInput,
  zoneType: ZoneType,
): { x: number; y: number } {
  const radius = sizeM / 2;
  const maxAxis = Math.max(zone.widthM, zone.heightM, 1);
  const freeStep = Math.max(sizeM * 0.9, maxAxis / 36, 0.1);
  const minClear = sizeM * 1.05;
  const minClearSq = minClear * minClear;
  const snappedClearSq = minClearSq * 0.7;
  const MAX_CANDIDATES = 1200;
  let checked = 0;
  let fallback: { x: number; y: number } | null = null;
  const active = existing.filter(
    (p) => !p.deleted && Number.isFinite(p.positionX) && Number.isFinite(p.positionY),
  );

  // Будуємо осі перебору: для рядових зон (BED/FIELD) беремо реальні центри смуг
  const layout = shouldSnapToRows(settings) ? rowLayout(settings) : null;
  const yPositions: number[] = [];
  const xPositions: number[] = [];
  if (layout && layout.direction === 'horizontal') {
    const strip = zone.heightM / layout.count;
    for (let r = 0; r < layout.count; r += 1) {
      const cy = Math.min(Math.max((r + 0.5) * strip, radius), Math.max(radius, zone.heightM - radius));
      yPositions.push(cy);
    }
    const alongStep = Math.max(sizeM * 0.95, 0.25);
    for (let x = Math.max(radius, 0.25); x <= zone.widthM - radius + 1e-6; x += alongStep) {
      xPositions.push(x);
    }
  } else if (layout && layout.direction === 'vertical') {
    const strip = zone.widthM / layout.count;
    for (let c = 0; c < layout.count; c += 1) {
      const cx = Math.min(Math.max((c + 0.5) * strip, radius), Math.max(radius, zone.widthM - radius));
      xPositions.push(cx);
    }
    const alongStep = Math.max(sizeM * 0.95, 0.25);
    for (let y = Math.max(radius, 0.25); y <= zone.heightM - radius + 1e-6; y += alongStep) {
      yPositions.push(y);
    }
  } else {
    for (let y = radius; y <= zone.heightM - radius + 1e-6; y += freeStep) {
      yPositions.push(y);
    }
    for (let x = radius; x <= zone.widthM - radius + 1e-6; x += freeStep) {
      xPositions.push(x);
    }
  }

  for (let yi = 0; yi < yPositions.length; yi += 1) {
    const y = yPositions[yi];
    for (let xi = 0; xi < xPositions.length; xi += 1) {
      if (checked >= MAX_CANDIDATES) {
        break;
      }
      checked += 1;
      const x = xPositions[xi];
      let overlaps = false;
      for (let i = 0; i < active.length; i += 1) {
        const dx = active[i].positionX - x;
        const dy = active[i].positionY - y;
        if (dx * dx + dy * dy < minClearSq) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        const candidate = placePoint({
          x,
          y,
          sizeM,
          widthM: zone.widthM,
          heightM: zone.heightM,
          zoneType,
          settings,
          snap: true,
          gridStepM: 0.25,
        });
        if (!fallback) {
          fallback = candidate;
        }
        let snappedOverlap = false;
        for (let i = 0; i < active.length; i += 1) {
          const dx = active[i].positionX - candidate.x;
          const dy = active[i].positionY - candidate.y;
          if (dx * dx + dy * dy < snappedClearSq) {
            snappedOverlap = true;
            break;
          }
        }
        if (!snappedOverlap) {
          return candidate;
        }
      }
    }
    if (checked >= MAX_CANDIDATES) {
      break;
    }
  }
  return (
    fallback ??
    placePoint({
      x: zone.widthM / 2,
      y: zone.heightM / 2,
      sizeM,
      widthM: zone.widthM,
      heightM: zone.heightM,
      zoneType,
      settings,
      snap: true,
      gridStepM: 0.25,
    })
  );
}


function createInitialZoneEditorData() {
  return {
    zoneId: '',
    gardenId: '',
    gardenName: '',
    zoneType: 'BED' as ZoneType,
    settings: defaultZoneSettings('BED'),
    zone: { name: '', widthM: 4, heightM: 2, updatedAt: '' },
    plants: {} as Record<string, CanvasPlant>,
    selectedId: null as string | null,
    catalog: { q: '', category: 'ALL' as PlantTypeCategory | 'ALL', tab: 'catalog' as 'catalog' | 'mine' },
    view: { scale: 1, offsetX: 0, offsetY: 0 },
    showGrid: true,
    snapToGrid: true,
    gridStepM: 0.25,
    isDragging: false,
    saveStatus: 'idle' as SaveStatus,
    editRevision: 0,
    lastError: null as string | null,
    history: { past: [] as Snapshot[], future: [] as Snapshot[] },
  };
}

export const useZoneEditorStore = create<ZoneEditorState>((set, get) => ({
  ...createInitialZoneEditorData(),

  hydrate: (layout) => {
    const prev = get();
    const sameZone = prev.zoneId === layout.zone.id;
    const zoneType = layout.zone.type;
    const settings = parseZoneSettings(zoneType, layout.zone.settings);
    const zone = {
      name: layout.zone.name,
      widthM: Number(layout.zone.width) || 4,
      heightM: Number(layout.zone.height) || 2,
      updatedAt: layout.zone.updatedAt,
    };
    const fitSize = suggestedPlantSizeM({ widthM: zone.widthM, heightM: zone.heightM, settings });
    const plants: Record<string, CanvasPlant> = {};
    const placed: CanvasPlant[] = [];
    // Спочатку розміщуємо рослини з валідними координатами, потім — ті, що
    // були створені у вебі через форму без позиції (null/NaN): розкидаємо їх
    // по вільних місцях зони, щоб їх було видно і можна було перетягувати.
    const withCoords = layout.plants.map(toCanvasPlant);
    const missingCoords = withCoords.filter(
      (p) => !Number.isFinite(p.positionX) || !Number.isFinite(p.positionY),
    );
    for (const plant of withCoords) {
      const sized: CanvasPlant = { ...plant, size: Math.min(plant.size, fitSize) };
      if (Number.isFinite(sized.positionX) && Number.isFinite(sized.positionY)) {
        plants[sized.id] = sized;
        placed.push(sized);
      }
    }
    for (const plant of missingCoords) {
      const sized: CanvasPlant = { ...plant, size: Math.min(plant.size, fitSize) };
      const spot = findFreeSpot(placed, sized.size, zone, settings, zoneType);
      const fixed: CanvasPlant = { ...sized, positionX: spot.x, positionY: spot.y };
      plants[fixed.id] = fixed;
      placed.push(fixed);
    }
    const preservedSelection =
      sameZone && prev.selectedId && plants[prev.selectedId] ? prev.selectedId : null;
    set({
      zoneId: layout.zone.id,
      gardenId: layout.garden.id,
      gardenName: layout.garden.name,
      zoneType,
      settings,
      zone,
      plants,
      selectedId: preservedSelection,
      isDragging: false,
      saveStatus: missingCoords.length > 0 ? 'dirty' : sameZone ? prev.saveStatus : 'idle',
      editRevision: missingCoords.length > 0 ? prev.editRevision + 1 : sameZone ? prev.editRevision : 0,
      lastError: sameZone ? prev.lastError : null,
      history: sameZone ? prev.history : { past: [], future: [] },
      view: sameZone ? prev.view : { scale: 1, offsetX: 0, offsetY: 0 },
    });
  },

  select: (id) => set({ selectedId: id }),

  setCatalog: (patch) => set((state) => ({ catalog: { ...state.catalog, ...patch } })),

  addPlantFromType: (type, at) => {
    const state = get();
    const sizeM = plantSizeForZone(state);
    let placed = computePlacement(state, at.x, at.y, sizeM);
    const active = Object.values(state.plants).filter((p) => !p.deleted);
    const minDistSq = (sizeM * 0.85) ** 2;
    const overlapsExisting = active.some((p) => {
      const dx = p.positionX - placed.x;
      const dy = p.positionY - placed.y;
      return dx * dx + dy * dy < minDistSq;
    });
    if (overlapsExisting) {
      placed = findFreeSpot(active, sizeM, state.zone, state.settings, state.zoneType);
    }
    const clientId = newClientId();
    const plant: CanvasPlant = {
      id: clientId,
      clientId,
      isNew: true,
      plantTypeId: type.id,
      name: type.name,
      variety: null,
      description: null,
      quantity: 1,
      positionX: placed.x,
      positionY: placed.y,
      size: sizeM,
      rotation: 0,
      plantedAt: null,
      status: 'PLANNED',
      version: 1,
      plantType: {
        id: type.id,
        name: type.name,
        scientificName: type.scientificName,
        category: type.category,
        iconKey: type.iconKey,
      },
      openProblemsCount: 0,
    };
    set({
      ...pushHistory(state),
      plants: { ...state.plants, [clientId]: plant },
      selectedId: clientId,
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
    });
  },

  previewPlantPosition: (id, xM, yM) => {
    const state = get();
    const plant = state.plants[id];
    if (!plant || plant.deleted) {
      return;
    }
    const sizeM = plantSizeForZone(state, plant.size);
    const placed = computePlacement(state, xM, yM, sizeM, false);
    set({
      plants: { ...state.plants, [id]: { ...plant, positionX: placed.x, positionY: placed.y } },
    });
  },

  commitPlantPosition: (id, xM, yM, options) => {
    const state = get();
    const plant = state.plants[id];
    if (!plant || plant.deleted) {
      return;
    }
    const sizeM = plantSizeForZone(state, plant.size);
    const placed = computePlacement(state, xM, yM, sizeM, options?.snap ?? state.snapToGrid);
    set({
      ...pushHistory(state),
      plants: {
        ...state.plants,
        [id]: { ...plant, size: sizeM, positionX: placed.x, positionY: placed.y },
      },
      isDragging: false,
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
    });
  },

  updatePlantFields: (id, patch) => {
    const state = get();
    const plant = state.plants[id];
    if (!plant) {
      return;
    }
    set({
      ...pushHistory(state),
      plants: { ...state.plants, [id]: { ...plant, ...patch } },
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
    });
  },

  duplicateSelected: () => {
    const state = get();
    if (!state.selectedId) {
      return;
    }
    const source = state.plants[state.selectedId];
    if (!source || source.deleted) {
      return;
    }
    const sizeM = source.size;
    const placed = computePlacement(state, source.positionX + 0.25, source.positionY + 0.25, sizeM);
    const clientId = newClientId();
    const copy: CanvasPlant = {
      ...source,
      id: clientId,
      clientId,
      isNew: true,
      version: 1,
      size: sizeM,
      positionX: placed.x,
      positionY: placed.y,
      name: `${source.name} (${translate('zoneEditor.copySuffix')})`,
    };
    set({
      ...pushHistory(state),
      plants: { ...state.plants, [clientId]: copy },
      selectedId: clientId,
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
    });
  },

  deleteSelected: () => {
    const state = get();
    if (!state.selectedId) {
      return;
    }
    const plant = state.plants[state.selectedId];
    if (!plant) {
      return;
    }
    const next = { ...state.plants };
    if (plant.isNew) {
      delete next[state.selectedId];
    } else {
      next[state.selectedId] = { ...plant, deleted: true };
    }
    set({
      ...pushHistory(state),
      plants: next,
      selectedId: null,
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
    });
  },

  setView: (patch) => set((state) => ({ view: { ...state.view, ...patch } })),

  zoomBy: (factor) =>
    set((state) => ({
      view: {
        ...state.view,
        scale: Math.min(MAX_CANVAS_SCALE, Math.max(MIN_CANVAS_SCALE, state.view.scale * factor)),
      },
    })),

  resetView: () => set({ view: { scale: 1, offsetX: 0, offsetY: 0 } }),

  toggleGrid: () => set((state) => ({ showGrid: !state.showGrid })),

  toggleSnap: () => set((state) => ({ snapToGrid: !state.snapToGrid })),

  setDragging: (value) => set({ isDragging: value }),

  undo: () => {
    const state = get();
    const previous = state.history.past[state.history.past.length - 1];
    if (!previous) {
      return;
    }
    const past = state.history.past.slice(0, -1);
    const future = [snapshotFrom(state), ...state.history.future];
    set({
      plants: previous.plants,
      zone: { ...state.zone, ...previous.zone },
      settings: previous.settings,
      history: { past, future },
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
    });
  },

  redo: () => {
    const state = get();
    const next = state.history.future[0];
    if (!next) {
      return;
    }
    set({
      plants: next.plants,
      zone: { ...state.zone, ...next.zone },
      settings: next.settings,
      history: {
        past: [...state.history.past, snapshotFrom(state)],
        future: state.history.future.slice(1),
      },
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
    });
  },

  markDirty: () => set((state) => ({ saveStatus: 'dirty', editRevision: state.editRevision + 1 })),

  setSaveStatus: (status, error = null) => set({ saveStatus: status, lastError: error }),

  applyIdMap: (idMap, layout) => {
    const selected = get().selectedId;
    const mapped = selected && idMap[selected] ? idMap[selected] : selected;
    get().hydrate(layout);
    if (mapped && get().plants[mapped]) {
      set({ selectedId: mapped });
    }
  },

  mergeSavedLayout: (idMap, layout) => {
    const state = get();
    const versionById: Record<string, number> = {};
    for (const p of layout.plants) {
      versionById[p.id] = p.version;
    }
    const nextPlants: Record<string, CanvasPlant> = {};
    for (const [key, plant] of Object.entries(state.plants)) {
      const mappedId = idMap[key] ?? idMap[plant.clientId ?? ''] ?? plant.id;
      const persisted = mappedId !== key || Boolean(idMap[plant.id]);
      if (plant.deleted && persisted) {
        // Сервер уже видалив цю рослину
        continue;
      }
      const nextPlant: CanvasPlant = persisted
        ? {
            ...plant,
            id: mappedId,
            clientId: undefined,
            isNew: false,
            version: versionById[mappedId] ?? plant.version,
          }
        : plant;
      nextPlants[nextPlant.id] = nextPlant;
    }
    const selected = state.selectedId;
    const nextSelected = selected ? (idMap[selected] ?? selected) : null;
    set({
      zone: { ...state.zone, updatedAt: layout.zone.updatedAt },
      plants: nextPlants,
      selectedId: nextSelected && nextPlants[nextSelected] ? nextSelected : null,
      saveStatus: 'dirty',
    });
  },

  getActivePlants: () => Object.values(get().plants).filter((plant) => !plant.deleted),

  getSelectedPlant: () => {
    const id = get().selectedId;
    if (!id) {
      return null;
    }
    return get().plants[id] ?? null;
  },

  reset: () => set(createInitialZoneEditorData()),
}));

/** Візуальний тон маркера за статусом рослини. */
export function markerTone(plant: CanvasPlant): 'ok' | 'attention' | 'danger' | 'done' {
  if (plant.status === 'FINISHED') {
    return 'done';
  }
  if (plant.status === 'HAS_PROBLEM' || plant.openProblemsCount > 0) {
    return 'danger';
  }
  if (plant.status === 'PLANNED') {
    return 'attention';
  }
  return 'ok';
}

