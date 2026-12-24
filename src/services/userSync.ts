import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { AlarmItem, CityLocation, ClockSettings } from '../types/weather';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `item-${Date.now()}`;
}

export interface HydratedUserData {
  selectedCityId?: string;
  clockSettings?: Partial<ClockSettings>;
  cities?: CityLocation[];
  alarms?: AlarmItem[];
  isBlocked?: boolean;
  isNewUser?: boolean;
  signupClosed?: boolean;
}

export async function ensureUserProfile(
  user: User,
  defaults: {
    selectedCityId: string;
    clockSettings: ClockSettings;
    allowNewSignups?: boolean;
    isAdmin?: boolean;
  }
): Promise<HydratedUserData> {
  const profilePath = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);

  let existingData: Record<string, unknown> | null = null;
  let isNewUser = false;
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      existingData = snap.data() as Record<string, unknown>;
      // Record lightweight sign-in presence timestamp
      if (!Boolean(existingData.isBlocked)) {
        await updateDoc(profileRef, {
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    } else {
      if (defaults.allowNewSignups === false && !defaults.isAdmin) {
        return { signupClosed: true };
      }
      isNewUser = true;
      await setDoc(profileRef, {
        ownerId: user.uid,
        displayName: (user.displayName || 'Pengguna Langit').slice(0, 100),
        selectedCityId: sanitizeId(defaults.selectedCityId),
        clockFont: defaults.clockSettings.font,
        clockTint: defaults.clockSettings.tint,
        clockGlass: defaults.clockSettings.glass,
        use24Hour: defaults.clockSettings.use24Hour,
        showSeconds: defaults.clockSettings.showSeconds,
        useCityTimezone: defaults.clockSettings.useCityTimezone,
        nightRedMode: defaults.clockSettings.nightRedMode,
        standByFace: defaults.clockSettings.standByFace ?? 'digital',
        standByBrightness: Math.min(
          100,
          Math.max(35, Math.round(defaults.clockSettings.standByBrightness ?? 100))
        ),
        isBlocked: false,
        lastSeenAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  if (Boolean(existingData?.isBlocked) && !defaults.isAdmin) {
    return { isBlocked: true };
  }

  let cities: CityLocation[] | undefined;
  let alarms: AlarmItem[] | undefined;

  try {
    const citiesQ = query(
      collection(db, 'users', user.uid, 'cities'),
      where('ownerId', '==', user.uid),
      limit(20)
    );
    const citiesSnap = await getDocs(citiesQ);
    if (!citiesSnap.empty) {
      cities = citiesSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          region: data.region ? String(data.region) : undefined,
          country: String(data.country ?? ''),
          latitude: Number(data.latitude ?? 0),
          longitude: Number(data.longitude ?? 0),
          timezone: String(data.timezone ?? 'Asia/Jakarta'),
        };
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/cities`);
  }

  try {
    const alarmsQ = query(
      collection(db, 'users', user.uid, 'alarms'),
      where('ownerId', '==', user.uid),
      limit(30)
    );
    const alarmsSnap = await getDocs(alarmsQ);
    if (!alarmsSnap.empty) {
      alarms = alarmsSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          time: String(data.time ?? '06:00'),
          label: String(data.label ?? 'Alarm'),
          enabled: Boolean(data.enabled),
        };
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/alarms`);
  }

  const hydratedSettings: Partial<ClockSettings> | undefined = existingData
    ? {
        font: (existingData.clockFont as ClockSettings['font']) ?? undefined,
        tint: (existingData.clockTint as ClockSettings['tint']) ?? undefined,
        glass: (existingData.clockGlass as ClockSettings['glass']) ?? undefined,
        use24Hour:
          typeof existingData.use24Hour === 'boolean'
            ? existingData.use24Hour
            : undefined,
        showSeconds:
          typeof existingData.showSeconds === 'boolean'
            ? existingData.showSeconds
            : undefined,
        useCityTimezone:
          typeof existingData.useCityTimezone === 'boolean'
            ? existingData.useCityTimezone
            : undefined,
        nightRedMode:
          typeof existingData.nightRedMode === 'boolean'
            ? existingData.nightRedMode
            : undefined,
        standByFace:
          (existingData.standByFace as ClockSettings['standByFace']) ?? undefined,
        standByBrightness:
          typeof existingData.standByBrightness === 'number'
            ? existingData.standByBrightness
            : undefined,
      }
    : undefined;

  return {
    selectedCityId:
      typeof existingData?.selectedCityId === 'string'
        ? existingData.selectedCityId
        : undefined,
    clockSettings: hydratedSettings,
    cities,
    alarms,
    isBlocked: Boolean(existingData?.isBlocked),
    isNewUser,
  };
}

export async function saveUserPreferences(
  uid: string,
  selectedCityId: string,
  clockSettings: ClockSettings
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      selectedCityId: sanitizeId(selectedCityId),
      clockFont: clockSettings.font,
      clockTint: clockSettings.tint,
      clockGlass: clockSettings.glass,
      use24Hour: clockSettings.use24Hour,
      showSeconds: clockSettings.showSeconds,
      useCityTimezone: clockSettings.useCityTimezone,
      nightRedMode: clockSettings.nightRedMode,
      standByFace: clockSettings.standByFace ?? 'digital',
      standByBrightness: Math.min(
        100,
        Math.max(35, Math.round(clockSettings.standByBrightness ?? 100))
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserCity(uid: string, city: CityLocation): Promise<void> {
  const cityId = sanitizeId(city.id);
  const path = `users/${uid}/cities/${cityId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'cities', cityId), {
      ownerId: uid,
      name: city.name.slice(0, 100),
      ...(city.region ? { region: city.region.slice(0, 100) } : {}),
      country: city.country.slice(0, 100),
      latitude: Math.max(-90, Math.min(90, city.latitude)),
      longitude: Math.max(-180, Math.min(180, city.longitude)),
      timezone: city.timezone.slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserCity(uid: string, cityId: string): Promise<void> {
  const safeId = sanitizeId(cityId);
  const path = `users/${uid}/cities/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'cities', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveUserAlarm(uid: string, alarm: AlarmItem): Promise<void> {
  const alarmId = sanitizeId(alarm.id);
  const path = `users/${uid}/alarms/${alarmId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'alarms', alarmId), {
      ownerId: uid,
      time: /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(alarm.time)
        ? alarm.time
        : '06:00',
      label: (alarm.label || 'Alarm').slice(0, 80),
      enabled: Boolean(alarm.enabled),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleUserAlarmRemote(
  uid: string,
  alarm: AlarmItem
): Promise<void> {
  const alarmId = sanitizeId(alarm.id);
  const path = `users/${uid}/alarms/${alarmId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'alarms', alarmId), {
      enabled: Boolean(alarm.enabled),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserAlarmRemote(
  uid: string,
  alarmId: string
): Promise<void> {
  const safeId = sanitizeId(alarmId);
  const path = `users/${uid}/alarms/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'alarms', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
