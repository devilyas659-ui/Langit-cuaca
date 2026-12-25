import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AlarmClock,
  CalendarDays,
  Clock,
  CloudRain,
  CloudSun,
  Link2,
  Loader2,
  LogOut,
  MapPin,
  Maximize2,
  Megaphone,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AlarmItem,
  AppTab,
  CityLocation,
  ClockSettings,
  TravelMode,
  WeatherDataset,
} from './types/weather';
import {
  computeRainCountdown,
  fetchWeatherForCity,
  PRESET_CITIES,
  reverseGeocodeName,
} from './services/weatherApi';
import {
  formatCityTime,
  formatClockParts,
  getCityHour24,
  resolveSkyTheme,
} from './utils/weatherCodes';
import { playGentleChime } from './utils/chime';
import { auth } from './lib/firebase';
import {
  deleteUserAlarmRemote,
  deleteUserCity,
  ensureUserProfile,
  saveUserAlarm,
  saveUserCity,
  saveUserPreferences,
  toggleUserAlarmRemote,
} from './services/userSync';
import {
  checkIsAdminUser,
  DEFAULT_APP_CONFIG,
  logUsageEvent,
  subscribeAppConfig,
  type AppConfig,
} from './services/adminService';
import { useNow } from './hooks/useNow';
import { AtmosphericSky } from './components/AtmosphericSky';
import { WeatherOverview } from './components/WeatherOverview';
import { RainDetailView } from './components/RainDetailView';
import { RadarView } from './components/RadarView';
import { Outlook2027View } from './components/Outlook2027View';
import { NataruTravelView } from './components/NataruTravelView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { ClockWidgetStudio } from './components/ClockWidgetStudio';
import { CityPickerModal } from './components/CityPickerModal';
import { StandByModeModal } from './components/StandByModeModal';
import { SplashLoader } from './components/SplashLoader';
import { LoginScreen } from './components/LoginScreen';
import { ShareModal } from './components/ShareModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  MaintenanceScreen,
  RELEASE_DATE_ISO,
} from './components/MaintenanceScreen';

// Set false to open immediately before 27 Desember 2026.
const MAINTENANCE_MODE = true;
const RELEASE_EPOCH_MS = Date.parse(RELEASE_DATE_ISO);

const STORAGE_CITIES_KEY = 'langit_saved_cities_v1';
const STORAGE_SELECTED_KEY = 'langit_selected_city_v1';
const STORAGE_CLOCK_KEY = 'langit_clock_settings_v1';
const STORAGE_ALARMS_KEY = 'langit_alarms_v1';
const STORAGE_TRAVEL_MODE_KEY = 'langit_travel_mode_v1';

const DEFAULT_CLOCK_SETTINGS: ClockSettings = {
  font: 'modern',
  tint: 'ice',
  glass: 'frosted',
  use24Hour: true,
  showSeconds: true,
  useCityTimezone: true,
  nightRedMode: false,
  standByFace: 'digital',
  standByBrightness: 100,
};

function loadAlarms(): AlarmItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_ALARMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadSavedCities(): CityLocation[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_CITIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return PRESET_CITIES.slice(0, 4);
}

