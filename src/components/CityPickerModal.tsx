import { useEffect, useRef, useState } from 'react';
import { Loader2, MapPin, Navigation, Search, Trash2, X } from 'lucide-react';
import type { CityLocation } from '../types/weather';
import { PRESET_CITIES, searchCities } from '../services/weatherApi';
import { formatCityTime } from '../utils/weatherCodes';

interface CityPickerModalProps {
  open: boolean;
  onClose: () => void;
  savedCities: CityLocation[];
  selectedCityId: string;
  onSelectCity: (city: CityLocation) => void;
  onAddCity: (city: CityLocation) => void;
  onRemoveCity: (id: string) => void;
  onLocateMe: () => void;
  locating: boolean;
  locateError: string | null;
  nowEpochMs: number;
  use24Hour: boolean;
}

export function CityPickerModal({
  open,
  onClose,
  savedCities,
  selectedCityId,
  onSelectCity,
  onAddCity,
  onRemoveCity,
  onLocateMe,
  locating,
  locateError,
  nowEpochMs,
  use24Hour,
}: CityPickerModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CityLocation[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      setQuery('');
      setResults([]);
      setSearchError(null);
    }
  }, [open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const list = await searchCities(trimmed);
        setResults(list);
      } catch {
        setSearchError('Pencarian gagal. Periksa koneksi Anda.');
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => window.clearTimeout(timer);
  }, [query]);

  if (!open) return null;

  const savedIds = new Set(savedCities.map((c) => c.id));
  const suggestions = PRESET_CITIES.filter((c) => !savedIds.has(c.id));

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Pilih atau cari kota"
    >
      <div
        className="ios-glass-strong flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-white/25 sm:hidden" />

        <div className="flex items-center justify-between border-b border-white/12 px-5 py-4">
          <h2 className="font-display text-lg font-semibold tracking-tight text-white">
            Kota & Lokasi
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 transition hover:bg-white/12 hover:text-white focus-visible:outline-2 focus-visible:outline-white"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4 soft-scroll">
          {/* Search box */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kota di Indonesia atau dunia..."
              className="h-11 w-full rounded-xl border border-white/15 bg-white/10 pl-10 pr-10 text-sm text-white placeholder-white/50 outline-none transition focus:border-white/40 focus:bg-white/14"
            />
            {searching && (
              <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-white/70" />
            )}
          </div>

          {/* Geolocation button */}
          <button
            type="button"
            onClick={onLocateMe}
            disabled={locating}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-white/22 disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Navigation className="h-4 w-4" />
            )}
            <span>{locating ? 'Mendeteksi lokasi...' : 'Gunakan Lokasi Saat Ini'}</span>
          </button>
          {locateError && (
            <p className="text-xs text-amber-200">{locateError}</p>
          )}
          {searchError && (
            <p className="text-xs text-rose-200">{searchError}</p>
          )}

          {/* Search Results */}
          {query.trim().length >= 2 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-white/60">Hasil Pencarian</p>
              {results.length === 0 && !searching ? (
                <p className="py-4 text-center text-sm text-white/60">
                  Tidak ada kota yang cocok dengan &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {results.map((city) => {
                    const alreadySaved = savedIds.has(city.id);
                    return (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => {
                          onAddCity(city);
                          onSelectCity(city);
                          onClose();
                        }}
                        className="flex min-h-[56px] w-full items-center justify-between gap-3 py-2.5 text-left transition hover:bg-white/8"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-white">
                            {city.name}
                          </p>
                          <p className="truncate text-xs text-white/60">
                            {[city.region, city.country].filter(Boolean).join(', ')}
                          </p>
                        </div>
                        <span className="shrink-0 text-xs font-medium text-sky-200">
                          {alreadySaved ? 'Pilih' : 'Tambah'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Saved Cities */}
          <div className="space-y-1">
            <p className="text-xs font-medium text-white/60">Kota Tersimpan</p>
            <div className="divide-y divide-white/10">
              {savedCities.map((city) => {
                const active = city.id === selectedCityId;
                return (
                  <div
                    key={city.id}
                    className={`flex min-h-[58px] items-center justify-between gap-3 rounded-xl px-2 transition ${
                      active ? 'bg-white/14' : 'hover:bg-white/8'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectCity(city);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left"
                    >
                      <MapPin
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-sky-200' : 'text-white/50'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {city.name}
                        </p>
                        <p className="truncate text-xs text-white/65">
                          {[city.region, city.country].filter(Boolean).join(', ')}
                          {' · '}
                          <span className="tabular-nums">
                            {formatCityTime(nowEpochMs, city.timezone, use24Hour)}
                          </span>
                        </p>
                      </div>
                    </button>
                    {savedCities.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveCity(city.id)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/55 transition hover:bg-white/12 hover:text-rose-200"
                        aria-label={`Hapus ${city.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick suggestions */}
          {suggestions.length > 0 && query.trim().length < 2 && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-white/60">Tambahkan Cepat</p>
              <div className="flex flex-wrap gap-2">
                {suggestions.slice(0, 5).map((city) => (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => {
                      onAddCity(city);
                      onSelectCity(city);
                      onClose();
                    }}
                    className="min-h-[40px] rounded-xl border border-white/14 bg-white/8 px-3.5 py-2 text-xs font-medium text-white/90 transition hover:bg-white/18 whitespace-nowrap"
                  >
                    + {city.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
