import type { AnalyticsSummaryDto } from '@smart-garden/types';
import { translate, type TranslationKey } from '@/src/i18n';

export type BreakdownRow = {
  key: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
};

export type MonthlyBarPoint = {
  period: string;
  label: string;
  kg: number;
};

export type ProductivityInsight = {
  tone: 'ok' | 'warn' | 'info';
  title: string;
  message: string;
};

const CARE_META: Record<string, { labelKey: TranslationKey; color: string }> = {
  WATERING: { labelKey: 'analytics.care.WATERING', color: '#2980B9' },
  FERTILIZING: { labelKey: 'analytics.care.FERTILIZING', color: '#8E44AD' },
  PRUNING: { labelKey: 'analytics.care.PRUNING', color: '#16A085' },
  PEST_TREATMENT: { labelKey: 'analytics.care.PEST_TREATMENT', color: '#D35400' },
  SOIL_TREATMENT: { labelKey: 'analytics.care.SOIL_TREATMENT', color: '#7F8C8D' },
  TRANSPLANTING: { labelKey: 'analytics.care.TRANSPLANTING', color: '#27AE60' },
  TYING: { labelKey: 'analytics.care.TYING', color: '#E67E22' },
  OTHER: { labelKey: 'analytics.care.OTHER', color: '#5D6D7E' },
};

const STATUS_META: Record<string, { labelKey: TranslationKey; color: string }> = {
  GROWING: { labelKey: 'analytics.status.GROWING', color: '#27AE60' },
  FLOWERING: { labelKey: 'analytics.status.FLOWERING', color: '#9B59B6' },
  FRUITING: { labelKey: 'analytics.status.FRUITING', color: '#E67E22' },
  HARVESTING: { labelKey: 'analytics.status.HARVESTING', color: '#D35400' },
  PLANTED: { labelKey: 'analytics.status.PLANTED', color: '#2980B9' },
  PLANNED: { labelKey: 'analytics.status.PLANNED', color: '#7F8C8D' },
  FINISHED: { labelKey: 'analytics.status.FINISHED', color: '#95A5A6' },
  HAS_PROBLEM: { labelKey: 'analytics.status.HAS_PROBLEM', color: '#C0392B' },
};

const MONTH_KEYS: TranslationKey[] = [
  'analytics.month.1',
  'analytics.month.2',
  'analytics.month.3',
  'analytics.month.4',
  'analytics.month.5',
  'analytics.month.6',
  'analytics.month.7',
  'analytics.month.8',
  'analytics.month.9',
  'analytics.month.10',
  'analytics.month.11',
  'analytics.month.12',
];

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function formatMonthShort(period: string): string {
  const parts = period.split('-');
  if (parts.length < 2) return period;
  const monthIdx = Number(parts[1]) - 1;
  const key = MONTH_KEYS[monthIdx];
  return key ? translate(key) : period;
}

export function computeHarvestMetrics(summary: AnalyticsSummaryDto | undefined, year: number) {
  if (!summary) {
    return {
      seasonMassKg: 0,
      totalMassKg: 0,
      seasonPieces: 0,
      seasonLiters: 0,
      yieldKgPerSqM: null as number | null,
      monthlyMassSeries: [] as MonthlyBarPoint[],
    };
  }

  const yearPrefix = `${year}-`;
  let seasonGrams = 0;
  let totalGrams = 0;

  for (const point of summary.harvestByMassGrams) {
    const val = Number(point.total) || 0;
    totalGrams += val;
    if (point.period.startsWith(yearPrefix)) {
      seasonGrams += val;
    }
  }

  let seasonPieces = 0;
  for (const point of summary.harvestByPieces) {
    if (point.period.startsWith(yearPrefix)) {
      seasonPieces += Number(point.total) || 0;
    }
  }

  let seasonLiters = 0;
  for (const point of summary.harvestByLiters) {
    if (point.period.startsWith(yearPrefix)) {
      seasonLiters += Number(point.total) || 0;
    }
  }

  const seasonMassKg = round1(seasonGrams / 1000);
  const totalMassKg = round1(totalGrams / 1000);
  const yieldKgPerSqM =
    summary.totalAreaSqM > 0 && seasonMassKg > 0
      ? round2(seasonMassKg / summary.totalAreaSqM)
      : null;

  const monthlyMassSeries = summary.harvestByMassGrams
    .slice(-6)
    .map((point) => ({
      period: point.period,
      label: formatMonthShort(point.period),
      kg: round2((Number(point.total) || 0) / 1000),
    }));

  return {
    seasonMassKg,
    totalMassKg,
    seasonPieces: round1(seasonPieces),
    seasonLiters: round1(seasonLiters),
    yieldKgPerSqM,
    monthlyMassSeries,
  };
}

