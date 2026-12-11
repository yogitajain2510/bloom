import { CircleCheck, CircleDot, CircleOff, Circle, CirclePause } from 'lucide-react';

export const STATUSES = [
  { id: 'todo', label: 'To do', color: '#A25B68', icon: Circle },
  { id: 'in-progress', label: 'In progress', color: '#E0A040', icon: CircleDot },
  { id: 'on-hold', label: 'On hold', color: '#6F95B8', icon: CirclePause },
  { id: 'blocked', label: 'Blocked', color: '#D95C6A', icon: CircleOff },
  { id: 'done', label: 'Done', color: '#4FAE86', icon: CircleCheck },
];

export const statusMeta = (id) => STATUSES.find((s) => s.id === id) ?? STATUSES[0];

export const isClosed = (status) => status === 'done';

/**
 * Maps any saved status to a current one: the removed "backlog" is now "to do", "cancelled" items count as
 * done, and older tasks only have `done` (planner) or `doing` (kanban).
 */
export function normalizeStatus(status) {
  if (status === 'backlog') return 'todo';
  if (status === 'cancelled') return 'done';
  if (status === 'doing') return 'in-progress';
  return status;
}

export function taskStatus(task) {
  if (task.status) return normalizeStatus(task.status);
  return task.done ? 'done' : 'todo';
}

/** Goals follow their milestones unless the status was picked by hand. */
export function goalStatus(goal, pct) {
  const status = normalizeStatus(goal.status);
  if (pct === 100 && (!status || status === 'in-progress')) return 'done';
  return status ?? 'in-progress';
}

export const stepProgress = (steps = []) => {
  const done = steps.filter((s) => s.done).length;
  return { done, total: steps.length, pct: steps.length ? Math.round((done / steps.length) * 100) : 0 };
};
