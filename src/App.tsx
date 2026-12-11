import { useState, useMemo, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { MapViewer } from './components/MapViewer';
import { BasemapSelector } from './components/BasemapSelector';
import { GeoJsonFeatureCollection, BasemapType } from './types';
import L from 'leaflet';

export default function App() {
  const [geoData, setGeoData] = useState<GeoJsonFeatureCollection | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [basemap, setBasemap] = useState<BasemapType>('roads');
  
  const [mapCenter, setMapCenter] = useState<[number, number]>([-3.71722, -38.54306]);
  const [mapZoom, setMapZoom] = useState(12);
  const [mapBounds, setMapBounds] = useState<L.LatLngBounds | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [searchMarker, setSearchMarker] = useState<[number, number] | null>(null);

  const [dataReady, setDataReady] = useState(true);

  // Fetch data using Bounding Box Strategy
  const fetchMapData = async (bounds: L.LatLngBounds) => {
    setLoading(true);
    try {
      const minLat = bounds.getSouth();
      const maxLat = bounds.getNorth();
      const minLng = bounds.getWest();
      const maxLng = bounds.getEast();

      const url = `/api/map-data?minLng=${minLng}&minLat=${minLat}&maxLng=${maxLng}&maxLat=${maxLat}`;
      const response = await fetch(url);
      
      if (response.status === 401) {
        // Sessão expirada: volta para a tela de login
        window.dispatchEvent(new Event('iptus:unauthorized'));
        return;
      }

      if (response.status === 503) {
        setDataReady(false);
        // Retry after a few seconds
        setTimeout(() => fetchMapData(bounds), 3000);
        return;
      }

      if (!response.ok) throw new Error("API error");
      const data = await response.json();
      
      setGeoData(data);
      setDataReady(true);
    } catch (err) {
      console.error("Error fetching map data:", err);
    } finally {
      setLoading(false);
    }
  };

  // Debounced version of fetchMapData
  const debouncedFetch = useMemo(() => {
    let timeoutId: any;
    return (bounds: L.LatLngBounds) => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        fetchMapData(bounds);
      }, 500); // 500ms debounce
    };
  }, []);

  const handleBoundsChange = (bounds: L.LatLngBounds) => {
    debouncedFetch(bounds);
  };

  // Get user location on mount
  useEffect(() => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newCenter: [number, number] = [position.coords.latitude, position.coords.longitude];
          setMapCenter(newCenter);
          setMapZoom(15);
          
          // Trigger initial fetch based on approximate bounds
          const latDelta = 0.01;
          const lngDelta = 0.01;
          const bounds = L.latLngBounds(
            [newCenter[0] - latDelta, newCenter[1] - lngDelta],
            [newCenter[0] + latDelta, newCenter[1] + lngDelta]
          );
          fetchMapData(bounds);
        },
        (error) => {
          console.warn("Error getting user location:", error.message);
        },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
      );
    }
  }, []);

  const handleDataLoaded = (data: GeoJsonFeatureCollection, bounds: L.LatLngBounds) => {
    setGeoData(data);
    setMapBounds(bounds);
    setFilterQuery(''); // Reset filter on new data
  };

  const handleFilterAttributes = (query: string) => {
    setFilterQuery(query.toLowerCase());
  };

  const handleCoordinateSearch = (lat: number, lng: number) => {
    setMapCenter([lat, lng]);
    setMapZoom(14);
    setMapBounds(undefined); // clear bounds to let center/zoom take over
    setSearchMarker([lat, lng]);
  };

  const handleAddressSearch = (bounds: L.LatLngBounds) => {
    setMapBounds(bounds);
    setSearchMarker([bounds.getCenter().lat, bounds.getCenter().lng]);
    // Letbounds handle centering
  };

  const filteredGeoData = useMemo(() => {
    if (!geoData) return null;
    if (!filterQuery) return geoData;

    const filteredFeatures = geoData.features.filter((feature) => {
      if (!feature.properties) return false;
      return Object.values(feature.properties).some((val) => 
        String(val).toLowerCase().includes(filterQuery)
      );
    });

    return {
      ...geoData,
      features: filteredFeatures
    };
  }, [geoData, filterQuery]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#0a0f16] font-sans text-slate-200 relative">
      <main className="absolute inset-0 z-0">
        <MapViewer 
          geoData={filteredGeoData} 
          mapCenter={mapCenter} 
          mapZoom={mapZoom} 
          mapBounds={mapBounds} 
          searchMarker={searchMarker}
          basemap={basemap}
          filterQuery={filterQuery}
          onBoundsChange={handleBoundsChange}
        />
      </main>
      
      {/* Basemap Selector positioned at bottom right, above attribution */}
      <div className="absolute bottom-16 right-4 z-20">
        <BasemapSelector currentBasemap={basemap} onChange={setBasemap} />
      </div>

      {/* Container for pointer events so we can interact with map underneath */}
      <div className="pointer-events-none absolute inset-0 z-10">
          <Sidebar 
            onDataLoaded={handleDataLoaded}
            onFilterAttributes={handleFilterAttributes}
            onCoordinateSearch={handleCoordinateSearch}
            onAddressSearch={handleAddressSearch}
          />
          {(!dataReady || loading) && (
            <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-[#0d1520] rounded-full px-4 py-2 border border-yellow-400/30 flex items-center gap-3 shadow-2xl">
              <div className="h-3 w-3 rounded-full bg-yellow-400 animate-pulse" />
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-yellow-400">
                {!dataReady ? "Preparando Base Espacial..." : "Atualizando Viewport..."}
              </span>
            </div>
          )}
      </div>
    </div>
  );
}
