import React from 'react';
import { X } from 'lucide-react';
import { VinylCustomization, VinylPattern } from '../types';

interface VinylCustomizerPopoverProps {
  isOpen: boolean;
  value: VinylCustomization;
  onChange: (next: VinylCustomization) => void;
  onClose: () => void;
}

const PATTERN_OPTIONS: { id: VinylPattern; label: string }[] = [
  { id: 'classic', label: 'Clásico' },
  { id: 'marble', label: 'Mármol' },
  { id: 'clear', label: 'Cristal' },
  { id: 'solid', label: 'Color' },
  { id: 'splatter', label: 'Salpicado' },
  { id: 'split', label: 'Mitad' },
  { id: 'picture', label: 'Foto' },
];

const DISC_COLORS = [
  { name: 'Alabastro', hex: '#e6e8ec' },
  { name: 'Perla', hex: '#f4efe6' },
  { name: 'Celeste', hex: '#7cc4fa' },
  { name: 'Cobalto', hex: '#2563eb' },
  { name: 'Índigo', hex: '#4f46e5' },
  { name: 'Rosa', hex: '#f472b6' },
  { name: 'Carmesí', hex: '#be123c' },
  { name: 'Esmeralda', hex: '#10b981' },
  { name: 'Ámbar', hex: '#f59e0b' },
  { name: 'Grafito', hex: '#374151' },
];

const SECONDARY_COLORS = [
  { name: 'Humo', hex: '#525866' },
  { name: 'Blanco', hex: '#ffffff' },
  { name: 'Azul', hex: '#1d4ed8' },
  { name: 'Rosa', hex: '#ec4899' },
  { name: 'Rojo', hex: '#991b1b' },
  { name: 'Verde', hex: '#047857' },
  { name: 'Negro', hex: '#111214' },
];

