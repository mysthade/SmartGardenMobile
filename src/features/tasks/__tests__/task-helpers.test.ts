import {
  formatTaskDueDate,
  isTaskDone,
  isTaskOverdue,
  sortTasks,
} from '@/src/features/tasks/lib/task-helpers';
import type { TaskPriority, TaskStatus } from '@smart-garden/types';

function makeTask(overrides: Partial<{
  id: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}> = {}) {
  return {
    id: overrides.id ?? 't-1',
    status: overrides.status ?? 'TODO',
    priority: overrides.priority ?? 'MEDIUM',
    dueAt: overrides.dueAt ?? null,
    completedAt: overrides.completedAt ?? null,
    createdAt: overrides.createdAt ?? '2026-12-01T08:00:00.000Z',
    updatedAt: overrides.updatedAt ?? '2026-12-01T08:00:00.000Z',
  };
}

describe('isTaskDone', () => {
  it('returns true for DONE status or completedAt timestamp', () => {
    expect(isTaskDone({ status: 'DONE', completedAt: null })).toBe(true);
    expect(isTaskDone({ status: 'TODO', completedAt: '2026-12-20T10:00:00.000Z' })).toBe(true);
  });

  it('returns false for active tasks', () => {
    expect(isTaskDone({ status: 'TODO', completedAt: null })).toBe(false);
    expect(isTaskDone({ status: 'IN_PROGRESS', completedAt: null })).toBe(false);
  });
});

describe('isTaskOverdue', () => {
  const now = new Date(2026, 11, 22, 14, 0, 0); // Dec 22, 2026 14:00 local

  it('detects dates before local start of today', () => {
    const yesterday = new Date(2026, 11, 21, 23, 59, 0).toISOString();
    expect(isTaskOverdue(makeTask({ dueAt: yesterday }), now)).toBe(true);
  });

  it('treats today and future dates as not overdue', () => {
    const todayMorning = new Date(2026, 11, 22, 0, 30, 0).toISOString();
    const tomorrow = new Date(2026, 11, 23, 9, 0, 0).toISOString();
    expect(isTaskOverdue(makeTask({ dueAt: todayMorning }), now)).toBe(false);
    expect(isTaskOverdue(makeTask({ dueAt: tomorrow }), now)).toBe(false);
  });

  it('returns false for completed tasks or invalid/missing dates', () => {
    const yesterday = new Date(2026, 11, 21, 10, 0, 0).toISOString();
    expect(isTaskOverdue(makeTask({ dueAt: yesterday, status: 'DONE' }), now)).toBe(false);
    expect(isTaskOverdue(makeTask({ dueAt: null }), now)).toBe(false);
    expect(isTaskOverdue(makeTask({ dueAt: 'not-a-date' }), now)).toBe(false);
  });
});

describe('formatTaskDueDate', () => {
  it('returns localized string for valid ISO dates', () => {
    const formatted = formatTaskDueDate('2026-12-22T12:00:00.000Z', 'uk-UA');
    expect(formatted).toBeTruthy();
    expect(formatted).toContain('2026');
  });

  it('returns null for missing or invalid dates', () => {
    expect(formatTaskDueDate(null, 'uk-UA')).toBeNull();
    expect(formatTaskDueDate(undefined, 'en-US')).toBeNull();
    expect(formatTaskDueDate('invalid-date', 'uk-UA')).toBeNull();
  });
});

describe('sortTasks', () => {
  it('places incomplete before completed, sorts by dueAt then priority, and does not mutate input', () => {
    const input = [
      makeTask({ id: 'done-old', status: 'DONE', completedAt: '2026-12-10T10:00:00.000Z' }),
      makeTask({ id: 'no-due-low', priority: 'LOW', dueAt: null }),
      makeTask({ id: 'no-due-urgent', priority: 'URGENT', dueAt: null }),
      makeTask({ id: 'due-late', dueAt: '2026-12-30T10:00:00.000Z', priority: 'HIGH' }),
      makeTask({ id: 'due-early', dueAt: '2026-12-20T10:00:00.000Z', priority: 'LOW' }),
      makeTask({ id: 'done-new', status: 'DONE', completedAt: '2026-12-21T10:00:00.000Z' }),
    ];
    const snapshot = input.map((item) => item.id);

    const sorted = sortTasks(input);
    expect(sorted.map((item) => item.id)).toEqual([
      'due-early',
      'due-late',
      'no-due-urgent',
      'no-due-low',
      'done-new',
      'done-old',
    ]);
    // Ensure input was not mutated
    expect(input.map((item) => item.id)).toEqual(snapshot);
  });
});

