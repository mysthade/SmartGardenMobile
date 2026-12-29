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
  ENTITY_LIMITS,
  defaultZoneSettings,
  parseZoneSettings,
  type ZoneSettingsInput,
} from '@smart-garden/validation';
import { create } from 'zustand';
import { translate } from '../../i18n';
import {
  cellPlantDiameterM,
  clampToZone,
  isInsideAllowedArea,
  MAX_CANVAS_SCALE,
  MIN_CANVAS_SCALE,
  placeInGridCell,
  resolveGridCellSizeM,
  snapToCellCenter,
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
  addPlantFromType: (type: PlantTypeDto, at: { x: number; y: number }) => boolean;
  commitPlantPosition: (id: string, xM: number, yM: number, options?: { snap?: boolean }) => void;
  previewPlantPosition: (id: string, xM: number, yM: number) => void;
  updatePlantFields: (id: string, patch: Partial<CanvasPlant>) => void;
  duplicateSelected: () => boolean;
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

/** Обчислює фінальну позицію з урахуванням центру квадрата сітки, snap і меж зони. */
function computePlacement(
  state: ZoneEditorState,
  x: number,
  y: number,
  sizeM: number,
  snap = state.snapToGrid,
): { x: number; y: number } {
  return placeInGridCell({
    x,
    y,
    sizeM,
    cellSizeM: state.gridStepM,
    widthM: state.zone.widthM,
    heightM: state.zone.heightM,
    zoneType: state.zoneType,
    settings: state.settings,
    snap,
  });
}

function plantSizeForZone(state: ZoneEditorState): number {
  return cellPlantDiameterM({
    widthM: state.zone.widthM,
    heightM: state.zone.heightM,
    settings: state.settings,
    cellSizeM: state.gridStepM,
  });
}

/**
 * Знаходить вільний квадрат сітки для рослини (1 рослина = 1 великий квадрат, із
 * комфортним відступом від ліній). Якщо всі великі квадрати вже зайняті (напр.
 * масовий імпорт або стрес-тест), плавно переходить на підсітку cell/2, cell/4, cell/8.
 * Працює за O(1) на зайняті клітинки, тому навіть на великих грядках 50×50 м працює миттєво.
 */
function findFreeSpot(
  existing: CanvasPlant[],
  sizeM: number,
  zone: { widthM: number; heightM: number },
  settings: ZoneSettingsInput,
  zoneType: ZoneType,
  cellSizeM?: number,
): { x: number; y: number } {
  const cell =
    typeof cellSizeM === 'number' && Number.isFinite(cellSizeM) && cellSizeM > 0
      ? cellSizeM
      : resolveGridCellSizeM(zone.widthM, zone.heightM);
  const radius = sizeM / 2;
  const MAX_CANDIDATES = 1600;
  const divisors = [1, 2, 4, 8];

  const active = existing.filter(
    (p) => !p.deleted && Number.isFinite(p.positionX) && Number.isFinite(p.positionY),
  );
  // Швидкий фільтр для повністю зайнятих рівнів: уникаємо повторних O(N) перевірок для прямокутних зон без доріжки.
  const isRectangularAllowedArea =
    settings.type === 'BED' ||
    settings.type === 'ORCHARD' ||
    settings.type === 'FIELD' ||
    ((settings.type === 'FLOWERBED' || settings.type === 'OTHER') && settings.shape === 'rect');

  let checked = 0;
  for (const div of divisors) {
    const subCell = cell / div;
    const cols = Math.max(1, Math.floor(zone.widthM / subCell));
    const rows = Math.max(1, Math.floor(zone.heightM / subCell));
    // Для першого рівня тримаємо 1 рослину на великий квадрат; для підсіток (переповнення) — достатньо не накладатися.
    const minClearSq = (div === 1 ? Math.max(cell * 0.55, sizeM * 0.85) : subCell * 0.45) ** 2;

    const occupiedCells = new Set<string>();
    for (let i = 0; i < active.length; i += 1) {
      const col = Math.floor(Math.max(0, active[i].positionX) / subCell);
      const row = Math.floor(Math.max(0, active[i].positionY) / subCell);
      occupiedCells.add(`${col}:${row}`);
    }

    for (let r = 0; r < rows; r += 1) {
      const cy = snapToCellCenter((r + 0.5) * subCell, subCell, zone.heightM, radius);
      const clampedRow = Math.floor(Math.max(0, cy) / subCell);
      for (let c = 0; c < cols; c += 1) {
        if (checked >= MAX_CANDIDATES) {
          break;
        }
        if (occupiedCells.has(`${c}:${r}`)) {
          continue;
        }
        checked += 1;
        const cx = snapToCellCenter((c + 0.5) * subCell, subCell, zone.widthM, radius);
        const clampedCol = Math.floor(Math.max(0, cx) / subCell);
        if (
          (clampedCol !== c || clampedRow !== r) &&
          occupiedCells.has(`${clampedCol}:${clampedRow}`)
        ) {
          continue;
        }
        if (
          !isRectangularAllowedArea &&
          !isInsideAllowedArea({
            x: cx,
            y: cy,
            widthM: zone.widthM,
            heightM: zone.heightM,
            sizeM,
            zoneType,
            settings,
          })
        ) {
          continue;
        }
        let overlaps = false;
        for (let i = 0; i < active.length; i += 1) {
          const dx = active[i].positionX - cx;
          const dy = active[i].positionY - cy;
          if (dx * dx + dy * dy < minClearSq) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) {
          return { x: cx, y: cy };
        }
      }
      if (checked >= MAX_CANDIDATES) {
        break;
      }
    }
    if (checked >= MAX_CANDIDATES) {
      break;
    }
  }

  return placeInGridCell({
    x: zone.widthM / 2,
    y: zone.heightM / 2,
    sizeM,
    cellSizeM: cell,
    widthM: zone.widthM,
    heightM: zone.heightM,
    zoneType,
    settings,
    snap: true,
  });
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
    const gridStepM = resolveGridCellSizeM(zone.widthM, zone.heightM);
    const cellSize = cellPlantDiameterM({
      widthM: zone.widthM,
      heightM: zone.heightM,
      settings,
      cellSizeM: gridStepM,
    });
    const plants: Record<string, CanvasPlant> = {};
    const placed: CanvasPlant[] = [];
    // Спочатку розміщуємо рослини з валідними координатами (масштабуємо під
    // розмір квадрата сітки та клампимо в межі зони), потім — ті, що були
    // створені без позиції (null/0,0): розкладаємо їх по вільних квадратах.
    const withCoords = layout.plants.map(toCanvasPlant);
    const missingCoords = withCoords.filter(
      (p) => !Number.isFinite(p.positionX) || !Number.isFinite(p.positionY),
    );
    for (const plant of withCoords) {
      if (Number.isFinite(plant.positionX) && Number.isFinite(plant.positionY)) {
        const clamped = clampToZone({
          x: plant.positionX,
          y: plant.positionY,
          widthM: zone.widthM,
          heightM: zone.heightM,
          sizeM: cellSize,
          zoneType,
          settings,
        });
        const sized: CanvasPlant = {
          ...plant,
          size: cellSize,
          positionX: clamped.x,
          positionY: clamped.y,
        };
        plants[sized.id] = sized;
        placed.push(sized);
      }
    }
    for (const plant of missingCoords) {
      const spot = findFreeSpot(placed, cellSize, zone, settings, zoneType, gridStepM);
      const fixed: CanvasPlant = { ...plant, size: cellSize, positionX: spot.x, positionY: spot.y };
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
      gridStepM,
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
    const active = Object.values(state.plants).filter((p) => !p.deleted);
    if (active.length >= ENTITY_LIMITS.maxPlantsPerZone) {
      return false;
    }
    const sizeM = plantSizeForZone(state);
    let placed = computePlacement(state, at.x, at.y, sizeM, true);
    const minDistSq = (Math.max(state.gridStepM * 0.55, sizeM * 0.85)) ** 2;
    const overlapsExisting = active.some((p) => {
      const dx = p.positionX - placed.x;
      const dy = p.positionY - placed.y;
      return dx * dx + dy * dy < minDistSq;
    });
    if (overlapsExisting) {
      placed = findFreeSpot(
        active,
        sizeM,
        state.zone,
        state.settings,
        state.zoneType,
        state.gridStepM,
      );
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
    return true;
  },

  previewPlantPosition: (id, xM, yM) => {
    const state = get();
    const plant = state.plants[id];
    if (!plant || plant.deleted) {
      return;
    }
    const sizeM = plantSizeForZone(state);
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
    const sizeM = plantSizeForZone(state);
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
      return false;
    }
    const source = state.plants[state.selectedId];
    if (!source || source.deleted) {
      return false;
    }
    const active = Object.values(state.plants).filter((p) => !p.deleted);
    if (active.length >= ENTITY_LIMITS.maxPlantsPerZone) {
      return false;
    }
    const sizeM = plantSizeForZone(state);
    let placed = computePlacement(
      state,
      source.positionX + state.gridStepM,
      source.positionY,
      sizeM,
      true,
    );
    const minDistSq = (Math.max(state.gridStepM * 0.55, sizeM * 0.85)) ** 2;
    const overlaps = active.some((p) => {
      const dx = p.positionX - placed.x;
      const dy = p.positionY - placed.y;
      return dx * dx + dy * dy < minDistSq;
    });
    if (overlaps) {
      placed = findFreeSpot(
        active,
        sizeM,
        state.zone,
        state.settings,
        state.zoneType,
        state.gridStepM,
      );
    }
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
    return true;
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
    const serverPlantById: Record<string, BedLayoutDto['plants'][number]> = {};
    for (const p of layout.plants) {
      serverPlantById[p.id] = p;
    }
    const nextPlants: Record<string, CanvasPlant> = {};
    for (const [key, plant] of Object.entries(state.plants)) {
      const mappedId = idMap[key] ?? idMap[plant.clientId ?? ''] ?? plant.id;
      const serverPlant = serverPlantById[mappedId];
      if (plant.deleted) {
        if (!serverPlant) {
          // Сервер уже видалив цю рослину (або вона ще не була збережена)
          continue;
        }
        // Користувач видалив її вже ПІСЛЯ старту попереднього запиту — оновлюємо версію для наступного delete
        nextPlants[mappedId] = {
          ...plant,
          id: mappedId,
          clientId: undefined,
          isNew: false,
          version: serverPlant.version,
        };
        continue;
      }
      if (serverPlant) {
        // Оновлюємо ID та свіжу версію з сервера, не затираючи новіші локальні координати/поля
        nextPlants[mappedId] = {
          ...plant,
          id: mappedId,
          clientId: undefined,
          isNew: false,
          version: serverPlant.version,
        };
      } else {
        // Нова рослина, додана вже ПІСЛЯ старту попереднього запиту
        nextPlants[plant.id] = plant;
      }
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