export const VinylCustomizerPopover: React.FC<VinylCustomizerPopoverProps> = ({
  isOpen,
  value,
  onChange,
  onClose,
}) => {
  if (!isOpen) return null;

  const needsColor = value.pattern !== 'classic' && value.pattern !== 'picture';
  const needsSecondary =
    value.pattern === 'marble' || value.pattern === 'splatter' || value.pattern === 'split';

  const renderSwatchPreview = (pattern: VinylPattern) => {
    switch (pattern) {
      case 'classic':
        return (
          <div className="h-full w-full rounded-full bg-gradient-to-tr from-neutral-950 via-neutral-700 to-neutral-950" />
        );
      case 'marble':
        return (
          <div
            className="h-full w-full rounded-full"
            style={{
              background: `radial-gradient(circle at 30% 30%, #ffffff 0%, ${value.color} 55%, ${value.secondaryColor}88 100%)`,
            }}
          />
        );
      case 'clear':
        return (
          <div
            className="h-full w-full rounded-full border border-neutral-300/80"
            style={{
              background: `radial-gradient(circle at 40% 35%, rgba(255,255,255,0.9) 0%, ${value.color}44 70%, rgba(190,198,210,0.6) 100%)`,
            }}
          />
        );
      case 'splatter':
        return (
          <div
            className="relative h-full w-full overflow-hidden rounded-full"
            style={{ backgroundColor: value.color }}
          >
            <div
              className="absolute inset-0"
              style={{
                background: `repeating-conic-gradient(from 0deg, ${value.secondaryColor} 0deg 8deg, transparent 8deg 45deg)`,
                opacity: 0.75,
              }}
            />
          </div>
        );
      case 'split':
        return (
          <div
            className="h-full w-full rounded-full"
            style={{
              background: `linear-gradient(128deg, ${value.color} 0%, ${value.color} 49%, ${value.secondaryColor} 51%, ${value.secondaryColor} 100%)`,
            }}
          />
        );
      case 'picture':
        return (
          <div className="flex h-full w-full items-center justify-center rounded-full bg-neutral-900">
            <div className="h-4 w-4 rounded-full bg-gradient-to-br from-rose-300 via-sky-300 to-violet-300" />
          </div>
        );
      case 'solid':
      default:
        return (
          <div
            className="h-full w-full rounded-full"
            style={{ backgroundColor: value.color }}
          />
        );
    }
  };

  return (
    <div
      className="animate-modal-in vinyl-glass z-40 w-[min(92vw,310px)] rounded-3xl p-4 text-neutral-900 dark:text-neutral-100"
      role="dialog"
      aria-label="Personalizar disco de vinilo"
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-bold tracking-tight">Personalizar vinilo</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar personalización"
          className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-500 transition-colors hover:bg-neutral-900/8 hover:text-neutral-900 dark:text-neutral-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Pressing Pattern Mini-Disc Swatches */}
      <div className="grid grid-cols-7 gap-1.5">
        {PATTERN_OPTIONS.map((opt) => {
          const active = value.pattern === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                if (opt.id === 'marble' && value.pattern !== 'marble') {
                  onChange({
                    ...value,
                    pattern: 'marble',
                    color: '#e6e8ec',
                    secondaryColor: '#525866',
                    opacity: 0.96,
                  });
                  return;
                }
                onChange({ ...value, pattern: opt.id });
              }}
              title={opt.label}
              aria-label={opt.label}
              className="group flex flex-col items-center gap-1"
            >
              <span
                className={`relative block h-8 w-8 rounded-full p-0.5 transition-transform ${
                  active
                    ? 'scale-105 ring-2 ring-neutral-900 dark:ring-white'
                    : 'opacity-85 hover:opacity-100'
                }`}
              >
                {renderSwatchPreview(opt.id)}
                <span className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/95 shadow-sm" />
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-1.5 text-center text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
        {PATTERN_OPTIONS.find((p) => p.id === value.pattern)?.label}
      </div>

      {/* Primary Disc Color Row */}
      {needsColor && (
        <div className="mt-3 border-t border-neutral-900/8 pt-3 dark:border-white/10">
          <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            <span>Color del disco</span>
            <label className="cursor-pointer font-semibold text-neutral-700 hover:underline dark:text-neutral-200">
              Otro
              <input
                type="color"
                value={value.color}
                onChange={(e) => onChange({ ...value, color: e.target.value })}
                className="sr-only"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {DISC_COLORS.map((swatch) => {
              const active = value.color.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => onChange({ ...value, color: swatch.hex })}
                  title={swatch.name}
                  aria-label={swatch.name}
                  className={`h-6 w-6 rounded-full border border-black/10 transition-transform ${
                    active
                      ? 'scale-110 ring-2 ring-neutral-900 ring-offset-1 dark:ring-white dark:ring-offset-neutral-900'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Secondary Swatch Row (Vetas / Salpicado / Mitad) */}
      {needsSecondary && (
        <div className="mt-3 border-t border-neutral-900/8 pt-3 dark:border-white/10">
          <div className="mb-2 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            {value.pattern === 'marble'
              ? 'Vetas de mármol'
              : value.pattern === 'splatter'
                ? 'Color del salpicado'
                : 'Segundo color'}
          </div>
          <div className="flex items-center gap-1.5">
            {SECONDARY_COLORS.map((swatch) => {
              const active = value.secondaryColor.toLowerCase() === swatch.hex.toLowerCase();
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => onChange({ ...value, secondaryColor: swatch.hex })}
                  title={swatch.name}
                  aria-label={swatch.name}
                  className={`h-5 w-5 rounded-full border border-black/15 transition-transform ${
                    active
                      ? 'scale-110 ring-2 ring-neutral-900 ring-offset-1 dark:ring-white dark:ring-offset-neutral-900'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              );
            })}
          </div>
        </div>
      )}

      {/* Subtle Translucency Slider */}
      {needsColor && (
        <div className="mt-3 border-t border-neutral-900/8 pt-3 dark:border-white/10">
          <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
            <span>Opacidad</span>
            <span className="font-mono-num">{Math.round(value.opacity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.55}
            max={1}
            step={0.01}
            value={value.opacity}
            onChange={(e) => onChange({ ...value, opacity: Number(e.target.value) })}
            aria-label="Opacidad del vinilo"
            className="h-1 w-full cursor-pointer appearance-none rounded-full bg-neutral-900/15 accent-neutral-900 dark:bg-white/20 dark:accent-white"
          />
        </div>
      )}
    </div>
  );
};
