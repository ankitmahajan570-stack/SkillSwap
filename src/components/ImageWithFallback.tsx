import {
  Award,
  BookOpen,
  BrainCircuit,
  Briefcase,
  Calculator,
  Camera,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Database,
  Film,
  Gamepad2,
  Globe,
  GraduationCap,
  Layers,
  MessageSquare,
  Palette,
  PenTool,
  Shield,
  Smartphone,
  Sparkles,
  Star,
  Table,
  TrendingUp,
  Trophy,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

const DEFAULT_FALLBACK = '/assets/categories/web-development.svg';

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackLabel,
}: ImageWithFallbackProps) {
  const [imgSrc, setImgSrc] = useState<string>(src && src.trim() ? src : DEFAULT_FALLBACK);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setImgSrc(src && src.trim() ? src : DEFAULT_FALLBACK);
    setFailed(false);
  }, [src]);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-900 p-4 text-center text-slate-200 ${className}`}
      >
        <BookOpen className="h-7 w-7 text-cyan-400 opacity-80" />
        <span className="mt-2 line-clamp-2 text-xs font-semibold">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (imgSrc !== DEFAULT_FALLBACK) {
          setImgSrc(DEFAULT_FALLBACK);
        } else {
          setFailed(true);
        }
      }}
      className={className}
    />
  );
}

const ICON_MAP: Record<string, LucideIcon> = {
  Code2,
  BrainCircuit,
  Globe,
  Smartphone,
  Database,
  Palette,
  Layers,
  Film,
  Camera,
  TrendingUp,
  MessageSquare,
  Briefcase,
  Calculator,
  Table,
  Cpu,
  Shield,
  Cloud,
  Gamepad2,
  PenTool,
  Sparkles,
  BookOpen,
  GraduationCap,
  Compass,
  Zap,
  Award,
  Star,
  Trophy,
};

export function getSkillIcon(iconName: string): LucideIcon {
  return ICON_MAP[iconName] || BookOpen;
}
