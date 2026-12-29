import {
  ENTITY_LIMITS,
  createGardenSchema,
  createPlantSchema,
  createZoneSchema,
  updatePlantSchema,
  validateZoneDimensions,
} from '@smart-garden/validation';
import { decodeCursor, encodeCursor, takePage } from '../common/utils/pagination.util';

describe('garden validation', () => {
  it('accepts valid garden payload', () => {
    const parsed = createGardenSchema.parse({
      name: 'Дача',
      area: '12.5',
      latitude: 50.45,
    });
    expect(parsed.name).toBe('Дача');
    expect(parsed.area).toBe('12.5');
  });

  it('rejects garden area outside 1..100000 m2', () => {
    expect(createGardenSchema.safeParse({ name: 'Дача', area: '0.5' }).success).toBe(false);
    expect(
      createGardenSchema.safeParse({
        name: 'Дача',
        area: String(ENTITY_LIMITS.maxGardenAreaSqM + 1),
      }).success,
    ).toBe(false);
    expect(createGardenSchema.safeParse({ name: 'Дача', area: '100000' }).success).toBe(true);
  });

  it('validates per-zone-type dimension, area and aspect-ratio limits', () => {
    expect(validateZoneDimensions('BED', 10, 10)).toEqual({ ok: true, areaSqM: 100 });
    expect(validateZoneDimensions('BED', 20, 10)).toEqual({ ok: true, areaSqM: 200 });
    expect(validateZoneDimensions('BED', 21, 5).ok).toBe(false);
    expect(validateZoneDimensions('BED', 15, 15).ok).toBe(false);
    expect(validateZoneDimensions('BED', 20, 0.5).ok).toBe(false);
    expect(validateZoneDimensions('GREENHOUSE', 30, 10)).toEqual({ ok: true, areaSqM: 300 });
    expect(validateZoneDimensions('GREENHOUSE', 30, 20).ok).toBe(false);
    expect(validateZoneDimensions('FIELD', 100, 100)).toEqual({ ok: true, areaSqM: 10_000 });
    expect(validateZoneDimensions('ORCHARD', 1, 5).ok).toBe(false);

    expect(
      createZoneSchema.safeParse({ name: 'Грядка', type: 'BED', width: 20, height: 0.5 }).success,
    ).toBe(false);
    expect(
      createZoneSchema.safeParse({ name: 'Грядка', type: 'BED', width: 10, height: 10 }).success,
    ).toBe(true);
    expect(
      createZoneSchema.safeParse({ name: 'Теплиця', type: 'GREENHOUSE', width: 3, height: 6 })
        .success,
    ).toBe(true);
    expect(
      createZoneSchema.safeParse({ name: 'Теплиця', type: 'GREENHOUSE', width: 25, height: 25 })
        .success,
    ).toBe(false);
  });

  it('requires plant version on update', () => {
    const result = updatePlantSchema.safeParse({ name: 'Томат' });
    expect(result.success).toBe(false);
  });

  it('accepts plant create payload', () => {
    const parsed = createPlantSchema.parse({
      plantTypeId: '11111111-1111-1111-1111-111111111111',
      name: 'Черрі',
    });
    expect(parsed.quantity).toBe(1);
    expect(parsed.status).toBe('PLANNED');
  });
});

describe('pagination util', () => {
  it('encodes and decodes cursors', () => {
    const encoded = encodeCursor({
      createdAt: '2026-01-01T00:00:00.000Z',
      id: '11111111-1111-1111-1111-111111111111',
    });
    expect(decodeCursor(encoded)).toEqual({
      createdAt: '2026-01-01T00:00:00.000Z',
      id: '11111111-1111-1111-1111-111111111111',
    });
  });

  it('takes page with overflow item', () => {
    expect(takePage([1, 2, 3], 2)).toEqual([1, 2]);
  });
});
