import type { TaskDto, TaskPriority } from '@smart-garden/types';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  URGENT: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

/** Перевіряє, чи завдання виконано (за датою завершення або статусом). */
export function isTaskDone(task: Pick<TaskDto, 'completedAt' | 'status'>): boolean {
  return Boolean(task.completedAt) || task.status === 'DONE';
}

/** Перевіряє, чи невиконане завдання прострочене відносно початку локального дня. */
export function isTaskOverdue(
  task: Pick<TaskDto, 'completedAt' | 'status' | 'dueAt'>,
  now: Date = new Date(),
): boolean {
  if (isTaskDone(task) || !task.dueAt) {
    return false;
  }
  const due = new Date(task.dueAt);
  if (Number.isNaN(due.getTime())) {
    return false;
  }
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return due.getTime() < startOfToday;
}

/** Безпечно форматує дату виконання завдання або повертає null для невалідної дати. */
export function formatTaskDueDate(
  dueAt: string | null | undefined,
  locale: string,
): string | null {
  if (!dueAt) {
    return null;
  }
  const date = new Date(dueAt);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toLocaleDateString(locale);
}

function parseTimestamp(value: string | null | undefined): number | null {
  if (!value) {
    return null;
  }
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Сортує копію масиву завдань без мутації оригіналу:
 * 1. Невиконані перед виконаними.
 * 2. Серед невиконаних: із валідним dueAt перед завданнями без дати (спочатку найраніший дедлайн);
 *    при рівності — за пріоритетом (URGENT -> LOW), далі новіші createdAt.
 * 3. Серед виконаних: спочатку нещодавно завершені (completedAt ?? updatedAt).
 */
export function sortTasks<
  T extends Pick<TaskDto, 'status' | 'completedAt' | 'dueAt' | 'priority' | 'createdAt' | 'updatedAt'>,
>(tasks: readonly T[]): T[] {
  return [...tasks].sort((a, b) => {
    const aDone = isTaskDone(a);
    const bDone = isTaskDone(b);
    if (aDone !== bDone) {
      return aDone ? 1 : -1;
    }

    if (aDone && bDone) {
      const aTime = parseTimestamp(a.completedAt) ?? parseTimestamp(a.updatedAt) ?? 0;
      const bTime = parseTimestamp(b.completedAt) ?? parseTimestamp(b.updatedAt) ?? 0;
      return bTime - aTime;
    }

    const aDue = parseTimestamp(a.dueAt);
    const bDue = parseTimestamp(b.dueAt);
    if (aDue !== null && bDue !== null && aDue !== bDue) {
      return aDue - bDue;
    }
    if (aDue !== null && bDue === null) {
      return -1;
    }
    if (aDue === null && bDue !== null) {
      return 1;
    }

    const aPrio = PRIORITY_RANK[a.priority] ?? 0;
    const bPrio = PRIORITY_RANK[b.priority] ?? 0;
    if (aPrio !== bPrio) {
      return bPrio - aPrio;
    }

    const aCreated = parseTimestamp(a.createdAt) ?? 0;
    const bCreated = parseTimestamp(b.createdAt) ?? 0;
    return bCreated - aCreated;
  });
}