export function computeCareBreakdown(careByType: Array<{ type: string; count: number }>): BreakdownRow[] {
  const total = careByType.reduce((acc, item) => acc + item.count, 0);
  if (total <= 0) return [];
  return [...careByType]
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item) => {
      const meta = CARE_META[item.type];
      return {
        key: item.type,
        label: meta ? translate(meta.labelKey) : item.type,
        count: item.count,
        percentage: Math.round((item.count / total) * 100),
        color: meta?.color ?? '#5D6D7E',
      };
    });
}

export function computeStatusBreakdown(plantsByStatus: Array<{ status: string; count: number }>): BreakdownRow[] {
  const total = plantsByStatus.reduce((acc, item) => acc + item.count, 0);
  if (total <= 0) return [];
  return [...plantsByStatus]
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item) => {
      const meta = STATUS_META[item.status];
      return {
        key: item.status,
        label: meta ? translate(meta.labelKey) : item.status,
        count: item.count,
        percentage: Math.round((item.count / total) * 100),
        color: meta?.color ?? '#7F8C8D',
      };
    });
}

export function computeTaskCompletionRate(summary: AnalyticsSummaryDto | undefined): number | null {
  if (!summary) return null;
  const total = summary.completedTasksCount + summary.openTasksCount;
  if (total <= 0) return null;
  return Math.round((summary.completedTasksCount / total) * 100);
}

export function buildProductivityInsights(
  summary: AnalyticsSummaryDto | undefined,
  seasonMassKg: number,
  yieldKgPerSqM: number | null,
): ProductivityInsight[] {
  if (!summary) return [];
  const insights: ProductivityInsight[] = [];

  if (summary.overdueTasksCount > 0) {
    insights.push({
      tone: 'warn',
      title: translate('analytics.insight.overdueTitle', { count: summary.overdueTasksCount }),
      message: translate('analytics.insight.overdueMsg'),
    });
  }

  if (summary.openProblemsCount > 0) {
    insights.push({
      tone: 'warn',
      title: translate('analytics.insight.problemsTitle', { count: summary.openProblemsCount }),
      message: translate('analytics.insight.problemsMsg'),
    });
  }

  if (summary.plantsCount > 0 && summary.careLast30DaysCount === 0) {
    insights.push({
      tone: 'info',
      title: translate('analytics.insight.noCareTitle'),
      message: translate('analytics.insight.noCareMsg'),
    });
  }

  if (seasonMassKg > 0) {
    const densityPart =
      yieldKgPerSqM !== null
        ? translate('analytics.insight.yieldDensity', { yield: yieldKgPerSqM })
        : '';
    insights.push({
      tone: 'ok',
      title: translate('analytics.insight.yieldTitle', { mass: seasonMassKg }),
      message: translate('analytics.insight.yieldMsg', {
        mass: seasonMassKg,
        density: densityPart,
        plants: summary.plantsCount,
      }),
    });
  }

  if (insights.length === 0) {
    const rate = computeTaskCompletionRate(summary);
    insights.push({
      tone: 'ok',
      title: translate('analytics.insight.stableTitle'),
      message:
        rate !== null
          ? translate('analytics.insight.stableRateMsg', {
              rate,
              care: summary.careLast30DaysCount,
            })
          : translate('analytics.insight.stableNoRateMsg', {
              plants: summary.plantsCount,
              zones: summary.zonesCount,
            }),
    });
  }

  return insights;
}
