import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { Building } from '../types';

// Fix default icon issues with Leaflet in Vite
const DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const RedIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const BlueIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

interface MapComponentProps {
  id?: string;
  buildings: Building[];
  selectedLat?: number | null;
  selectedLng?: number | null;
  selectedRadius?: number;
  onMapClick?: (lat: number, lng: number) => void;
  employeePosition?: { lat: number; lng: number } | null;
}

export default function MapComponent({
  id = 'leaflet-map',
  buildings,
  selectedLat,
  selectedLng,
  selectedRadius = 50,
  onMapClick,
  employeePosition
}: MapComponentProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const buildingLayersRef = useRef<L.LayerGroup | null>(null);
  const selectionLayerRef = useRef<L.LayerGroup | null>(null);
  const employeeLayerRef = useRef<L.LayerGroup | null>(null);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Create map instance
    const initialLat = selectedLat || 41.5562; // To'rtko'l tumani hokimiyati
    const initialLng = selectedLng || 61.0223;

    const map = L.map(mapContainerRef.current).setView([initialLat, initialLng], 14);
    mapRef.current = map;

    // Add OpenStreetMap Tile Layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    // Create Layer Groups
    buildingLayersRef.current = L.layerGroup().addTo(map);
    selectionLayerRef.current = L.layerGroup().addTo(map);
    employeeLayerRef.current = L.layerGroup().addTo(map);

    // Map Click Listener
    if (onMapClick) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onMapClick(e.latlng.lat, e.latlng.lng);
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []); // Run once on mount

  // Redraw Buildings
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = buildingLayersRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    buildings.forEach((building) => {
      // Marker
      const marker = L.marker([building.latitude, building.longitude], { icon: DefaultIcon })
        .bindPopup(`<b>${building.name}</b><br>Radius: ${building.radius_meters}m`)
        .addTo(layerGroup);

      // Circle representing Geofence
      L.circle([building.latitude, building.longitude], {
        color: '#3b82f6', // blue
        fillColor: '#93c5fd',
        fillOpacity: 0.25,
        radius: building.radius_meters
      }).addTo(layerGroup);
    });
  }, [buildings]);

  // Redraw Selected/Pending Building Geofence
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = selectionLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (selectedLat && selectedLng) {
      // Marker
      L.marker([selectedLat, selectedLng], { icon: RedIcon })
        .bindPopup(`<b>Yangi obyekt joylashuvi</b>`)
        .addTo(layerGroup);

      // Circle
      L.circle([selectedLat, selectedLng], {
        color: '#ef4444', // red
        fillColor: '#fca5a5',
        fillOpacity: 0.3,
        radius: selectedRadius
      }).addTo(layerGroup);

      // Fly to selection if it was set
      map.setView([selectedLat, selectedLng], map.getZoom() < 14 ? 15 : map.getZoom());
    }
  }, [selectedLat, selectedLng, selectedRadius]);

  // Redraw Employee Position (Dynamic tracking)
  useEffect(() => {
    const map = mapRef.current;
    const layerGroup = employeeLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (employeePosition) {
      L.marker([employeePosition.lat, employeePosition.lng], { icon: BlueIcon })
        .bindPopup(`<b>Sizning simulyatsiya qilingan joylashuvingiz</b>`)
        .addTo(layerGroup);

      // Auto-center to employee position
      map.setView([employeePosition.lat, employeePosition.lng], map.getZoom() < 14 ? 14 : map.getZoom());
    }
  }, [employeePosition]);

  return (
    <div id={id} className="relative w-full h-[420px] rounded-2xl overflow-hidden border border-[#cbd5e1] shadow-[0_1px_3px_rgba(0,0,0,0.05)] bg-[#eef2f6]">
      <div ref={mapContainerRef} className="w-full h-full z-10" />
      <div className="absolute bottom-2 left-2 bg-white px-3 py-1.5 rounded shadow text-xs font-medium text-slate-600 z-50 flex items-center gap-3">
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 bg-blue-500 rounded-full inline-block"></span> Mavjud binolar
        </span>
        <span className="flex items-center gap-1">
          <span className="w-2.5 h-2.5 bg-red-500 rounded-full inline-block"></span> Yangi obyekt
        </span>
        {employeePosition && (
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full inline-block"></span> Xodim (Siz)
          </span>
        )}
      </div>
    </div>
  );
}
