import { Map as MapIcon, Image as ImageIcon } from 'lucide-react';
import { BasemapType } from '../types';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

interface BasemapSelectorProps {
  currentBasemap: BasemapType;
  onChange: (basemap: BasemapType) => void;
}

export function BasemapSelector({ currentBasemap, onChange }: BasemapSelectorProps) {
  return (
    <div className="flex flex-col bg-[#0d1520] rounded-xl p-1 shadow-2xl border border-white/10 overflow-hidden pointer-events-auto">
      <button
        onClick={() => onChange('none')}
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all duration-200",
          currentBasemap === 'none'
            ? "bg-white text-black shadow-lg"
            : "text-slate-400 hover:text-white hover:bg-white/5"
        )}
      >
        <div className="w-4 h-4 rounded-sm bg-white border border-white/20 shrink-0" />
        <span>Vazio</span>
      </button>
      <button
        onClick={() => onChange('roads')}
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all duration-200",
          currentBasemap === 'roads'
            ? "bg-blue-600 text-white shadow-lg"
            : "text-slate-400 hover:text-white hover:bg-white/5"
        )}
      >
        <MapIcon size={16} className="shrink-0" />
        <span>Estradas</span>
      </button>
      <button
        onClick={() => onChange('satellite')}
        className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all duration-200",
          currentBasemap === 'satellite'
            ? "bg-blue-600 text-white shadow-lg"
            : "text-slate-400 hover:text-white hover:bg-white/5"
        )}
      >
        <ImageIcon size={16} className="shrink-0" />
        <span>Satélite</span>
      </button>
    </div>
  );
}
