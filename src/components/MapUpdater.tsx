import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

interface MapUpdaterProps {
  center?: [number, number];
  zoom?: number;
  bounds?: L.LatLngBounds;
}

export function MapUpdater({ center, zoom, bounds }: MapUpdaterProps) {
  const map = useMap();

  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, { padding: [20, 20] });
    } else if (center && zoom) {
      map.setView(center, zoom);
    } else if (center) {
      map.panTo(center);
    }
  }, [center, zoom, bounds, map]);

  return null;
}
