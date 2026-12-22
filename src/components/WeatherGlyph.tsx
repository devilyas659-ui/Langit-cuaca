import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import { getWeatherInfo } from '../utils/weatherCodes';

interface WeatherGlyphProps {
  code: number;
  isDay?: boolean;
  className?: string;
}

export function WeatherGlyph({
  code,
  isDay = true,
  className = 'h-6 w-6',
}: WeatherGlyphProps) {
  const { kind } = getWeatherInfo(code);

  switch (kind) {
    case 'clear':
      return isDay ? (
        <Sun className={`${className} text-amber-300`} />
      ) : (
        <Moon className={`${className} text-sky-100`} />
      );
    case 'partly-cloudy':
      return isDay ? (
        <CloudSun className={`${className} text-amber-200`} />
      ) : (
        <CloudMoon className={`${className} text-slate-200`} />
      );
    case 'cloudy':
      return <Cloud className={`${className} text-slate-200`} />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-200`} />;
    case 'drizzle':
      return <CloudDrizzle className={`${className} text-sky-200`} />;
    case 'rain':
    case 'heavy-rain':
      return <CloudRain className={`${className} text-sky-300`} />;
    case 'thunderstorm':
      return <CloudLightning className={`${className} text-amber-200`} />;
    case 'snow':
      return <CloudSnow className={`${className} text-sky-100`} />;
  }
}
