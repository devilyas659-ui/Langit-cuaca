import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'devaindraa29@gmail.com';

export interface AppConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  announcementEnabled: boolean;
  announcementText: string;
  allowNewSignups: boolean;
  updatedBy?: string;
  updatedAtMs?: number;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  maintenanceMode: true,
  maintenanceMessage:
    'Aplikasi Langit sementara dalam mode standby / off untuk perbaikan dan penyempurnaan server. Rilis resmi dijadwalkan pada 27 Desember 2026.',
  announcementEnabled: false,
  announcementText: '',
  allowNewSignups: true,
};

export interface AdminUserRecord {
  uid: string;
  displayName: string;
  selectedCityId: string;
  isBlocked: boolean;
  lastSeenMs: number | null;
  updatedAtMs: number | null;
  createdAtMs: number | null;
}

export interface DelegatedAdminRecord {
  uid: string;
  label: string;
  addedBy: string;
  createdAtMs: number | null;
}

export type UsageLogAction =
  | 'login'
  | 'admin_config'
  | 'admin_block'
  | 'admin_unblock'
  | 'admin_announcement'
  | 'admin_role';

export interface UsageLogRecord {
  id: string;
  actorId: string;
  actorName: string;
  action: UsageLogAction;
  detail: string;
  createdAtMs: number | null;
}

function toMillis(value: unknown): number | null {
  if (!value || typeof value !== 'object') return null;
  const ts = value as { toMillis?: () => number; seconds?: number };
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return null;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
}

/**
 * Check whether the currently authenticated Firebase user has admin privileges
 * (mirrors Firestore rules: verified bootstrapped owner email or /admins/{uid} entry).
 */
export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if ((user.email ?? '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/**
 * Subscribe once to global non-PII app usage controls (/appConfig/global).
 */
export function subscribeAppConfig(
  onUpdate: (config: AppConfig, existsRemote: boolean) => void
): Unsubscribe {
  const ref = doc(db, 'appConfig', 'global');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(DEFAULT_APP_CONFIG, false);
        return;
      }
      const d = snap.data();
      onUpdate(
        {
          maintenanceMode:
            typeof d.maintenanceMode === 'boolean'
              ? d.maintenanceMode
              : DEFAULT_APP_CONFIG.maintenanceMode,
          maintenanceMessage:
            typeof d.maintenanceMessage === 'string' && d.maintenanceMessage.trim()
              ? d.maintenanceMessage
              : DEFAULT_APP_CONFIG.maintenanceMessage,
          announcementEnabled: Boolean(d.announcementEnabled),
          announcementText:
            typeof d.announcementText === 'string' ? d.announcementText : '',
          allowNewSignups:
            typeof d.allowNewSignups === 'boolean' ? d.allowNewSignups : true,
          updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : undefined,
          updatedAtMs: toMillis(d.updatedAt) ?? undefined,
        },
        true
      );
    },
    () => {
      onUpdate(DEFAULT_APP_CONFIG, false);
    }
  );
}

export async function logUsageEvent(
  actor: User,
  action: UsageLogAction,
  detail: string
): Promise<void> {
  const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const path = `usageLogs/${id}`;
  try {
    await setDoc(doc(db, 'usageLogs', id), {
      actorId: actor.uid,
      actorName: (actor.displayName || 'Pengguna Langit').slice(0, 100),
      action,
      detail: detail.slice(0, 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveAppConfig(
  adminUser: User,
  next: Omit<AppConfig, 'updatedBy' | 'updatedAtMs'>,
  logAction: UsageLogAction = 'admin_config',
  logDetail = 'Memperbarui kontrol penggunaan aplikasi'
): Promise<void> {
  const path = 'appConfig/global';
  try {
    await setDoc(doc(db, 'appConfig', 'global'), {
      maintenanceMode: Boolean(next.maintenanceMode),
      maintenanceMessage: next.maintenanceMessage.trim().slice(0, 240),
      announcementEnabled: Boolean(next.announcementEnabled),
      announcementText: next.announcementText.trim().slice(0, 240),
      allowNewSignups: Boolean(next.allowNewSignups),
      updatedBy: adminUser.uid,
      updatedAt: serverTimestamp(),
    });
    await logUsageEvent(adminUser, logAction, logDetail).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminUsers(): Promise<AdminUserRecord[]> {
  try {
    const q = query(
      collection(db, 'users'),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        displayName: String(data.displayName ?? 'Pengguna Langit'),
        selectedCityId: String(data.selectedCityId ?? '-'),
        isBlocked: Boolean(data.isBlocked),
        lastSeenMs: toMillis(data.lastSeenAt),
        updatedAtMs: toMillis(data.updatedAt),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function setUserBlockedStatus(
  adminUser: User,
  targetUid: string,
  targetName: string,
  blocked: boolean
): Promise<void> {
  const safeUid = sanitizeId(targetUid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      isBlocked: Boolean(blocked),
      updatedAt: serverTimestamp(),
    });
    await logUsageEvent(
      adminUser,
      blocked ? 'admin_block' : 'admin_unblock',
      `${blocked ? 'Memblokir' : 'Mengaktifkan'} akses: ${targetName.slice(0, 80)}`
    ).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUsageLogs(): Promise<UsageLogRecord[]> {
  try {
    const q = query(
      collection(db, 'usageLogs'),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        actorId: String(data.actorId ?? ''),
        actorName: String(data.actorName ?? 'Pengguna'),
        action: (data.action as UsageLogAction) ?? 'login',
        detail: String(data.detail ?? ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'usageLogs');
  }
}

export async function fetchDelegatedAdmins(): Promise<DelegatedAdminRecord[]> {
  try {
    const q = query(collection(db, 'admins'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        label: String(data.label ?? 'Admin'),
        addedBy: String(data.addedBy ?? ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function addDelegatedAdmin(
  adminUser: User,
  uidInput: string,
  labelInput: string
): Promise<void> {
  const safeUid = sanitizeId(uidInput);
  if (!safeUid || safeUid.length < 4) {
    throw new Error('UID Firebase tidak valid.');
  }
  const safeLabel = labelInput.trim().slice(0, 100) || 'Admin';
  const path = `admins/${safeUid}`;
  try {
    await setDoc(doc(db, 'admins', safeUid), {
      uid: safeUid,
      label: safeLabel,
      addedBy: adminUser.uid,
      createdAt: serverTimestamp(),
    });
    await logUsageEvent(
      adminUser,
      'admin_role',
      `Menambahkan admin baru: ${safeLabel}`
    ).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeDelegatedAdmin(
  adminUser: User,
  targetUid: string,
  label: string
): Promise<void> {
  const safeUid = sanitizeId(targetUid);
  const path = `admins/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'admins', safeUid));
    await logUsageEvent(
      adminUser,
      'admin_role',
      `Menghapus akses admin: ${label.slice(0, 80)}`
    ).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
