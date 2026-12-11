import React from 'react';

export function GlitchFace() {
  return (
    <div className="relative w-10 h-10 mb-4 group cursor-pointer overflow-hidden rounded-lg bg-black/40 border border-white/5 flex items-center justify-center">
      {/* Base Layer */}
      <div className="relative z-10 flex flex-col items-center gap-1.5">
        <div className="flex gap-2">
          <div className="w-1.5 h-1.5 bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.6)] rounded-sm" />
          <div className="w-1.5 h-1.5 bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.6)] rounded-sm" />
        </div>
        <div className="w-5 h-0.5 bg-yellow-400/80 shadow-[0_0_4px_rgba(250,204,21,0.4)] rounded-full" />
      </div>

      {/* Glitch Effect Layers (Tailwind peer classes or just CSS in index.css) */}
      {/* We'll use absolute elements that shift slightly */}
      
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 translate-x-[2px] opacity-0 group-hover:opacity-40 text-cyan-400 blur-[0.5px] pointer-events-none transition-all duration-75">
        <div className="flex gap-2">
          <div className="w-1.5 h-1.5 bg-cyan-400 rounded-sm" />
          <div className="w-1.5 h-1.5 bg-cyan-400 rounded-sm" />
        </div>
        <div className="w-5 h-0.5 bg-cyan-400 rounded-full" />
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 -translate-x-[2px] opacity-0 group-hover:opacity-40 text-red-500 blur-[0.5px] pointer-events-none transition-all duration-75">
        <div className="flex gap-2">
          <div className="w-1.5 h-1.5 bg-red-500 rounded-sm" />
          <div className="w-1.5 h-1.5 bg-red-500 rounded-sm" />
        </div>
        <div className="w-5 h-0.5 bg-red-500 rounded-full" />
      </div>

      {/* Animated Scanline Overlay */}
      <div className="absolute inset-0 w-full h-[2px] bg-white/20 shadow-[0_0_10px_rgba(255,255,255,0.5)] z-20 pointer-events-none animate-glitch-scan" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-white/5 to-transparent h-1/2 w-full animate-glitch-roll pointer-events-none" />
    </div>
  );
}
