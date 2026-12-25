export interface CityLocation {
  id: string;
  name: string;
  region?: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  isCurrentLocation?: boolean;
}

export interface MinutelyPoint {
  time: string; // ISO local timestamp in city timezone
  epochMs: number;
  precipitation: number; // mm in 15 min
  rain: number;
  weatherCode: number;
  probability: number; // estimated or hourly-matched %
}

export interface HourlyPoint {
  time: string;
  epochMs: number;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitationProbability: number;
  precipitation: number;
  weatherCode: number;
  windSpeed: number;
  windDirection: number;
  uvIndex: number;
  isDay: boolean;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  precipitationSum: number;
  precipitationProbabilityMax: number;
  windSpeedMax: number;
}

export interface AirQualityData {
  usAqi: number;
  pm25: number;
  pm10: number;
  ozone: number;
}

export interface CurrentWeather {
  time: string;
  epochMs: number;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  dewPoint: number;
  isDay: boolean;
  precipitation: number;
  rain: number;
  weatherCode: number;
  cloudCover: number;
  pressure: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  visibility: number; // meters
  uvIndex: number;
}

export interface WeatherDataset {
  city: CityLocation;
  timezone: string;
  utcOffsetSeconds: number;
  fetchedAt: number;
  current: CurrentWeather;
  minutely: MinutelyPoint[];
  hourly: HourlyPoint[];
  daily: DailyPoint[];
  airQuality: AirQualityData | null;
}

export type RainState =
  | 'raining'
  | 'starting-soon'
  | 'starting-later'
  | 'clear-24h';

export interface RainWindow {
  startEpochMs: number;
  endEpochMs: number;
  startLabel: string;
  endLabel: string;
  peakMmPerHr: number;
  maxProbability: number;
  intensityLabel: string;
}

export interface RainCountdownInfo {
  state: RainState;
  headline: string;
  subheadline: string;
  targetEpochMs: number | null;
  targetTimeLabel: string | null;
  endTimeLabel: string | null;
  probability: number;
  intensityLabel: string;
  mmPerHr: number;
  confidenceLabel: string;
  nextRainDayLabel: string | null;
  upcomingWindows: RainWindow[];
}

export interface RadarFrame {
  time: number; // unix seconds
  path: string;
}

export interface RadarManifest {
  host: string;
  generated?: number; // unix seconds
  past: RadarFrame[];
  nowcast: RadarFrame[];
  satellite?: RadarFrame[];
}

export type ClockFontStyle = 'modern' | 'serif' | 'condensed' | 'mono';
export type ClockTintStyle = 'ice' | 'sky' | 'amber' | 'mint' | 'coral';
export type ClockGlassStyle = 'frosted' | 'obsidian' | 'tinted';
export type AppTab =
  | 'weather'
  | 'rain'
  | 'radar'
  | 'nataru'
  | 'outlook2027'
  | 'widgets'
  | 'admin';

export type TravelMode = 'mobil' | 'motor' | 'kereta' | 'pesawat' | 'kapal';
export type TravelRiskLevel = 'aman' | 'waspada' | 'siaga' | 'ekstrem';

export type StandByFace = 'digital' | 'analog' | 'flip' | 'minimal';

export interface AlarmItem {
  id: string;
  time: string; // "HH:mm"
  label: string;
  enabled: boolean;
}

export interface ClockSettings {
  font: ClockFontStyle;
  tint: ClockTintStyle;
  glass: ClockGlassStyle;
  use24Hour: boolean;
  showSeconds: boolean;
  useCityTimezone: boolean;
  nightRedMode: boolean;
  standByFace?: StandByFace;
  standByBrightness?: number; // 35 - 100
}

export type SkyTheme =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy-day'
  | 'partly-cloudy-night'
  | 'cloudy-day'
  | 'cloudy-night'
  | 'rain-day'
  | 'rain-night'
  | 'thunderstorm'
  | 'dusk';
