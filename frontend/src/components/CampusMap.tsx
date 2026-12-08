import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { CampusLandmark, NearbyDriver } from '../types/campusRide';
import { formatDistanceMeters, UBB_CENTER } from '../data/ubbLandmarks';

interface CampusMapProps {
  pickup?: { lat: number; lng: number; label?: string } | null;
  pickupMarkers?: Array<{
    bookingId: number;
    lat: number;
    lng: number;
    pickupAddress: string;
    passengerName: string;
  }>;
  dropoff?: { lat: number; lng: number; label?: string } | null;
  routeCoordinates?: [number, number][];
  routeSource?: 'osrm' | 'fallback';
  driverLocation?: { lat: number; lng: number; label?: string } | null;
  nearbyDrivers?: NearbyDriver[];
  selectedDriverId?: number | null;
  landmarks?: CampusLandmark[];
  onMapClick?: (lat: number, lng: number) => void;
  onSelectDriver?: (driver: NearbyDriver) => void;
  onSelectLandmark?: (landmark: CampusLandmark) => void;
  heightClass?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function CampusMap({
  pickup,
  pickupMarkers = [],
  dropoff,
  routeCoordinates = [],
  routeSource = 'osrm',
  driverLocation,
  nearbyDrivers = [],
  selectedDriverId = null,
  landmarks = [],
  onMapClick,
  onSelectDriver,
  onSelectLandmark,
  heightClass = 'h-[420px] lg:h-[600px]',
}: CampusMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const onMapClickRef = useRef(onMapClick);
  const onSelectDriverRef = useRef(onSelectDriver);
  const onSelectLandmarkRef = useRef(onSelectLandmark);

  onMapClickRef.current = onMapClick;
  onSelectDriverRef.current = onSelectDriver;
  onSelectLandmarkRef.current = onSelectLandmark;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [UBB_CENTER.lat, UBB_CENTER.lng],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; Kontributor OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (onMapClickRef.current) {
        onMapClickRef.current(
          Number(e.latlng.lat.toFixed(6)),
          Number(e.latlng.lng.toFixed(6))
        );
      }
    });

    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: L.LatLngExpression[] = [];

    // 1. Titik lokasi kampus UBB & Pangkalpinang
    for (const lm of landmarks) {
      const borderColor = lm.zone === 'pangkalpinang' ? '#0f172a' : '#059669';
      const lmIcon = L.divIcon({
        className: 'campus-landmark-marker',
        html: `<div style="width:12px;height:12px;border-radius:9999px;background:#ffffff;border:2.5px solid ${borderColor};box-shadow:0 1px 4px rgba(15,23,42,0.25);"></div>`,
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });

      const marker = L.marker([lm.lat, lm.lng], { icon: lmIcon }).addTo(group);
      const zoneLabel = lm.zone === 'pangkalpinang' ? 'Pangkalpinang' : 'Kampus UBB';
      marker.bindTooltip(`${lm.name} (${zoneLabel})`, { direction: 'top', offset: [0, -6] });
      marker.on('click', () => {
        if (onSelectLandmarkRef.current) {
          onSelectLandmarkRef.current(lm);
        }
      });
    }

    // 2. Garis rute jalan raya OSRM (atau garis putus-putus saat fallback)
    if (routeCoordinates.length >= 2) {
      // Halo bawah agar jalur jalan terlihat kontras di atas OpenStreetMap
      L.polyline(routeCoordinates, {
        color: '#064e3b',
        weight: 8,
        opacity: 0.22,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(group);

      L.polyline(routeCoordinates, {
        color: '#059669',
        weight: 4.5,
        opacity: 0.95,
        dashArray: routeSource === 'fallback' ? '8, 8' : undefined,
        lineJoin: 'round',
        lineCap: 'round',
      }).addTo(group);

      for (const pt of routeCoordinates) {
        boundsPoints.push(pt);
      }
    } else if (pickup && dropoff) {
      L.polyline(
        [
          [pickup.lat, pickup.lng],
          [dropoff.lat, dropoff.lng],
        ],
        {
          color: '#059669',
          weight: 4,
          opacity: 0.75,
          dashArray: '8, 8',
        }
      ).addTo(group);
    }

    // 3. Lokasi pengendara aktif (jika di portal pengendara)
    if (driverLocation) {
      const myDriverIcon = L.divIcon({
        className: 'driver-self-marker',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:9999px;background:#059669;color:#ffffff;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(5,150,105,0.45);font-weight:700;font-size:11px;">ANDA</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });
      L.marker([driverLocation.lat, driverLocation.lng], { icon: myDriverIcon })
        .bindPopup(
          `<strong>Lokasi Pengendara Anda</strong><br/>${escapeHtml(
            driverLocation.label || `${driverLocation.lat.toFixed(5)}, ${driverLocation.lng.toFixed(5)}`
          )}`
        )
        .addTo(group);
      boundsPoints.push([driverLocation.lat, driverLocation.lng]);
    }

    // 4. Pengendara terdekat (AVAILABLE)
    for (const d of nearbyDrivers) {
      const isSelected = selectedDriverId === d.driver_id;
      const bgColor = isSelected ? '#0f172a' : '#059669';
      const ring = isSelected ? '0 0 0 4px rgba(5,150,105,0.35)' : '0 4px 10px rgba(15,23,42,0.25)';
      const badgeLabel = d.vehicle_type === 'CAR' ? 'MBL' : 'MTR';

      const driverIcon = L.divIcon({
        className: 'nearby-driver-marker',
        html: `<div style="display:flex;align-items:center;justify-content:center;padding:3px 8px;border-radius:9999px;background:${bgColor};color:#ffffff;border:2px solid #ffffff;box-shadow:${ring};font-weight:700;font-size:10px;white-space:nowrap;">${badgeLabel}</div>`,
        iconSize: [38, 24],
        iconAnchor: [19, 12],
      });

      const marker = L.marker([d.current_location.lat, d.current_location.lng], {
        icon: driverIcon,
      }).addTo(group);
      marker.bindPopup(
        `<div style="min-width:170px;">
          <div style="font-weight:700;color:#0f172a;">${escapeHtml(d.full_name)}</div>
          <div style="font-size:12px;color:#475569;">${escapeHtml(d.vehicle_brand)} · ${escapeHtml(d.license_plate)}</div>
          <div style="font-size:12px;color:#059669;font-weight:600;margin-top:4px;">Jarak: ${escapeHtml(
            formatDistanceMeters(d.distance_meters)
          )}</div>
        </div>`
      );
      marker.on('click', () => {
        if (onSelectDriverRef.current) {
          onSelectDriverRef.current(d);
        }
      });
      boundsPoints.push([d.current_location.lat, d.current_location.lng]);
    }

    // 5. Titik Jemput (Pickup)
    if (pickup) {
      const pickupIcon = L.divIcon({
        className: 'pickup-marker',
        html: `<div style="display:flex;flex-direction:column;align-items:center;">
          <div style="padding:3px 8px;border-radius:8px;background:#059669;color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 4px 10px rgba(5,150,105,0.35);white-space:nowrap;">Jemput</div>
          <div style="width:10px;height:10px;border-radius:9999px;background:#059669;border:2px solid #fff;margin-top:2px;"></div>
        </div>`,
        iconSize: [70, 38],
        iconAnchor: [35, 34],
      });
      L.marker([pickup.lat, pickup.lng], { icon: pickupIcon })
        .bindPopup(
          `<strong>Titik Jemput</strong><br/>${escapeHtml(
            pickup.label || `${pickup.lat.toFixed(5)}, ${pickup.lng.toFixed(5)}`
          )}`
        )
        .addTo(group);
      boundsPoints.push([pickup.lat, pickup.lng]);
    }

    // 6. Titik jemput pesanan masuk pada peta pengendara
    for (const booking of pickupMarkers) {
      const markerIcon = L.divIcon({
        className: 'booking-pickup-marker',
        html: `<div style="display:flex;flex-direction:column;align-items:center;">
          <div style="padding:3px 8px;border-radius:8px;background:#d97706;color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 4px 10px rgba(217,119,6,0.35);white-space:nowrap;">Jemput #${booking.bookingId}</div>
          <div style="width:10px;height:10px;border-radius:9999px;background:#d97706;border:2px solid #fff;margin-top:2px;"></div>
        </div>`,
        iconSize: [92, 38],
        iconAnchor: [46, 34],
      });
      L.marker([booking.lat, booking.lng], { icon: markerIcon })
        .bindPopup(
          `<strong>Titik Jemput Pesanan #${booking.bookingId}</strong><br/>
          ${escapeHtml(booking.pickupAddress)}<br/>
          <span>Penumpang: ${escapeHtml(booking.passengerName)}</span>`
        )
        .addTo(group);
      boundsPoints.push([booking.lat, booking.lng]);
    }

    // 7. Titik Tujuan (Dropoff)
    if (dropoff) {
      const dropoffIcon = L.divIcon({
        className: 'dropoff-marker',
        html: `<div style="display:flex;flex-direction:column;align-items:center;">
          <div style="padding:3px 8px;border-radius:8px;background:#0f172a;color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 4px 10px rgba(15,23,42,0.35);white-space:nowrap;">Tujuan</div>
          <div style="width:10px;height:10px;border-radius:9999px;background:#0f172a;border:2px solid #fff;margin-top:2px;"></div>
        </div>`,
        iconSize: [70, 38],
        iconAnchor: [35, 34],
      });
      L.marker([dropoff.lat, dropoff.lng], { icon: dropoffIcon })
        .bindPopup(
          `<strong>Titik Tujuan</strong><br/>${escapeHtml(
            dropoff.label || `${dropoff.lat.toFixed(5)}, ${dropoff.lng.toFixed(5)}`
          )}`
        )
        .addTo(group);
      boundsPoints.push([dropoff.lat, dropoff.lng]);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [46, 46], maxZoom: 17 });
    } else if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 16);
    }
  }, [
    pickup,
    pickupMarkers,
    dropoff,
    routeCoordinates,
    routeSource,
    driverLocation,
    nearbyDrivers,
    selectedDriverId,
    landmarks,
  ]);

  const handleRecenterUbb = () => {
    if (mapRef.current) {
      mapRef.current.setView([UBB_CENTER.lat, UBB_CENTER.lng], 16);
    }
  };

  const handleRecenterPangkalpinang = () => {
    if (mapRef.current) {
      mapRef.current.setView([-2.1292, 106.1132], 14);
    }
  };

  return (
    <div className="relative w-full rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
      <div ref={containerRef} className={`w-full ${heightClass}`} />
      <div className="absolute bottom-3 left-3 z-20 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleRecenterUbb}
          className="px-3 py-1.5 bg-white/95 hover:bg-white text-slate-800 text-xs font-semibold rounded-lg border border-slate-200 shadow-sm transition-colors cursor-pointer"
        >
          Fokus Kampus UBB
        </button>
        <button
          type="button"
          onClick={handleRecenterPangkalpinang}
          className="px-3 py-1.5 bg-white/95 hover:bg-white text-slate-800 text-xs font-semibold rounded-lg border border-slate-200 shadow-sm transition-colors cursor-pointer"
        >
          Fokus Pangkalpinang
        </button>
      </div>
    </div>
  );
}
