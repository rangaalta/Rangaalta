import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { FIELD_LIMITS, TeamMember } from '../types';
import { db, handleFirestoreError, OperationType } from './config';
import { isValidImageSrc } from './products';

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export const STARTER_TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'starter-team-01',
    name: 'Diya Das',
    role: 'Founder & Lead Artist',
    sortOrder: 0,
    active: true,
    source: 'starter',
  },
];

function sortTeamMembers(list: TeamMember[]): TeamMember[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
}

function normalizeTeamMemberDoc(id: string, data: Record<string, unknown>): TeamMember {
  const rawOrder = Number(data.sortOrder);
  const sortOrder = Number.isFinite(rawOrder)
    ? Math.max(0, Math.min(1000, Math.round(rawOrder)))
    : 0;
  const rawPhoto = typeof data.photoUrl === 'string' ? data.photoUrl.trim() : '';

  return {
    id,
    name: clip(typeof data.name === 'string' ? data.name : 'Studio Member', FIELD_LIMITS.teamMemberName),
    role: clip(typeof data.role === 'string' ? data.role : 'Artisan', FIELD_LIMITS.teamMemberRole),
    photoUrl: rawPhoto && isValidImageSrc(rawPhoto) ? rawPhoto : undefined,
    sortOrder,
    active: data.active !== false,
    source: 'firestore',
    createdAt: (data.createdAt as TeamMember['createdAt']) ?? null,
    updatedAt: (data.updatedAt as TeamMember['updatedAt']) ?? null,
  };
}

export async function fetchActiveTeamMembers(): Promise<TeamMember[]> {
  try {
    const q = query(collection(db, 'teamMembers'), where('active', '==', true), limit(24));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return sortTeamMembers(
      snap.docs.map((d) => normalizeTeamMemberDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (error) {
    console.warn('Could not load team members, falling back to starter profile:', error);
    return [];
  }
}

export async function fetchAllTeamMembersAdmin(): Promise<TeamMember[]> {
  try {
    const q = query(collection(db, 'teamMembers'), limit(50));
    const snap = await getDocs(q);
    return sortTeamMembers(
      snap.docs.map((d) => normalizeTeamMemberDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teamMembers');
  }
}

export interface SaveTeamMemberInput {
  id?: string;
  name: string;
  role: string;
  photoUrl?: string;
  sortOrder: number;
  active: boolean;
}

export async function saveTeamMemberAdmin(
  input: SaveTeamMemberInput,
  existing?: TeamMember | null
): Promise<void> {
  const name = clip(input.name, FIELD_LIMITS.teamMemberName);
  const role = clip(input.role, FIELD_LIMITS.teamMemberRole);
  const photoUrl = clip(input.photoUrl, FIELD_LIMITS.teamMemberPhotoUrl);
  const sortOrder = Math.max(0, Math.min(1000, Math.round(Number(input.sortOrder) || 0)));

  if (name.length < 2) {
    throw new Error('Member name must be at least 2 characters.');
  }
  if (role.length < 2) {
    throw new Error('Member role must be at least 2 characters.');
  }
  if (photoUrl && !isValidImageSrc(photoUrl)) {
    throw new Error('Please upload a portrait photo or paste a valid https:// image link.');
  }

  const safeId =
    existing?.id ||
    (input.id && /^[a-zA-Z0-9_\-]{1,128}$/.test(input.id)
      ? input.id
      : `member-${Date.now().toString(36)}`);

  const ref = doc(db, 'teamMembers', safeId);

  try {
    if (existing?.source === 'firestore') {
      await updateDoc(ref, {
        name,
        role,
        photoUrl,
        sortOrder,
        active: Boolean(input.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      const payload: Record<string, unknown> = {
        name,
        role,
        sortOrder,
        active: Boolean(input.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (photoUrl) payload.photoUrl = photoUrl;
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existing?.source === 'firestore' ? OperationType.UPDATE : OperationType.CREATE,
      `teamMembers/${safeId}`
    );
  }
}

export async function swapTeamMemberOrderAdmin(a: TeamMember, b: TeamMember): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'teamMembers', a.id), {
      sortOrder: b.sortOrder,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'teamMembers', b.id), {
      sortOrder: a.sortOrder,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'teamMembers');
  }
}

export async function toggleTeamMemberActiveAdmin(member: TeamMember): Promise<void> {
  try {
    await updateDoc(doc(db, 'teamMembers', member.id), {
      active: !member.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teamMembers/${member.id}`);
  }
}

export async function deleteTeamMemberAdmin(memberId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teamMembers', memberId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teamMembers/${memberId}`);
  }
}

export async function importStarterTeamMemberAdmin(existingIds: Set<string>): Promise<number> {
  const toImport = STARTER_TEAM_MEMBERS.filter((m) => !existingIds.has(m.id));
  if (toImport.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const member of toImport) {
      batch.set(doc(db, 'teamMembers', member.id), {
        name: clip(member.name, FIELD_LIMITS.teamMemberName),
        role: clip(member.role, FIELD_LIMITS.teamMemberRole),
        sortOrder: member.sortOrder,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return toImport.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'teamMembers');
  }
}
