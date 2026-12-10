import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Moon,
  Sun,
  Wind,
} from 'lucide-react';
import { WeatherCondition } from '../types';

interface WeatherIconProps {
  condition: WeatherCondition;
  className?: string;
}

export function WeatherIcon({ condition, className = 'w-5 h-5' }: WeatherIconProps) {
  switch (condition) {
    case 'Rain':
      return <CloudRain className={`${className} text-sky-700`} />;
    case 'Sunny':
      return <Sun className={`${className} text-amber-600`} />;
    case 'Cloudy':
      return <Cloud className={`${className} text-amber-800/80`} />;
    case 'Storm':
      return <CloudLightning className={`${className} text-indigo-700`} />;
    case 'Mist':
      return <CloudFog className={`${className} text-stone-600`} />;
    case 'Windy':
      return <Wind className={`${className} text-teal-700`} />;
    case 'Clear Night':
      return <Moon className={`${className} text-indigo-900`} />;
    default:
      return <Sun className={`${className} text-amber-600`} />;
  }
}
