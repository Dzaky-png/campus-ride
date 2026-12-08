import { ALL_LANDMARKS } from '../data/ubbLandmarks';
import { LandmarkZone } from '../types/campusRide';

export interface AddressSuggestion {
  id: string;
  label: string;
  detail: string;
  lat: number;
  lng: number;
  source: 'landmark' | 'osm';
  zone?: LandmarkZone;
}

interface NominatimItem {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
}

export async function searchCampusAndPangkalpinangAddresses(
  query: string,
  preferredZone?: LandmarkZone
): Promise<AddressSuggestion[]> {
  const trimmed = query.trim();
  const qLower = trimmed.toLowerCase();

  const localMatches: AddressSuggestion[] = ALL_LANDMARKS.filter((lm) => {
    if (!qLower) {
      return !preferredZone || lm.zone === preferredZone;
    }
    return (
      lm.name.toLowerCase().includes(qLower) ||
      lm.category.toLowerCase().includes(qLower) ||
      lm.zone.toLowerCase().includes(qLower)
    );
  })
    .sort((a, b) => {
      if (preferredZone) {
        if (a.zone === preferredZone && b.zone !== preferredZone) return -1;
        if (b.zone === preferredZone && a.zone !== preferredZone) return 1;
      }
      return 0;
    })
    .slice(0, 6)
    .map((lm) => ({
      id: `lm-${lm.id}`,
      label: lm.name,
      detail: `${lm.category} · ${lm.zone === 'pangkalpinang' ? 'Pangkalpinang' : 'Kampus UBB'}`,
      lat: lm.lat,
      lng: lm.lng,
      source: 'landmark',
      zone: lm.zone,
    }));

  if (trimmed.length < 3) {
    return localMatches;
  }

  try {
    const searchQuery = qLower.includes('bangka') || qLower.includes('pangkalpinang') || qLower.includes('ubb')
      ? trimmed
      : `${trimmed}, Bangka`;
    const url =
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id` +
      `&viewbox=105.85,-1.90,106.25,-2.28&bounded=1&q=${encodeURIComponent(searchQuery)}`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) return localMatches;

    const items = (await res.json()) as NominatimItem[];
    if (!Array.isArray(items)) return localMatches;

    const osmResults: AddressSuggestion[] = items
      .map((item): AddressSuggestion | null => {
        const lat = Number(item.lat);
        const lng = Number(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const parts = item.display_name.split(',').map((s) => s.trim());
        const shortLabel = parts.slice(0, 2).join(', ');
        const detail = parts.slice(2, 5).join(', ');
        return {
          id: `osm-${item.place_id}`,
          label: shortLabel || item.display_name,
          detail: detail || 'OpenStreetMap Bangka',
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          source: 'osm',
        };
      })
      .filter((x): x is AddressSuggestion => x !== null);

    // Gabungkan landmark lokal dan hasil OpenStreetMap tanpa duplikasi koordinat berdekatan
    const combined = [...localMatches];
    for (const osm of osmResults) {
      const duplicate = combined.some(
        (m) => Math.abs(m.lat - osm.lat) < 0.0008 && Math.abs(m.lng - osm.lng) < 0.0008
      );
      if (!duplicate) combined.push(osm);
    }
    return combined.slice(0, 8);
  } catch {
    return localMatches;
  }
}
