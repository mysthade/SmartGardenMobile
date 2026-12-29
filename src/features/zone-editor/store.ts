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
  ZONE_PLANTS_HARD_CAP,
  computeZoneCapacity,
  defaultZoneSettings,
  inferServerCellSizeM,
  parseZoneSettings,
  type ZoneSettingsInput,
} from '@smart-garden/validation';
import { create } from 'zustand';
import {
  cellPlantDiameterM,
  clampRowSpacingCm,
  clampToZone,
  DEFAULT_ROW_SPACING_CM,
  isInsideAllowedArea,
  MAX_CANVAS_SCALE,
  MIN_CANVAS_SCALE,
  MIN_PLANT_SIZE_M,
  placeInGridCell,
  resolveGridCellSizeM,
  snapToCellCenter,
  type FillMode,
  type FillRect,
  type FillScheme,
  type MeterPoint,
} from './lib/geometry';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';
export type BlockReason = 'limit' | 'full' | null;

export type RowToolTemplate = Pick<
  PlantTypeDto,
  'id' | 'name' | 'scientificName' | 'category' | 'iconKey'
> & { spacingCm?: number };

export type RowToolState = {
  active: boolean;
  template: RowToolTemplate | null;
  spacingCm: number;
};

export type FillToolState = {
  active: boolean;
  mode: FillMode;
  scheme: FillScheme;
  template: RowToolTemplate | null;
  spacingXCm: number;
  spacingYCm: number;
  rotated: boolean;
  areaRect: FillRect | null;
};