function loadClockSettings(): ClockSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_CLOCK_KEY);
    if (raw) {
      return { ...DEFAULT_CLOCK_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_CLOCK_SETTINGS;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof CloudSun }[] = [
  { id: 'weather', label: 'Cuaca', icon: CloudSun },
  { id: 'rain', label: 'Hujan', icon: CloudRain },
  { id: 'radar', label: 'Radar', icon: Radar },
  { id: 'outlook2027', label: '2027', icon: CalendarDays },
  { id: 'widgets', label: 'Widget', icon: Clock },
];

export default function App() {
  const nowEpochMs = useNow();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [guestMode, setGuestMode] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminReady, setAdminReady] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [adminLoginMode, setAdminLoginMode] = useState(false);
  const [appConfig, setAppConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG);
  const [hasRemoteConfig, setHasRemoteConfig] = useState(false);
  const [dismissedAnnouncement, setDismissedAnnouncement] = useState<string>('');
  const [bootSplashDone, setBootSplashDone] = useState(false);
  const [ownerPreview, setOwnerPreview] = useState(false);
  const cloudHydratedRef = useRef(false);
  const loggedLoginForUidRef = useRef<string | null>(null);

  const [savedCities, setSavedCities] = useState<CityLocation[]>(loadSavedCities);
  const [selectedCityId, setSelectedCityId] = useState<string>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromUrl = params.get('kota');
      if (fromUrl) {
        const found = PRESET_CITIES.find((c) => c.id === fromUrl);
        if (found) return found.id;
      }
      const saved = window.localStorage.getItem(STORAGE_SELECTED_KEY);
      if (saved) return saved;
    } catch {
      // ignore
    }
    return loadSavedCities()[0]?.id ?? 'jakarta';
  });

  const [activeTab, setActiveTab] = useState<AppTab>('weather');
  const [clockSettings, setClockSettings] = useState<ClockSettings>(loadClockSettings);
  const [weather, setWeather] = useState<WeatherDataset | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [standByOpen, setStandByOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState<string | null>(null);
  const [alarms, setAlarms] = useState<AlarmItem[]>(loadAlarms);
  const [travelMode, setTravelMode] = useState<TravelMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_TRAVEL_MODE_KEY) as TravelMode | null;
      if (saved && ['mobil', 'motor', 'kereta', 'pesawat', 'kapal'].includes(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'mobil';
  });
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const [lastTriggeredKey, setLastTriggeredKey] = useState<string>('');

  const selectedCity = useMemo(
    () =>
      savedCities.find((c) => c.id === selectedCityId) ??
      savedCities[0] ??
      PRESET_CITIES[0],
    [savedCities, selectedCityId]
  );

  // Persist user preferences
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CITIES_KEY, JSON.stringify(savedCities));
    } catch {
      // ignore
    }
  }, [savedCities]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_SELECTED_KEY, selectedCity.id);
    } catch {
      // ignore
    }
  }, [selectedCity.id]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_CLOCK_KEY, JSON.stringify(clockSettings));
    } catch {
      // ignore
    }
  }, [clockSettings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_ALARMS_KEY, JSON.stringify(alarms));
    } catch {
      // ignore
    }
  }, [alarms]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_TRAVEL_MODE_KEY, travelMode);
    } catch {
      // ignore
    }
  }, [travelMode]);

  // Smooth animated boot splash (~1.2s) for lively entrance
  useEffect(() => {
    const t = window.setTimeout(() => setBootSplashDone(true), 1200);
    return () => window.clearTimeout(t);
  }, []);

  // Subscribe to global non-PII app usage controls (/appConfig/global)
  useEffect(() => {
    const unsub = subscribeAppConfig((cfg, existsRemote) => {
      setAppConfig(cfg);
      setHasRemoteConfig(existsRemote);
    });
    return unsub;
  }, []);

  // Firebase Auth readiness gate + RBAC admin verification
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setIsAdmin(false);
        setIsBlocked(false);
        setAdminReady(true);
        cloudHydratedRef.current = false;
        loggedLoginForUidRef.current = null;
        setAuthReady(true);
        return;
      }
      setAdminReady(false);
      const adminFlag = await checkIsAdminUser(fbUser);
      setIsAdmin(adminFlag);
      setAdminReady(true);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Hydrate cloud preferences, cities, alarms, block status, and login log
  useEffect(() => {
    if (!authReady || !adminReady || !user) return;
    let cancelled = false;
    ensureUserProfile(user, {
      selectedCityId: selectedCity.id,
      clockSettings,
      allowNewSignups: hasRemoteConfig ? appConfig.allowNewSignups : true,
      isAdmin,
    })
      .then((hydrated) => {
        if (cancelled) return;
        if (hydrated.signupClosed) {
          setAuthNotice('Pendaftaran pengguna baru sedang ditutup sementara oleh admin.');
          signOut(auth).catch(() => {});
          return;
        }
        if (hydrated.isBlocked) {
          setIsBlocked(true);
          cloudHydratedRef.current = true;
          return;
        }
        setIsBlocked(false);
        setAuthNotice(null);
        if (hydrated.cities && hydrated.cities.length > 0) {
          setSavedCities(hydrated.cities);
        }
        if (hydrated.alarms) {
          setAlarms(hydrated.alarms);
        }
        if (hydrated.selectedCityId) {
          setSelectedCityId(hydrated.selectedCityId);
        }
        if (hydrated.clockSettings) {
          setClockSettings((prev) => ({
            ...prev,
            ...Object.fromEntries(
              Object.entries(hydrated.clockSettings ?? {}).filter(([, v]) => v !== undefined)
            ),
          }));
        }
        cloudHydratedRef.current = true;
        if (loggedLoginForUidRef.current !== user.uid) {
          loggedLoginForUidRef.current = user.uid;
          logUsageEvent(
            user,
            'login',
            `${isAdmin ? 'Admin masuk' : hydrated.isNewUser ? 'Pengguna baru masuk' : 'Pengguna masuk'} (${selectedCity.name})`
          ).catch(() => {});
        }
      })
      .catch(() => {
        cloudHydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, adminReady, user?.uid, isAdmin, hasRemoteConfig, appConfig.allowNewSignups]);

  // Debounced sync of user preferences (clock settings + selected city) to Firestore
  useEffect(() => {
    if (!user || !cloudHydratedRef.current || isBlocked) return;
    const t = window.setTimeout(() => {
      saveUserPreferences(user.uid, selectedCity.id, clockSettings).catch(() => {});
    }, 1000);
    return () => window.clearTimeout(t);
  }, [user, isBlocked, selectedCity.id, clockSettings]);

  // Global alarm checker against live auto-synced clock
  useEffect(() => {
    if (alarms.length === 0) return;
    const tz =
      clockSettings.useCityTimezone && weather
        ? weather.timezone
        : Intl.DateTimeFormat().resolvedOptions().timeZone;
    const cp = formatClockParts(nowEpochMs, tz, true);
    const hhmm = `${cp.hour}:${cp.minute}`;
    const triggerKey = `${hhmm}-${new Date(nowEpochMs).toDateString()}`;
    if (lastTriggeredKey === triggerKey || cp.second !== '00') return;

    const match = alarms.find((a) => a.enabled && a.time === hhmm);
    if (match) {
      setLastTriggeredKey(triggerKey);
      setRingingAlarm(match);
      playGentleChime(4);
    }
  }, [nowEpochMs, alarms, clockSettings.useCityTimezone, weather, lastTriggeredKey]);

  const loadWeather = useCallback(async (city: CityLocation) => {
    setLoading(true);
    setError(null);
    try {
      const dataset = await fetchWeatherForCity(city);
      setWeather(dataset);
      // Sync timezone if Open-Meteo refined it
      if (dataset.timezone && dataset.timezone !== city.timezone) {
        setSavedCities((prev) =>
          prev.map((c) => (c.id === city.id ? { ...c, timezone: dataset.timezone } : c))
        );
      }
    } catch {
      setError('Gagal mengambil data cuaca terbaru. Pastikan koneksi internet aktif.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Auto-refresh weather every 2 minutes AND immediately on tab wake / reconnect
  useEffect(() => {
    loadWeather(selectedCity);
    const intervalId = window.setInterval(() => {
      loadWeather(selectedCity);
    }, 2 * 60 * 1000);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadWeather(selectedCity);
      }
    };
    const onOnline = () => loadWeather(selectedCity);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [selectedCity.id, selectedCity.latitude, selectedCity.longitude, loadWeather]);

  const countdown = useMemo(() => {
    if (!weather) return null;
    return computeRainCountdown(weather, nowEpochMs, clockSettings.use24Hour);
  }, [weather, nowEpochMs, clockSettings.use24Hour]);

  const skyTheme = useMemo(() => {
    if (!weather) return 'clear-night';
    const hour = getCityHour24(nowEpochMs, weather.timezone);
    return resolveSkyTheme(weather.current.weatherCode, weather.current.isDay, hour);
  }, [weather, nowEpochMs]);

  const handleAddCity = (city: CityLocation) => {
    setSavedCities((prev) => {
      if (prev.some((c) => c.id === city.id)) return prev;
      return [city, ...prev].slice(0, 12);
    });
    if (user && cloudHydratedRef.current) {
      saveUserCity(user.uid, city).catch(() => {});
    }
  };

  const handleRemoveCity = (id: string) => {
    setSavedCities((prev) => {
      const next = prev.filter((c) => c.id !== id);
      if (next.length === 0) return prev;
      if (selectedCityId === id) setSelectedCityId(next[0].id);
      return next;
    });
    if (user && cloudHydratedRef.current) {
      deleteUserCity(user.uid, id).catch(() => {});
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setLocateError('Peramban ini tidak mendukung geolokasi.');
      return;
    }
    setLocating(true);
    setLocateError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        const place = await reverseGeocodeName(latitude, longitude);
        const geoCity: CityLocation = {
          id: `gps-${latitude.toFixed(2)}-${longitude.toFixed(2)}`,
          name: place.name,
          region: place.region,
          country: place.country,
          latitude,
          longitude,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          isCurrentLocation: true,
        };
        setSavedCities((prev) => [
          geoCity,
          ...prev.filter((c) => !c.isCurrentLocation && c.id !== geoCity.id),
        ]);
        setSelectedCityId(geoCity.id);
        setLocating(false);
        setCityPickerOpen(false);
      },
      () => {
        setLocateError('Izin lokasi ditolak. Anda tetap bisa mencari kota secara manual.');
        setLocating(false);
      },
      { timeout: 10000 }
    );
  };

  const handleUpdateClockSettings = (patch: Partial<ClockSettings>) => {
    setClockSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleAddAlarm = (time: string, label: string) => {
    const newAlarm: AlarmItem = {
      id: `alarm-${Date.now()}`,
      time,
      label,
      enabled: true,
    };
    setAlarms((prev) => [newAlarm, ...prev]);
    if (user && cloudHydratedRef.current) {
      saveUserAlarm(user.uid, newAlarm).catch(() => {});
    }
  };

  const handleToggleAlarm = (id: string) => {
    setAlarms((prev) => {
      const updated = prev.map((a) =>
        a.id === id ? { ...a, enabled: !a.enabled } : a
      );
      const target = updated.find((a) => a.id === id);
      if (target && user && cloudHydratedRef.current) {
        toggleUserAlarmRemote(user.uid, target).catch(() => {});
      }
      return updated;
    });
  };

  const handleDeleteAlarm = (id: string) => {
    setAlarms((prev) => prev.filter((a) => a.id !== id));
    if (user && cloudHydratedRef.current) {
      deleteUserAlarmRemote(user.uid, id).catch(() => {});
    }
  };

  const handleSnoozeAlarm = () => {
    if (!ringingAlarm) return;
    const snoozeDate = new Date(Date.now() + 5 * 60 * 1000);
    const tz =
      clockSettings.useCityTimezone && weather
        ? weather.timezone
        : Intl.DateTimeFormat().resolvedOptions().timeZone;
    const sp = formatClockParts(snoozeDate.getTime(), tz, true);
    const snoozeTime = `${sp.hour}:${sp.minute}`;
    setAlarms((prev) => [
      {
        id: `snooze-${Date.now()}`,
        time: snoozeTime,
        label: `${ringingAlarm.label} (Tunda)`,
        enabled: true,
      },
      ...prev,
    ]);
    setRingingAlarm(null);
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
  };

  // Animated splash loader while initializing auth & entrance
  if (!authReady || !bootSplashDone || (user && !adminReady)) {
    return (
      <SplashLoader
        message={
          !authReady || (user && !adminReady)
            ? 'Memverifikasi keamanan akun...'
            : 'Menyiapkan cuaca & efek neon...'
        }
      />
    );
  }

  const effectiveMaintenance = hasRemoteConfig
    ? appConfig.maintenanceMode
    : MAINTENANCE_MODE && nowEpochMs < RELEASE_EPOCH_MS;

  // Blocked user gate (enforced for non-admin accounts)
  if (user && isBlocked && !isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#050816] px-4 text-center text-white">
        <div className="ios-glass w-full max-w-md rounded-3xl border border-rose-400/30 p-8">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-300" />
          <h1 className="mt-4 font-display text-2xl font-semibold text-white">
            Akses Dibatasi
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-white/75">
            Akun Anda saat ini dinonaktifkan sementara oleh admin Langit. Silakan hubungi pengelola jika ini adalah kekeliruan.
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-white px-5 text-xs font-semibold text-slate-900 transition hover:bg-white/90"
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar Akun</span>
          </button>
        </div>
      </div>
    );
  }

  // Standby / Maintenance mode (remotely controlled by Admin via Firestore appConfig/global)
  if (effectiveMaintenance && !isAdmin && !ownerPreview) {
    return (
      <MaintenanceScreen
        customMessage={hasRemoteConfig ? appConfig.maintenanceMessage : undefined}
        onOwnerPreview={() => {
          setOwnerPreview(true);
          setAdminLoginMode(true);
        }}
      />
    );
  }

  // Secure Google login gate (with optional Guest Mode for public features)
  if (!user && !guestMode) {
    return (
      <LoginScreen
        isAdminMode={adminLoginMode}
        externalNotice={authNotice}
        onCancelAdminMode={() => {
          setAdminLoginMode(false);
          setOwnerPreview(false);
          setAuthNotice(null);
        }}
        onContinueAsGuest={
          !effectiveMaintenance ? () => setGuestMode(true) : undefined
        }
      />
    );
  }

  // If guest user hits maintenance mode remotely, keep them on standby screen
  if (effectiveMaintenance && !user && !ownerPreview) {
    return (
      <MaintenanceScreen
        customMessage={hasRemoteConfig ? appConfig.maintenanceMessage : undefined}
        onOwnerPreview={() => {
          setOwnerPreview(true);
          setAdminLoginMode(true);
        }}
      />
    );
  }

  // If non-admin tried entering via Admin Login during maintenance, show clear notice
  if (user && effectiveMaintenance && !isAdmin && adminLoginMode) {
    return (
      <LoginScreen
        isAdminMode={true}
        externalNotice="Akun Google ini bukan akun admin terdaftar. Silakan masuk dengan akun pemilik untuk membuka kontrol server."
        onCancelAdminMode={() => {
          setAdminLoginMode(false);
          setOwnerPreview(false);
          signOut(auth).catch(() => {});
        }}
      />
    );
  }

  const showAnnouncement =
    appConfig.announcementEnabled &&
    appConfig.announcementText.trim().length > 0 &&
    dismissedAnnouncement !== appConfig.announcementText.trim();

  return (
    <div className="relative min-h-screen text-white">
      <AtmosphericSky theme={skyTheme} />

      {/* Top Bar — 3-zone contract on desktop, compact bar on mobile */}
      <header className="sticky top-0 z-30 border-b border-cyan-200/15 bg-[#060b1d]/45 backdrop-blur-2xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-8 px-4 sm:h-16 sm:px-6 lg:px-8">
          {/* Zone 1: Single text element animated neon wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('weather')}
            className="animate-neon-text font-display text-xl font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white"
          >
            Langit
          </button>

          {/* Zone 2: 5 clean single-line navigation links */}
          <nav
            className="hidden items-center gap-7 md:flex"
            aria-label="Navigasi utama"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-1.5 text-sm font-medium transition whitespace-nowrap shrink-0 ${
                    active ? 'text-white' : 'text-white/65 hover:text-cyan-200'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="animate-neon-bg absolute bottom-0 left-0 right-0 h-0.5 rounded-full shadow-[0_0_12px_rgba(34,211,238,0.8)]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setStandByOpen(true)}
              className="animate-neon-bg hidden min-h-[40px] items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-[0_0_20px_-6px_rgba(139,92,246,0.8)] transition hover:scale-[1.03] whitespace-nowrap shrink-0 md:inline-flex"
            >
              StandBy
            </button>
            <button
              type="button"
              onClick={() => setStandByOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/14 text-white transition hover:bg-white/22 md:hidden"
              aria-label="Buka Mode StandBy"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCityPickerOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/14 px-3 text-xs font-medium text-white transition hover:bg-white/22 whitespace-nowrap shrink-0 md:hidden"
              aria-label="Pilih kota"
            >
              <MapPin className="h-3.5 w-3.5" />
              <span className="max-w-[96px] truncate">{selectedCity.name}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 pb-24 pt-5 sm:px-6 sm:pt-7 md:pb-12 lg:px-8">
        {showAnnouncement && (
          <div className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-cyan-300/30 bg-cyan-500/14 px-4 py-3 text-xs text-cyan-50 backdrop-blur-xl">
            <div className="flex items-start gap-2.5">
              <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <p className="leading-relaxed">{appConfig.announcementText}</p>
            </div>
            <button
              type="button"
              onClick={() => setDismissedAnnouncement(appConfig.announcementText.trim())}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white/65 transition hover:bg-white/10 hover:text-white"
              aria-label="Tutup pengumuman"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {activeTab === 'admin' && isAdmin && user ? (
          <AdminDashboardView
            currentUser={user}
            appConfig={appConfig}
            onBackToApp={() => setActiveTab('weather')}
          />
        ) : loading && !weather ? (
          <div className="ios-glass flex min-h-[420px] flex-col items-center justify-center gap-3 rounded-3xl">
            <Loader2 className="h-8 w-8 animate-spin text-sky-200" />
            <p className="text-sm text-white/80">
              Memuat cuaca real-time untuk {selectedCity.name}...
            </p>
          </div>
        ) : error && !weather ? (
          <div className="ios-glass flex min-h-[380px] flex-col items-center justify-center gap-4 rounded-3xl px-6 text-center">
            <p className="max-w-md text-base text-white/90">{error}</p>
            <button
              type="button"
              onClick={() => loadWeather(selectedCity)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-white/90"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Coba Lagi</span>
            </button>
          </div>
        ) : weather && countdown ? (
          <div key={activeTab} className="animate-fade-up">
            {activeTab === 'weather' && (
              <WeatherOverview
                data={weather}
                countdown={countdown}
                clockSettings={clockSettings}
                nowEpochMs={nowEpochMs}
                travelMode={travelMode}
                onOpenCityPicker={() => setCityPickerOpen(true)}
                onOpenRainView={() => setActiveTab('rain')}
                onOpenRadarView={() => setActiveTab('radar')}
                onOpenWidgetsView={() => setActiveTab('widgets')}
                onOpenOutlook2027={() => setActiveTab('outlook2027')}
                onOpenNataruView={() => setActiveTab('nataru')}
              />
            )}

            {activeTab === 'rain' && (
              <RainDetailView
                data={weather}
                countdown={countdown}
                nowEpochMs={nowEpochMs}
                use24Hour={clockSettings.use24Hour}
              />
            )}

            {activeTab === 'radar' && (
              <RadarView
                city={weather.city}
                data={weather}
                nowEpochMs={nowEpochMs}
                timeZone={weather.timezone}
                use24Hour={clockSettings.use24Hour}
              />
            )}

            {activeTab === 'nataru' && (
              <NataruTravelView
                data={weather}
                savedCities={savedCities}
                nowEpochMs={nowEpochMs}
                use24Hour={clockSettings.use24Hour}
                travelMode={travelMode}
                onChangeTravelMode={setTravelMode}
                onSelectCity={(city) => {
                  setSelectedCityId(city.id);
                  setActiveTab('weather');
                }}
                onBackToWeather={() => setActiveTab('weather')}
                onOpenOutlook2027={() => setActiveTab('outlook2027')}
              />
            )}

            {activeTab === 'outlook2027' && (
              <Outlook2027View
                city={weather.city}
                onOpenNataru={() => setActiveTab('nataru')}
              />
            )}

            {activeTab === 'widgets' && (
              <ClockWidgetStudio
                data={weather}
                countdown={countdown}
                savedCities={savedCities}
                settings={clockSettings}
                nowEpochMs={nowEpochMs}
                onUpdateSettings={handleUpdateClockSettings}
                onLaunchStandBy={() => setStandByOpen(true)}
                onSelectCity={(city) => {
                  setSelectedCityId(city.id);
                }}
                alarms={alarms}
                onAddAlarm={handleAddAlarm}
                onToggleAlarm={handleToggleAlarm}
                onDeleteAlarm={handleDeleteAlarm}
              />
            )}
          </div>
        ) : null}

        {/* Quiet Footer with Creator Credit, Share Link & Logout */}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-5 text-xs text-white/60">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-medium text-cyan-200/90">
              Langit by devafanky
            </span>
            <span aria-hidden="true" className="text-white/25">·</span>
            <span>Open-Meteo · RainViewer</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            {isAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-amber-200 transition hover:text-amber-100 whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Panel Admin</span>
              </button>
            )}
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-cyan-200 transition hover:text-white whitespace-nowrap"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Bagikan Link</span>
            </button>
            {weather && (
              <button
                type="button"
                onClick={() => loadWeather(selectedCity)}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-white/75 transition hover:text-cyan-200 tabular-nums"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>
                  Sinkron · {formatCityTime(weather.fetchedAt, weather.timezone, clockSettings.use24Hour)}
                </span>
              </button>
            )}
            <span aria-hidden="true" className="hidden text-white/25 sm:inline">·</span>
            <div className="flex items-center gap-2.5">
              {user ? (
                <>
                  <span className="max-w-[160px] truncate text-white/75">
                    {user.displayName || user.email}
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex min-h-[36px] items-center gap-1 text-rose-200 transition hover:text-rose-100 whitespace-nowrap"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Keluar</span>
                  </button>
                </>
              ) : (
                <>
                  <span className="text-white/65">Mode Tamu</span>
                  <button
                    type="button"
                    onClick={() => {
                      setGuestMode(false);
                      setAdminLoginMode(false);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 font-medium text-cyan-200 transition hover:text-white whitespace-nowrap"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>Masuk Google</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </footer>
      </main>

      {/* Mobile Fixed Bottom Tab Bar (Thumb Zone) */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/12 bg-slate-950/70 backdrop-blur-2xl md:hidden pb-safe"
        aria-label="Navigasi bawah"
      >
        <div className="grid h-14 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 transition ${
                  active ? 'text-white' : 'text-white/55'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* City Picker & Search Modal */}
      <CityPickerModal
        open={cityPickerOpen}
        onClose={() => setCityPickerOpen(false)}
        savedCities={savedCities}
        selectedCityId={selectedCity.id}
        onSelectCity={(city) => setSelectedCityId(city.id)}
        onAddCity={handleAddCity}
        onRemoveCity={handleRemoveCity}
        onLocateMe={handleLocateMe}
        locating={locating}
        locateError={locateError}
        nowEpochMs={nowEpochMs}
        use24Hour={clockSettings.use24Hour}
      />

      {/* Fullscreen iOS StandBy Clock Mode */}
      {weather && countdown && (
        <StandByModeModal
          open={standByOpen}
          onClose={() => setStandByOpen(false)}
          data={weather}
          countdown={countdown}
          settings={clockSettings}
          nowEpochMs={nowEpochMs}
          alarms={alarms}
          onUpdateSettings={handleUpdateClockSettings}
        />
      )}

      {/* Global Ringing Alarm Alert */}
      {ringingAlarm && (
        <div
          className="fixed inset-x-4 top-20 z-[60] mx-auto max-w-md rounded-3xl border border-white/25 bg-slate-950/90 p-5 text-white shadow-2xl backdrop-blur-2xl"
          role="alertdialog"
          aria-live="assertive"
        >
          <div className="flex items-start gap-3">
            <AlarmClock className="mt-0.5 h-6 w-6 shrink-0 text-amber-300" />
            <div className="min-w-0 flex-1">
              <p className="font-mono text-2xl font-semibold tabular-nums">
                {ringingAlarm.time}
              </p>
              <p className="text-sm text-white/80">{ringingAlarm.label}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-2.5">
            <button
              type="button"
              onClick={handleSnoozeAlarm}
              className="min-h-[42px] flex-1 rounded-xl bg-white/15 text-xs font-medium text-white transition hover:bg-white/25"
            >
              Tunda 5 mnt
            </button>
            <button
              type="button"
              onClick={() => setRingingAlarm(null)}
              className="min-h-[42px] flex-1 rounded-xl bg-white text-xs font-semibold text-slate-900 transition hover:bg-white/90"
            >
              Matikan
            </button>
          </div>
        </div>
      )}
      {/* Share Link Modal by devafanky */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        city={selectedCity}
        weather={weather}
        countdown={countdown}
      />
      <OfflineIndicator />
    </div>
  );
}
