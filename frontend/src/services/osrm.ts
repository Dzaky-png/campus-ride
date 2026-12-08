import axios from 'axios';
import { haversineDistanceKm } from '../data/ubbLandmarks';

export interface OsrmRouteResult {
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  source: 'osrm' | 'fallback';
}

const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving';

/**
 * Mengambil rute jalan raya aktual antara titik jemput dan tujuan menggunakan OSRM.
 * Mengembalikan koordinat [lat, lng] untuk Leaflet polyline serta jarak & durasi.
 */
export async function fetchOsrmRoute(
  pickup: { lat: number; lng: number },
  dropoff: { lat: number; lng: number }
): Promise<OsrmRouteResult> {
  const isSamePoint =
    Math.abs(pickup.lat - dropoff.lat) < 0.00005 &&
    Math.abs(pickup.lng - dropoff.lng) < 0.00005;

  if (isSamePoint) {
    return {
      coordinates: [[pickup.lat, pickup.lng]],
      distanceKm: 0.2,
      durationMinutes: 2,
      source: 'fallback',
    };
  }

  try {
    const url = `${OSRM_BASE_URL}/${pickup.lng},${pickup.lat};${dropoff.lng},${dropoff.lat}`;
    const { data } = await axios.get(url, {
      params: {
        overview: 'full',
        geometries: 'geojson',
      },
      timeout: 5500,
    });

    const route = data?.routes?.[0];
    const rawCoords: [number, number][] | undefined = route?.geometry?.coordinates;

    if (route && Array.isArray(rawCoords) && rawCoords.length >= 2) {
      // GeoJSON menggunakan [lng, lat], sedangkan Leaflet menggunakan [lat, lng]
      const leafletCoords: [number, number][] = rawCoords.map(([lng, lat]) => [lat, lng]);
      const distanceKm = Math.max(0.2, Number((route.distance / 1000).toFixed(2)));
      const durationMinutes = Math.max(2, Math.ceil(route.duration / 60));

      return {
        coordinates: leafletCoords,
        distanceKm,
        durationMinutes,
        source: 'osrm',
      };
    }
  } catch {
    // Fallback bersih ke jalur langsung apabila layanan OSRM eksternal tidak terjangkau
  }

  const fallbackKm = Math.max(
    0.2,
    Number(haversineDistanceKm(pickup.lat, pickup.lng, dropoff.lat, dropoff.lng).toFixed(2))
  );
  return {
    coordinates: [
      [pickup.lat, pickup.lng],
      [dropoff.lat, dropoff.lng],
    ],
    distanceKm: fallbackKm,
    durationMinutes: Math.max(2, Math.ceil((fallbackKm / 26) * 60) + 1),
    source: 'fallback',
  };
}