export type CanvasPlant = {
  id: string;
  clientId?: string;
  isNew?: boolean;
  deleted?: boolean;
  dirty?: boolean;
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
  plantType: Pick<PlantTypeDto, 'id' | 'name' | 'scientificName' | 'category' | 'iconKey'> & {
    spacingCm?: number;
  };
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
  lastBlockReason: BlockReason;
  rowTool: RowToolState;
  fillTool: FillToolState;
  history: { past: Snapshot[]; future: Snapshot[] };

  hydrate: (layout: BedLayoutDto) => void;
  select: (id: string | null) => void;
  setCatalog: (patch: Partial<ZoneEditorState['catalog']>) => void;
  setRowMode: (active: boolean, template?: RowToolTemplate | null) => void;
  setRowTemplate: (template: RowToolTemplate) => void;
  setRowSpacingCm: (cm: number) => void;
  addPlantRow: (template: RowToolTemplate, positions: MeterPoint[], plantSizeM?: number) => number;
  setFillMode: (active: boolean, template?: RowToolTemplate | null) => void;
  setFillTemplate: (template: RowToolTemplate) => void;
  setFillTargetMode: (mode: FillMode) => void;
  setFillScheme: (scheme: FillScheme) => void;
  setFillSpacingXCm: (cm: number) => void;
  setFillSpacingYCm: (cm: number) => void;
  toggleFillRotation: () => void;
  setFillAreaRect: (rect: FillRect | null) => void;
  fillZone: (template: RowToolTemplate, positions: MeterPoint[], plantSizeM?: number) => number;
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
  applyChunkSaved: (
    savedKeys: string[],
    idMap: Record<string, string>,
    layout: BedLayoutDto,
    clearDirty?: boolean,
  ) => void;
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

/** Обчислює динамічну місткість зони для поточного стану редактора (із стелею HARD_CAP = 1000). */
export function getEffectiveZoneLimit(
  state: Pick<
    ZoneEditorState,
    'zone' | 'zoneType' | 'settings' | 'gridStepM' | 'snapToGrid' | 'rowTool' | 'fillTool' | 'plants'
  >,
  options?: { plantSizeM?: number; stepXM?: number; stepYM?: number },
): number {
  const baseGrid = computeZoneCapacity({
    widthM: state.zone.widthM,
    heightM: state.zone.heightM,
    cellSizeM: state.gridStepM,
    zoneType: state.zoneType,
    settings: state.settings,
    hardCap: ZONE_PLANTS_HARD_CAP,
  });

  if (typeof options?.stepXM === 'number' && options.stepXM > 0) {
    return computeZoneCapacity({
      widthM: state.zone.widthM,
      heightM: state.zone.heightM,
      cellSizeM: options.stepXM,
      cellHeightM: options.stepYM ?? options.stepXM,
      zoneType: state.zoneType,
      settings: state.settings,
      hardCap: ZONE_PLANTS_HARD_CAP,
    });
  }

  if (typeof options?.plantSizeM === 'number' && options.plantSizeM > 0) {
    const inferred = inferServerCellSizeM(state.gridStepM, [options.plantSizeM]);
    if (inferred < state.gridStepM - 1e-6) {
      return computeZoneCapacity({
        widthM: state.zone.widthM,
        heightM: state.zone.heightM,
        cellSizeM: inferred,
        zoneType: state.zoneType,
        settings: state.settings,
        hardCap: ZONE_PLANTS_HARD_CAP,
      });
    }
  }

  if (!state.snapToGrid && state.fillTool.active) {
    return computeZoneCapacity({
      widthM: state.zone.widthM,
      heightM: state.zone.heightM,
      cellSizeM: state.fillTool.spacingXCm / 100,
      cellHeightM: state.fillTool.spacingYCm / 100,
      zoneType: state.zoneType,
      settings: state.settings,
      hardCap: ZONE_PLANTS_HARD_CAP,
    });
  }

  if (!state.snapToGrid && state.rowTool.active) {
    return computeZoneCapacity({
      widthM: state.zone.widthM,
      heightM: state.zone.heightM,
      cellSizeM: state.rowTool.spacingCm / 100,
      zoneType: state.zoneType,
      settings: state.settings,
      hardCap: ZONE_PLANTS_HARD_CAP,
    });
  }

  return baseGrid;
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

function overlapsAnyPlant(
  plants: CanvasPlant[],
  x: number,
  y: number,
  minDistM: number,
  excludeId?: string,
): boolean {
  const minDistSq = minDistM * minDistM;
  for (let i = 0; i < plants.length; i += 1) {
    const p = plants[i];
    if (p.deleted || p.id === excludeId) {
      continue;
    }
    if (!Number.isFinite(p.positionX) || !Number.isFinite(p.positionY)) {
      continue;
    }
    const dx = p.positionX - x;
    const dy = p.positionY - y;
    if (dx * dx + dy * dy < minDistSq) {
      return true;
    }
  }
  return false;
}

/**
 * Знаходить вільний квадрат сітки для рослини (1 рослина = 1 великий квадрат, із
 * комфортним відступом від ліній).
 * - При `strict = true` (додавання/клонування користувачем): шукає ТІЛЬКИ серед
 *   реальних великих квадратів сітки і повертає `null`, якщо всі місця зайняті.
 *   Це гарантує, що не можна поставити рослину поверх іншої.
 * - При `strict = false` (лише `hydrate` для вже збережених у БД рослин без координат):
 *   за потреби переходить на підсітку cell/2, cell/4, cell/8.
 */
function findFreeSpot(
  existing: CanvasPlant[],
  sizeM: number,
  zone: { widthM: number; heightM: number },
  settings: ZoneSettingsInput,
  zoneType: ZoneType,
  cellSizeM?: number,
  strict = false,
): { x: number; y: number } | null {
  const cell =
    typeof cellSizeM === 'number' && Number.isFinite(cellSizeM) && cellSizeM > 0
      ? cellSizeM
      : resolveGridCellSizeM(zone.widthM, zone.heightM);
  const radius = sizeM / 2;
  const MAX_CANDIDATES = 1600;
  const divisors = strict ? [1] : [1, 2, 4, 8];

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
    const minClear = div === 1 ? Math.max(cell * 0.55, sizeM * 0.85) : subCell * 0.45;
    const minClearSq = minClear * minClear;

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

  if (strict) {
    return null;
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
    lastBlockReason: null as BlockReason,
    rowTool: {
      active: false,
      template: null,
      spacingCm: DEFAULT_ROW_SPACING_CM,
    } as RowToolState,
    fillTool: {
      active: false,
      mode: 'zone',
      scheme: 'grid',
      template: null,
      spacingXCm: DEFAULT_ROW_SPACING_CM,
      spacingYCm: DEFAULT_ROW_SPACING_CM,
      rotated: false,
      areaRect: null,
    } as FillToolState,
    history: { past: [] as Snapshot[], future: [] as Snapshot[] },
  };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Генерує наступну чисту назву для клонованої рослини:
 * «Аґрус» → «Аґрус 1» → «Аґрус 2» → …
 * Автоматично очищає старі суфікси «(копія)» / «(copy)» та хвостові номери,
 * щоб назви ніколи не накопичували «(копія) (копія)».
 */
export function nextClonePlantName(sourceName: string, existingNames: string[]): string {
  const trimmed = sourceName.trim() || 'Рослина';
  const withoutLegacyCopy = trimmed.replace(/(?:\s*\((?:копія|copy)\))+$/gi, '').trim();
  const baseCandidate = withoutLegacyCopy.replace(/\s+\d+$/, '').trim();
  const baseName = baseCandidate || withoutLegacyCopy || trimmed;

  const pattern = new RegExp(`^${escapeRegExp(baseName)}\\s+(\\d+)$`, 'i');
  const used = new Set<number>();
  for (const name of existingNames) {
    const match = name.trim().match(pattern);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > 0) {
        used.add(n);
      }
    }
  }

  let next = 1;
  while (used.has(next)) {
    next += 1;
  }
  const suffix = ` ${next}`;
  const maxBaseLen = Math.max(1, 120 - suffix.length);
  const safeBase = baseName.length > maxBaseLen ? baseName.slice(0, maxBaseLen).trim() : baseName;
  return `${safeBase}${suffix}`;
}

function plantsDiffer(a: CanvasPlant | undefined, b: CanvasPlant | undefined): boolean {
  if (!a || !b) return Boolean(a) !== Boolean(b);
  return (
    Boolean(a.deleted) !== Boolean(b.deleted) ||
    a.name !== b.name ||
    a.variety !== b.variety ||
    a.description !== b.description ||
    a.quantity !== b.quantity ||
    a.status !== b.status ||
    a.plantedAt !== b.plantedAt ||
    Math.abs((a.positionX ?? 0) - (b.positionX ?? 0)) > 1e-6 ||
    Math.abs((a.positionY ?? 0) - (b.positionY ?? 0)) > 1e-6 ||
    Math.abs((a.size ?? 0) - (b.size ?? 0)) > 1e-6 ||
    Math.abs((a.rotation ?? 0) - (b.rotation ?? 0)) > 1e-6
  );
}

/**
 * Порівнює відновлений з історії стан зі стартовим, щоб:
 * - помітити dirty: true тільки для змінених рослин,
 * - не загубити вже збережені на сервері рослини, які undo «видалив».
 */
function reconcileHistoryPlants(
  current: Record<string, CanvasPlant>,
  restored: Record<string, CanvasPlant>,
): Record<string, CanvasPlant> {
  const next: Record<string, CanvasPlant> = {};
  for (const [id, plant] of Object.entries(restored)) {
    const cur = current[id];
    const changed = plantsDiffer(cur, plant);
    next[id] = changed ? { ...plant, dirty: true } : { ...plant };
  }
  for (const [id, cur] of Object.entries(current)) {
    if (!next[id] && !cur.isNew) {
      // Якщо рослина вже існує на сервері, але відсутня у старому знімку — позначаємо її на видалення
      next[id] = { ...cur, deleted: true, dirty: true };
    }
  }
  return next;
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
        const isCustomRowSize =
          Number.isFinite(plant.size) &&
          plant.size >= MIN_PLANT_SIZE_M &&
          plant.size <= cellSize + 1e-6 &&
          Math.abs(plant.size - DEFAULT_PLANT_SIZE_M) > 1e-4;
        const effectiveSize = isCustomRowSize ? plant.size : cellSize;
        const clamped = clampToZone({
          x: plant.positionX,
          y: plant.positionY,
          widthM: zone.widthM,
          heightM: zone.heightM,
          sizeM: effectiveSize,
          zoneType,
          settings,
        });
        const sized: CanvasPlant = {
          ...plant,
          size: effectiveSize,
          positionX: clamped.x,
          positionY: clamped.y,
          dirty: false,
        };
        plants[sized.id] = sized;
        placed.push(sized);
      }
    }
    for (const plant of missingCoords) {
      const spot =
        findFreeSpot(placed, cellSize, zone, settings, zoneType, gridStepM, false) ??
        placeInGridCell({
          x: zone.widthM / 2,
          y: zone.heightM / 2,
          sizeM: cellSize,
          cellSizeM: gridStepM,
          widthM: zone.widthM,
          heightM: zone.heightM,
          zoneType,
          settings,
          snap: true,
        });
      const fixed: CanvasPlant = {
        ...plant,
        size: cellSize,
        positionX: spot.x,
        positionY: spot.y,
        dirty: true,
      };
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
      rowTool: sameZone
        ? prev.rowTool
        : { active: false, template: null, spacingCm: DEFAULT_ROW_SPACING_CM },
      fillTool: sameZone
        ? prev.fillTool
        : {
            active: false,
            mode: 'zone',
            scheme: 'grid',
            template: null,
            spacingXCm: DEFAULT_ROW_SPACING_CM,
            spacingYCm: DEFAULT_ROW_SPACING_CM,
            rotated: false,
            areaRect: null,
          },
      history: sameZone ? prev.history : { past: [], future: [] },
      view: sameZone ? prev.view : { scale: 1, offsetX: 0, offsetY: 0 },
    });
  },

  select: (id) => set({ selectedId: id }),

  setCatalog: (patch) => set((state) => ({ catalog: { ...state.catalog, ...patch } })),

  setRowMode: (active, template) =>
    set((state) => {
      if (template !== undefined) {
        const nextSpacing = template
          ? clampRowSpacingCm(template.spacingCm ?? DEFAULT_ROW_SPACING_CM)
          : state.rowTool.spacingCm;
        return {
          rowTool: {
            active,
            template,
            spacingCm: nextSpacing,
          },
          fillTool: active ? { ...state.fillTool, active: false, areaRect: null } : state.fillTool,
          selectedId: active ? null : state.selectedId,
        };
      }
      return {
        rowTool: {
          ...state.rowTool,
          active,
        },
        fillTool: active ? { ...state.fillTool, active: false, areaRect: null } : state.fillTool,
        selectedId: active ? null : state.selectedId,
      };
    }),

  setRowTemplate: (template) =>
    set((state) => ({
      rowTool: {
        ...state.rowTool,
        template,
        spacingCm: clampRowSpacingCm(template.spacingCm ?? DEFAULT_ROW_SPACING_CM),
      },
    })),

  setRowSpacingCm: (cm) =>
    set((state) => ({
      rowTool: {
        ...state.rowTool,
        spacingCm: clampRowSpacingCm(cm),
      },
    })),

  addPlantRow: (template, positions, plantSizeM) => {
    const state = get();
    const active = Object.values(state.plants).filter((p) => !p.deleted);
    const effectiveLimit = getEffectiveZoneLimit(state, { plantSizeM });
    const remaining = Math.max(0, effectiveLimit - active.length);
    if (remaining <= 0) {
      set({ lastBlockReason: effectiveLimit >= ZONE_PLANTS_HARD_CAP ? 'limit' : 'full' });
      return 0;
    }
    const truncated = positions.length > remaining;
    const toPlace = truncated ? positions.slice(0, remaining) : positions;
    if (toPlace.length === 0) {
      return 0;
    }

    const maxCellSize = plantSizeForZone(state);
    const resolvedSizeM =
      typeof plantSizeM === 'number' &&
      Number.isFinite(plantSizeM) &&
      plantSizeM >= MIN_PLANT_SIZE_M &&
      plantSizeM <= maxCellSize + 1e-6
        ? plantSizeM
        : maxCellSize;

    const runningNames = active.map((p) => p.name);
    const nextPlants: Record<string, CanvasPlant> = { ...state.plants };

    for (let i = 0; i < toPlace.length; i += 1) {
      const pt = toPlace[i];
      const clamped = clampToZone({
        x: pt.x,
        y: pt.y,
        widthM: state.zone.widthM,
        heightM: state.zone.heightM,
        sizeM: resolvedSizeM,
        zoneType: state.zoneType,
        settings: state.settings,
      });
      const clientId = newClientId();
      const name = nextClonePlantName(template.name, runningNames);
      runningNames.push(name);
      nextPlants[clientId] = {
        id: clientId,
        clientId,
        isNew: true,
        dirty: true,
        plantTypeId: template.id,
        name,
        variety: null,
        description: null,
        quantity: 1,
        positionX: clamped.x,
        positionY: clamped.y,
        size: resolvedSizeM,
        rotation: 0,
        plantedAt: null,
        status: 'PLANNED',
        version: 1,
        plantType: {
          id: template.id,
          name: template.name,
          scientificName: template.scientificName,
          category: template.category,
          iconKey: template.iconKey,
          spacingCm: template.spacingCm,
        },
        openProblemsCount: 0,
      };
    }

    set({
      ...pushHistory(state),
      plants: nextPlants,
      selectedId: null,
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
      lastBlockReason: truncated ? 'limit' : null,
    });
    return toPlace.length;
  },

  setFillMode: (active, template) =>
    set((state) => {
      if (template !== undefined) {
        const nextSpacing = template
          ? clampRowSpacingCm(template.spacingCm ?? DEFAULT_ROW_SPACING_CM)
          : state.fillTool.spacingXCm;
        return {
          fillTool: {
            ...state.fillTool,
            active,
            template,
            spacingXCm: template ? nextSpacing : state.fillTool.spacingXCm,
            spacingYCm: template ? nextSpacing : state.fillTool.spacingYCm,
            areaRect: null,
          },
          rowTool: active ? { ...state.rowTool, active: false } : state.rowTool,
          selectedId: active ? null : state.selectedId,
        };
      }
      return {
        fillTool: {
          ...state.fillTool,
          active,
          areaRect: null,
        },
        rowTool: active ? { ...state.rowTool, active: false } : state.rowTool,
        selectedId: active ? null : state.selectedId,
      };
    }),

  setFillTemplate: (template) =>
    set((state) => {
      const nextSpacing = clampRowSpacingCm(template.spacingCm ?? DEFAULT_ROW_SPACING_CM);
      return {
        fillTool: {
          ...state.fillTool,
          template,
          spacingXCm: nextSpacing,
          spacingYCm: nextSpacing,
        },
      };
    }),

  setFillTargetMode: (mode) =>
    set((state) => ({
      fillTool: {
        ...state.fillTool,
        mode,
        areaRect: null,
      },
    })),

  setFillScheme: (scheme) =>
    set((state) => ({
      fillTool: {
        ...state.fillTool,
        scheme,
      },
    })),

  setFillSpacingXCm: (cm) =>
    set((state) => ({
      fillTool: {
        ...state.fillTool,
        spacingXCm: clampRowSpacingCm(cm),
      },
    })),

  setFillSpacingYCm: (cm) =>
    set((state) => ({
      fillTool: {
        ...state.fillTool,
        spacingYCm: clampRowSpacingCm(cm),
      },
    })),

  toggleFillRotation: () =>
    set((state) => ({
      fillTool: {
        ...state.fillTool,
        rotated: !state.fillTool.rotated,
      },
    })),

  setFillAreaRect: (rect) =>
    set((state) => ({
      fillTool: {
        ...state.fillTool,
        areaRect: rect,
      },
    })),

  fillZone: (template, positions, plantSizeM) => {
    const created = get().addPlantRow(template, positions, plantSizeM);
    if (created > 0) {
      set((state) => ({
        fillTool: {
          ...state.fillTool,
          active: false,
          areaRect: null,
        },
      }));
    }
    return created;
  },

  addPlantFromType: (type, at) => {
    const state = get();
    const active = Object.values(state.plants).filter((p) => !p.deleted);
    const gridCapacity = computeZoneCapacity({
      widthM: state.zone.widthM,
      heightM: state.zone.heightM,
      cellSizeM: state.gridStepM,
      zoneType: state.zoneType,
      settings: state.settings,
      hardCap: ZONE_PLANTS_HARD_CAP,
    });
    if (active.length >= gridCapacity) {
      set({ lastBlockReason: gridCapacity >= ZONE_PLANTS_HARD_CAP ? 'limit' : 'full' });
      return false;
    }
    const sizeM = plantSizeForZone(state);
    let placed = computePlacement(state, at.x, at.y, sizeM, true);
    const minDistM = Math.max(state.gridStepM * 0.55, sizeM * 0.85);
    if (overlapsAnyPlant(active, placed.x, placed.y, minDistM)) {
      const free = findFreeSpot(
        active,
        sizeM,
        state.zone,
        state.settings,
        state.zoneType,
        state.gridStepM,
        true,
      );
      if (!free) {
        set({ lastBlockReason: 'full' });
        return false;
      }
      placed = free;
    }
    const clientId = newClientId();
    const plant: CanvasPlant = {
      id: clientId,
      clientId,
      isNew: true,
      dirty: true,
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
      lastBlockReason: null,
    });
    return true;
  },

  previewPlantPosition: (id, xM, yM) => {
    const state = get();
    const plant = state.plants[id];
    if (!plant || plant.deleted) {
      return;
    }
    const maxCellSize = plantSizeForZone(state);
    const sizeM =
      Number.isFinite(plant.size) &&
      plant.size >= MIN_PLANT_SIZE_M &&
      plant.size <= maxCellSize + 1e-6 &&
      Math.abs(plant.size - DEFAULT_PLANT_SIZE_M) > 1e-4
        ? plant.size
        : maxCellSize;
    const placed = computePlacement(state, xM, yM, sizeM, false);
    const active = Object.values(state.plants).filter((p) => !p.deleted);
    if (overlapsAnyPlant(active, placed.x, placed.y, sizeM * 0.85, id)) {
      return;
    }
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
    const maxCellSize = plantSizeForZone(state);
    const sizeM =
      Number.isFinite(plant.size) &&
      plant.size >= MIN_PLANT_SIZE_M &&
      plant.size <= maxCellSize + 1e-6 &&
      Math.abs(plant.size - DEFAULT_PLANT_SIZE_M) > 1e-4
        ? plant.size
        : maxCellSize;
    const placed = computePlacement(state, xM, yM, sizeM, options?.snap ?? state.snapToGrid);
    const active = Object.values(state.plants).filter((p) => !p.deleted);
    if (overlapsAnyPlant(active, placed.x, placed.y, sizeM * 0.85, id)) {
      set({ isDragging: false, lastBlockReason: 'full' });
      return;
    }
    set({
      ...pushHistory(state),
      plants: {
        ...state.plants,
        [id]: { ...plant, size: sizeM, positionX: placed.x, positionY: placed.y, dirty: true },
      },
      isDragging: false,
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
      lastBlockReason: null,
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
      plants: { ...state.plants, [id]: { ...plant, ...patch, dirty: true } },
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
    const gridCapacity = computeZoneCapacity({
      widthM: state.zone.widthM,
      heightM: state.zone.heightM,
      cellSizeM: state.gridStepM,
      zoneType: state.zoneType,
      settings: state.settings,
      hardCap: ZONE_PLANTS_HARD_CAP,
    });
    if (active.length >= gridCapacity) {
      set({ lastBlockReason: gridCapacity >= ZONE_PLANTS_HARD_CAP ? 'limit' : 'full' });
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
    const minDistM = Math.max(state.gridStepM * 0.55, sizeM * 0.85);
    if (overlapsAnyPlant(active, placed.x, placed.y, minDistM)) {
      const free = findFreeSpot(
        active,
        sizeM,
        state.zone,
        state.settings,
        state.zoneType,
        state.gridStepM,
        true,
      );
      if (!free) {
        set({ lastBlockReason: 'full' });
        return false;
      }
      placed = free;
    }
    const clientId = newClientId();
    const copy: CanvasPlant = {
      ...source,
      id: clientId,
      clientId,
      isNew: true,
      dirty: true,
      version: 1,
      size: sizeM,
      positionX: placed.x,
      positionY: placed.y,
      name: nextClonePlantName(
        source.name,
        active.map((p) => p.name),
      ),
    };
    set({
      ...pushHistory(state),
      plants: { ...state.plants, [clientId]: copy },
      selectedId: clientId,
      saveStatus: 'dirty',
      editRevision: state.editRevision + 1,
      lastBlockReason: null,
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
      next[state.selectedId] = { ...plant, deleted: true, dirty: true };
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
      plants: reconcileHistoryPlants(state.plants, previous.plants),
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
      plants: reconcileHistoryPlants(state.plants, next.plants),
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

  applyChunkSaved: (savedKeys, idMap, layout, clearDirty = true) => {
    const state = get();
    const savedKeySet = new Set(savedKeys);
    const serverPlantById: Record<string, BedLayoutDto['plants'][number]> = {};
    for (const p of layout.plants) {
      serverPlantById[p.id] = p;
    }
    const nextPlants: Record<string, CanvasPlant> = {};
    for (const [key, plant] of Object.entries(state.plants)) {
      const mappedId = idMap[key] ?? idMap[plant.clientId ?? ''] ?? plant.id;
      const serverPlant = serverPlantById[mappedId];
      const wasInChunk = savedKeySet.has(key) || savedKeySet.has(plant.id);

      if (plant.deleted) {
        if (!serverPlant) {
          continue;
        }
        nextPlants[mappedId] = {
          ...plant,
          id: mappedId,
          clientId: undefined,
          isNew: false,
          version: serverPlant.version,
        };
        continue;
      }

      if (serverPlant && (wasInChunk || !plant.isNew)) {
        nextPlants[mappedId] = {
          ...plant,
          id: mappedId,
          clientId: undefined,
          isNew: false,
          version: serverPlant.version,
          dirty: wasInChunk && clearDirty ? false : plant.dirty,
        };
      } else {
        nextPlants[key] = plant;
      }
    }

    const selected = state.selectedId;
    const nextSelected = selected ? (idMap[selected] ?? selected) : null;
    set({
      zone: { ...state.zone, updatedAt: layout.zone.updatedAt },
      plants: nextPlants,
      selectedId: nextSelected && nextPlants[nextSelected] ? nextSelected : null,
    });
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

