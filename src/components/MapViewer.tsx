import { MapContainer, TileLayer, GeoJSON, useMapEvents, Marker } from 'react-leaflet';
import { MapUpdater } from './MapUpdater';
import L from 'leaflet';
import * as turf from '@turf/turf';
import { GeoJsonFeatureCollection, GeoJsonFeature, BasemapType } from '../types';

// Custom yellow pulse marker
const yellowIcon = L.divIcon({
  className: 'custom-search-marker',
  html: `
    <div class="relative flex items-center justify-center">
      <div class="absolute w-8 h-8 bg-yellow-400 rounded-full animate-ping opacity-25"></div>
      <div class="relative w-4 h-4 bg-yellow-400 border-2 border-white rounded-full shadow-lg"></div>
    </div>
  `,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function MapEvents({ 
  onBoundsChange, 
  geoData 
}: { 
  onBoundsChange: (bounds: L.LatLngBounds) => void,
  geoData: GeoJsonFeatureCollection | null 
}) {
  const map = useMapEvents({
    moveend: (e) => {
      onBoundsChange(e.target.getBounds());
    },
    click: (e) => {
      if (!geoData || !geoData.features) return;

      const pt = turf.point([e.latlng.lng, e.latlng.lat]);
      const matchedFeatures = geoData.features.filter((f) => {
        try {
          if (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon') {
            return turf.booleanPointInPolygon(pt, f as any);
          }
          if (f.geometry.type === 'Point') {
            // Smaller buffer for points to make them clickable
            const buffer = turf.buffer(f as any, 0.05, { units: 'kilometers' });
            return turf.booleanPointInPolygon(pt, buffer);
          }
          return false;
        } catch (err) {
          return false;
        }
      });

      if (matchedFeatures.length > 0) {
        let popupContent = `
          <div class="map-popup-container space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
            <div class="flex items-center justify-between mb-2 pb-2 border-b border-white/20 sticky top-0 bg-[#0d1520] z-10">
              <div class="font-bold text-yellow-400 text-[10px] uppercase tracking-widest">
                ${matchedFeatures.length} Polygons at this point
              </div>
              <button id="download-attrs-btn" class="pointer-events-auto bg-green-500 hover:bg-green-600 text-white text-[9px] font-bold py-1 px-2 rounded flex items-center gap-1 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                DOWNLOAD TXT
              </button>
            </div>
        `;

        matchedFeatures.forEach((f, idx) => {
          const props = f.properties || {};
          popupContent += `
            <div class="bg-black/20 rounded p-3 mb-2 border border-white/10">
              <div class="flex justify-between items-center mb-2">
                <span class="text-[9px] font-bold text-slate-500 uppercase">OBJECT ID: ${props.id || props.fid || idx + 1}</span>
                <span class="text-[9px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded uppercase tracking-tighter">Feature ${idx + 1}</span>
              </div>
              <div class="space-y-1.5">
          `;
          
          for (const [key, value] of Object.entries(props)) {
            popupContent += `
              <div class="flex justify-between gap-4 border-b border-white/5 pb-1 last:border-0 overflow-hidden">
                <span class="text-[10px] text-slate-400 font-medium whitespace-nowrap">${key}</span>
                <span class="text-[10px] text-white font-mono text-right truncate overflow-ellipsis max-w-[150px]" title="${value}">${value ?? 'N/A'}</span>
              </div>
            `;
          }
          popupContent += `</div></div>`;
        });

        popupContent += `</div>`;

        L.popup({ 
          maxWidth: 350, 
          className: 'custom-leaflet-popup',
          offset: [0, -5]
        })
          .setLatLng(e.latlng)
          .setContent(popupContent)
          .openOn(map);
      }
    },
    popupopen: (e) => {
      const btn = document.getElementById('download-attrs-btn');
      if (btn && geoData) {
        btn.onclick = (event) => {
          event.stopPropagation();
          
          // Regerating matched features for the text content
          // (Alternatively we could store them in a ref, but simple filter is fine here)
          const latlng = e.popup.getLatLng();
          const pt = turf.point([latlng.lng, latlng.lat]);
          const featuresToDownload = geoData.features.filter((f) => {
             try {
               if (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon') {
                 return turf.booleanPointInPolygon(pt, f as any);
               }
               return false;
             } catch (err) { return false; }
          });

          let textContent = `ATTRIBUTES REPORT\n`;
          textContent += `Extracted at: ${new Date().toLocaleString()}\n`;
          textContent += `Coordinates: ${latlng.lat}, ${latlng.lng}\n`;
          textContent += `Total Features: ${featuresToDownload.length}\n`;
          textContent += `==========================================\n\n`;

          featuresToDownload.forEach((f, idx) => {
            textContent += `FEATURE #${idx + 1}\n`;
            textContent += `------------------------------------------\n`;
            for (const [key, value] of Object.entries(f.properties || {})) {
              textContent += `${key}: ${value}\n`;
            }
            textContent += `\n`;
          });

          const blob = new Blob([textContent], { type: 'text/plain' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `map_attributes_${Date.now()}.txt`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        };
      }
    }
  });
  return null;
}

interface MapViewerProps {
  geoData: GeoJsonFeatureCollection | null;
  mapCenter: [number, number];
  mapZoom: number;
  mapBounds: L.LatLngBounds | undefined;
  searchMarker: [number, number] | null;
  basemap: BasemapType;
  filterQuery: string;
  onBoundsChange: (bounds: L.LatLngBounds) => void;
}

export function MapViewer({ geoData, mapCenter, mapZoom, mapBounds, searchMarker, basemap, filterQuery, onBoundsChange }: MapViewerProps) {
  const onEachFeature = (_feature: GeoJsonFeature, layer: L.Layer) => {
    // Individual clickable features are now handled by the global map click 
    // to support overlapping polygons. We still set pointer cursor for UX.
    if (layer instanceof L.Path) {
      layer.setStyle({ interactive: false }); // Let click event pass through to map
    }
  };

  // We use a combination of feature count, filter query and basemap to force re-render the GeoJSON layer
  // This is much safer than stringifying potentially massive GeoJSON objects
  const geoKey = geoData ? `${geoData.features.length}-${filterQuery}-${basemap}` : 'empty';

  const basemapsUrls = {
    roads: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    satellite: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    none: ""
  };

  const basemapAttributions = {
    roads: "Tiles &copy; Esri &mdash; Source: Esri, DeLorme, NAVTEQ, USGS, Intermap, iPC, NRCAN, Esri Japan, METI, Esri China (Hong Kong), Esri (Thailand), TomTom, 2012",
    satellite: "Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community",
    none: ""
  };

  return (
    <div className="w-full h-full relative z-0 bg-white">
      <MapContainer 
        center={mapCenter} 
        zoom={mapZoom} 
        className="w-full h-full"
        zoomControl={false}
        preferCanvas={true} 
      >
        <MapUpdater center={mapCenter} zoom={mapZoom} bounds={mapBounds} />
        <MapEvents onBoundsChange={onBoundsChange} geoData={geoData} />
        
        {searchMarker && (
          <Marker position={searchMarker} icon={yellowIcon} />
        )}

        {basemap !== 'none' && (
          <TileLayer
            key={basemap}
            url={basemapsUrls[basemap]}
            attribution={basemapAttributions[basemap]}
            maxZoom={19}
          />
        )}

        {geoData && (
          <GeoJSON
            key={geoKey}
            data={geoData}
            smoothFactor={0.5} // Simplifies line rendering at lower zooms for performance
            style={{
              color: basemap === 'satellite' ? '#FBBF24' : '#2563EB',
              opacity: 1,
              weight: 1.5, // Thinner lines are faster to draw on canvas
              fillColor: basemap === 'satellite' ? '#FCD34D' : '#3B82F6', 
              fillOpacity: basemap === 'none' ? 0.2 : 0.35, 
            }}
            onEachFeature={onEachFeature}
          />
        )}
      </MapContainer>
    </div>
  );
}
