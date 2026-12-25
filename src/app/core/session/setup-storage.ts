import { SETUP_TASKS, SetupTask } from './session.models';

const key = (tenantId: string) => `vendora.setupDone.${tenantId}`;

/**
 * The setup tasks this business already finished, remembered in localStorage so the next
 * visit shows them at once and doesn't ask the backend again. A task stays done once it is done,
 * so an old answer is safe. Kept per business.
 */
export function readSavedSetup(tenantId: string | null): Set<SetupTask> {
  if (!tenantId) return new Set();
  try {
    const raw = JSON.parse(localStorage.getItem(key(tenantId)) ?? '[]');
    const tasks = Array.isArray(raw) ? raw : [];
    return new Set(tasks.filter((t): t is SetupTask => SETUP_TASKS.includes(t)));
  } catch {
    return new Set(); // storage blocked or the value is damaged: just check again
  }
}

export function saveSetup(tenantId: string | null, done: ReadonlySet<SetupTask>): void {
  if (!tenantId) return;
  try {
    localStorage.setItem(key(tenantId), JSON.stringify([...done]));
  } catch {
    // storage blocked: the next load checks again
  }
}
