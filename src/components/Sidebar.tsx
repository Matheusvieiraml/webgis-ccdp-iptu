import React, { useState, useEffect } from 'react';
import { Search, MapPin, Navigation, Map, ChevronLeft, ChevronRight, Menu } from 'lucide-react';
import shp from 'shpjs';
import { GeoJsonFeatureCollection } from '../types';
import { cn } from '../lib/utils';
import L from 'leaflet';
import { motion, AnimatePresence } from 'motion/react';

interface SidebarProps {
  onDataLoaded: (data: GeoJsonFeatureCollection, bounds: L.LatLngBounds) => void;
  onFilterAttributes: (query: string) => void;
  onCoordinateSearch: (lat: number, lng: number) => void;
  onAddressSearch: (bounds: L.LatLngBounds) => void;
}

export function Sidebar({ onDataLoaded, onFilterAttributes, onCoordinateSearch, onAddressSearch }: SidebarProps) {
  const [loadingFile, setLoadingFile] = useState(false);
  const [attrQuery, setAttrQuery] = useState('');
  const [latQuery, setLatQuery] = useState('');
  const [lngQuery, setLngQuery] = useState('');
  const [addressQuery, setAddressQuery] = useState('');
  const [addressLoading, setAddressLoading] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleDefaultDataLoad = async () => {
    // ... logic remains same if needed, but it's commented out in useEffect
  };

  useEffect(() => {
    // We no longer load zip files statically here.
    // Data is loaded via Bounding Box Strategy in App.tsx
  }, []);

  const handleAttrSearch = (e: React.FormEvent) => {
    e.preventDefault();
    onFilterAttributes(attrQuery);
  };

  const handleCoordSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseFloat(latQuery);
    const lng = parseFloat(lngQuery);
    if (!isNaN(lat) && !isNaN(lng)) {
      onCoordinateSearch(lat, lng);
    }
  };

  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addressQuery.trim()) return;

    setAddressLoading(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(addressQuery)}`);
      const data = await res.json();
      if (data && data.length > 0) {
        const item = data[0];
        const boundsStr = item.boundingbox; // [latMin, latMax, lonMin, lonMax]
        if (boundsStr && boundsStr.length === 4) {
          const pb = L.latLngBounds(
            L.latLng(boundsStr[0], boundsStr[2]),
            L.latLng(boundsStr[1], boundsStr[3])
          );
          onAddressSearch(pb);
        } else {
          onCoordinateSearch(parseFloat(item.lat), parseFloat(item.lon));
        }
      } else {
        alert('Endereço não encontrado.');
      }
    } catch (err) {
      console.error('Nominatim error:', err);
      alert('Erro ao buscar endereço.');
    } finally {
      setAddressLoading(false);
    }
  };

  return (
    <motion.aside 
      initial={false}
      animate={{ 
        x: isCollapsed ? '-100%' : 0
      }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="relative w-80 bg-[#0d1520] border-r border-white/10 flex flex-col h-full shadow-2xl pointer-events-auto"
    >
      {/* Toggle Button */}
      <button 
        onClick={() => setIsCollapsed(!isCollapsed)}
        className={cn(
          "absolute top-6 -right-10 w-10 h-12 bg-[#0d1520] border-y border-r border-white/10 rounded-r-xl flex items-center justify-center text-white hover:text-yellow-400 transition-colors shadow-lg z-50",
          !isCollapsed && "bg-[#0d1520]/80 backdrop-blur-md"
        )}
      >
        {isCollapsed ? <Menu size={20} className="ml-1" /> : <ChevronLeft size={20} />}
      </button>

      <div className={cn(
        "flex flex-col h-full overflow-y-auto custom-scrollbar p-6 transition-opacity duration-200",
        isCollapsed ? "opacity-0" : "opacity-100"
      )}>
        <div className="mb-8 flex flex-col items-center gap-4">
          <img 
            src="/img/LOGO.png" 
            alt="PMF Logo" 
            className="w-full h-auto" 
            referrerPolicy="no-referrer"
          />
          <h1 className="text-xl font-bold tracking-tight text-white cursor-default">IPTUS DE FORTALEZA</h1>
        </div>

        <div className="flex flex-col gap-6 flex-1">
          
          {loadingFile && (
            <div className="flex items-center gap-2 text-yellow-400 text-[11px] font-bold uppercase tracking-wider mb-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-yellow-400"></div>
              Carregando polígonos...
            </div>
          )}

          {/* Address Search */}
          <section>
            <label className="text-[10px] text-slate-400 uppercase font-bold mb-1.5 block">Busca por Endereço</label>
            <form onSubmit={handleAddressSearch} className="flex gap-2">
              <input 
                type="text" 
                placeholder="Digite o logradouro ou cidade..." 
                value={addressQuery}
                onChange={(e) => setAddressQuery(e.target.value)}
                className="w-full bg-white/10 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400/50 placeholder-slate-500" 
              />
              <button 
                type="submit"
                disabled={addressLoading}
                className="px-3 py-2 text-sm font-bold text-black bg-yellow-400 rounded-lg hover:bg-yellow-300 transition-colors disabled:opacity-50"
              >
                 {addressLoading ? <div className="h-4 w-4 rounded-full border-b-2 border-black animate-spin"></div> : <Search size={16} />}
              </button>
            </form>
          </section>

          {/* Coordinates Search */}
          <section>
            <label className="text-[10px] text-slate-400 uppercase font-bold mb-1.5 block">Coordenadas (WGS84)</label>
            <form onSubmit={handleCoordSearch} className="flex gap-2">
              <input 
                type="text" 
                placeholder="Lat" 
                value={latQuery}
                onChange={(e) => setLatQuery(e.target.value)}
                className="w-1/2 bg-white/10 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400/50 placeholder-slate-500"
                required
              />
              <input 
                type="text" 
                placeholder="Lon" 
                value={lngQuery}
                onChange={(e) => setLngQuery(e.target.value)}
                className="w-1/2 bg-white/10 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400/50 placeholder-slate-500"
                required
              />
              <button 
                type="submit"
                className="px-3 py-2 text-sm font-bold text-black bg-yellow-400 rounded-lg hover:bg-yellow-300 transition-colors shrink-0"
                title="Go"
              >
                 <MapPin size={16} />
              </button>
            </form>
          </section>

          {/* Attributes Search */}
          <section className="flex-1">
            <label className="text-[10px] text-slate-400 uppercase font-bold mb-1.5 block">Filtros de Atributos</label>
            <form onSubmit={handleAttrSearch} className="flex gap-2 mb-2">
              <input 
                type="text" 
                placeholder="Consultar por atributo..." 
                value={attrQuery}
                onChange={(e) => {
                  setAttrQuery(e.target.value);
                  if (e.target.value === '') {
                    onFilterAttributes('');
                  }
                }}
                className="flex-1 w-full bg-white/10 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-yellow-400/50 placeholder-slate-500" 
              />
              <button 
                type="submit"
                className="px-3 py-2 text-xs font-bold text-white bg-white/10 border border-white/20 rounded-lg hover:bg-white/20 transition-colors"
              >
                 Filtrar
              </button>
            </form>
            <p className="text-[10px] text-slate-500">Filtra polígonos com base nos dados alfanuméricos.</p>
          </section>

        </div>
      </div>
    </motion.aside>
  );
}
