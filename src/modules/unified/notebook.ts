export interface Note {
  [metadata: string]: unknown;
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  isPinned: boolean;
}
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) ||
    Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}
export function decodeNotes(raw: string | null): Note[] {
  if (raw === null) return [];
  const data: unknown = JSON.parse(raw);
  if (!data || typeof data !== 'object' || !('version' in data) || (data.version !== 1 && data.version !== 2) ||
      !('notes' in data) || !Array.isArray(data.notes)) {
    throw new Error('Unrecognized saved notes.');
  }
  const ids = new Set<string>();
  const notes: Note[] = data.notes.map((value: unknown) => {
    if (!value || typeof value !== 'object') throw new Error('Invalid note.');
    const n = value as Record<string, unknown>;
    if (typeof n.id !== 'string' || !n.id || ids.has(n.id) || typeof n.content !== 'string' ||
        typeof n.createdAt !== 'string' || !Number.isFinite(Date.parse(n.createdAt)) ||
        typeof n.updatedAt !== 'string' || !Number.isFinite(Date.parse(n.updatedAt)) ||
        (n.deletedAt !== undefined && n.deletedAt !== null &&
          (typeof n.deletedAt !== 'string' || !Number.isFinite(Date.parse(n.deletedAt)))) ||
        (n.isPinned !== undefined && typeof n.isPinned !== 'boolean')) {
      throw new Error('Invalid note.');
    }
    ids.add(n.id);
    return { ...n, id: n.id, content: n.content, createdAt: n.createdAt, updatedAt: n.updatedAt,
      deletedAt: (n.deletedAt as string | null | undefined) ?? null, isPinned: (n.isPinned as boolean | undefined) ?? false };
  });
  return sortNotes(notes);
}

