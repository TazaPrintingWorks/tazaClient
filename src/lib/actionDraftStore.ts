export type ActionDraftKind =
  | "ORDER_CREATE"
  | "ORDER_WORKFLOW"
  | "TICKET_OUTPUT"
  | "TICKET_PAUSE";

export interface ActionDraft<T = Record<string, unknown>> {
  id: string;
  kind: ActionDraftKind;
  title: string;
  route: string;
  suggestionEn: string;
  suggestionAm: string;
  data: T;
  updatedAt: string;
}

const STORAGE_PREFIX = "taza_action_drafts:";
export const ACTION_DRAFTS_EVENT = "taza:action-drafts-changed";

function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}${userId}`;
}

export function listActionDrafts(userId: string | undefined): ActionDraft[] {
  if (!userId || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ActionDraft[]) : [];
  } catch {
    return [];
  }
}

export function loadActionDraft<T = Record<string, unknown>>(
  userId: string | undefined,
  draftId: string,
): ActionDraft<T> | null {
  return (listActionDrafts(userId).find((item) => item.id === draftId) as ActionDraft<T> | undefined) ?? null;
}

export function saveActionDraft<T = Record<string, unknown>>(
  userId: string | undefined,
  draft: Omit<ActionDraft<T>, "updatedAt">,
): void {
  if (!userId || typeof window === "undefined") return;
  try {
    const nextItem: ActionDraft<T> = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    const existing = listActionDrafts(userId).filter((item) => item.id !== draft.id);
    window.localStorage.setItem(storageKey(userId), JSON.stringify([nextItem, ...existing]));
    window.dispatchEvent(new CustomEvent(ACTION_DRAFTS_EVENT));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

export function removeActionDraft(userId: string | undefined, draftId: string): void {
  if (!userId || typeof window === "undefined") return;
  try {
    const next = listActionDrafts(userId).filter((item) => item.id !== draftId);
    window.localStorage.setItem(storageKey(userId), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(ACTION_DRAFTS_EVENT));
  } catch {
    // Ignore storage cleanup errors cleanly.
  }
}
