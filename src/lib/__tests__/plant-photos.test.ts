import {
  CATEGORY_FALLBACK_PHOTO,
  PLANT_PHOTO_BY_NAME,
  PLANT_PHOTO_BY_SCIENTIFIC,
  PLANT_PHOTO_COUNT,
  resolvePlantPhoto,
} from '../plant-photos';

describe('plant-photos registry', () => {
  it('contains unified real photos for at least 120 varieties', () => {
    expect(PLANT_PHOTO_COUNT).toBeGreaterThanOrEqual(120);
  });

  it('resolves exact indoor houseplants by Ukrainian name and Latin scientificName', () => {
    const houseplants: Array<[string, string]> = [
      ['Монстера деліціоза', 'Monstera deliciosa'],
      ['Орхідея Фаленопсис', 'Phalaenopsis'],
      ['Алое вера', 'Aloe vera'],
      ['Сансевієрія', 'Dracaena trifasciata'],
      ['Заміокулькас', 'Zamioculcas zamiifolia'],
      ['Спатифілум', 'Spathiphyllum wallisii'],
      ['Фікус лірата', 'Ficus lyrata'],
      ['Лимон кімнатний', 'Citrus limon'],
    ];

    for (const [ukName, sci] of houseplants) {
      expect(PLANT_PHOTO_BY_NAME[ukName.toLowerCase()]).toBeDefined();
      expect(PLANT_PHOTO_BY_SCIENTIFIC[sci.toLowerCase()]).toBeDefined();
      expect(resolvePlantPhoto({ name: ukName })).toBeDefined();
      expect(resolvePlantPhoto({ scientificName: sci })).toBeDefined();
    }
  });

  it('resolves classic garden crops by exact name and scientificName', () => {
    const crops: Array<[string, string]> = [
      ['Аґрус', 'Ribes uva-crispa'],
      ['Помідор', 'Solanum lycopersicum'],
      ['Помідор чері', 'Solanum lycopersicum var. cerasiforme'],
      ['Полуниця', 'Fragaria ananassa'],
      ['Яблуня', 'Malus domestica'],
      ['Гортензія', 'Hydrangea macrophylla'],
    ];

    for (const [ukName, sci] of crops) {
      expect(PLANT_PHOTO_BY_NAME[ukName.toLowerCase()]).toBeDefined();
      expect(PLANT_PHOTO_BY_SCIENTIFIC[sci.toLowerCase()]).toBeDefined();
    }
  });

  it('matches custom user names using fuzzy botanical keywords', () => {
    expect(resolvePlantPhoto({ name: 'Томат Чері Рожевий' })).toBe(
      PLANT_PHOTO_BY_NAME['помідор чері'],
    );
    expect(resolvePlantPhoto({ name: 'Домашня монстера у вітальні' })).toBe(
      PLANT_PHOTO_BY_NAME['монстера деліціоза'],
    );
    expect(resolvePlantPhoto({ name: 'Агрус зелений кущ' })).toBe(
      PLANT_PHOTO_BY_NAME['аґрус'],
    );
  });

  it('falls back to real category photo for completely unknown names', () => {
    expect(resolvePlantPhoto({ name: 'Загадкова рослина X', category: 'FLOWER' })).toBe(
      CATEGORY_FALLBACK_PHOTO.FLOWER,
    );
    expect(resolvePlantPhoto({ name: 'Щось невідоме', category: 'BERRY' })).toBe(
      CATEGORY_FALLBACK_PHOTO.BERRY,
    );
    expect(resolvePlantPhoto({})).toBeDefined();
  });
});

