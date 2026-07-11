import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Radio, Users, MapPin, Navigation, Clock, ShieldAlert } from 'lucide-react';

// Marker Icons custom setup to look stunning and prevent Vite asset resolution issues
const EmployeeInsideIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const EmployeeOutsideIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-blue.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const BuildingIcon = L.icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-gold.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

// Custom helper component to change view dynamically in react-leaflet
function MapRecenterHelper({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center && center[0] && center[1]) {
      map.flyTo(center, zoom || 15, {
        animate: true,
        duration: 1.5
      });
    }
  }, [center, zoom, map]);
  return null;
}

export default function LiveTrackerMap({ tenantId }) {
  const [employees, setEmployees] = useState({});
  const [buildings, setBuildings] = useState([]);
  const [wsStatus, setWsStatus] = useState('connecting'); // connecting, open, closed
  const [mapCenter, setMapCenter] = useState([41.5562, 61.0223]); // To'rtko'l center
  const [mapZoom, setMapZoom] = useState(14);
  const [selectedEmpId, setSelectedEmpId] = useState(null);
  const wsRef = useRef(null);

  // 1. Fetch buildings for Geofences
  const fetchBuildings = async () => {
    try {
      const res = await fetch(`/api/buildings/${tenantId}`);
      if (res.ok) {
        const data = await res.json();
        setBuildings(data);
      }
    } catch (err) {
      console.error('Error fetching buildings:', err);
    }
  };

  // 2. Fetch initial active locations
  const fetchLatestLocations = async () => {
    try {
      const res = await fetch(`/api/attendance/latest-locations/${tenantId}`);
      if (res.ok) {
        const data = await res.json();
        // Convert array to key-value object
        const initialEmployees = {};
        data.forEach((loc) => {
          initialEmployees[loc.userId] = loc;
        });
        setEmployees(initialEmployees);
      }
    } catch (err) {
      console.error('Error fetching latest locations:', err);
    }
  };

  // 3. Connect to WebSockets
  useEffect(() => {
    fetchBuildings();
    fetchLatestLocations();

    let reconnectTimeout;
    let pollingInterval;

    const connectWS = () => {
      setWsStatus('connecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}`;
      
      console.log(`[LiveTrackerMap] Connecting to WebSocket at ${wsUrl}`);
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        console.log('[LiveTrackerMap] WebSocket connection successfully established');
        setWsStatus('open');
        if (pollingInterval) {
          clearInterval(pollingInterval);
          pollingInterval = null;
        }
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          if (parsed.event === 'employee_moved') {
            console.log('[LiveTrackerMap] Real-time move received:', parsed.data);
            setEmployees((prev) => ({
              ...prev,
              [parsed.data.userId]: {
                userId: parsed.data.userId,
                name: parsed.data.name,
                current_status: parsed.data.current_status,
                lat: parsed.data.lat,
                lng: parsed.data.lng,
                timestamp: parsed.data.timestamp
              }
            }));
          }
        } catch (err) {
          console.warn('[LiveTrackerMap] Error parsing WebSocket message:', err);
        }
      };

      socket.onclose = () => {
        console.warn('[LiveTrackerMap] WebSocket connection closed, reconnecting in 5s...');
        setWsStatus('closed');
        reconnectTimeout = setTimeout(connectWS, 5000);
        
        // Start polling fallback if closed
        if (!pollingInterval) {
          pollingInterval = setInterval(fetchLatestLocations, 6000);
        }
      };

      socket.onerror = (err) => {
        console.warn('[LiveTrackerMap] WebSocket connection encountered an issue (likely sandboxed preview/proxy environment). Falling back to automatic REST polling...', err);
        socket.close();
      };
    };

    connectWS();

    // Setup initial backup polling interval just in case
    pollingInterval = setInterval(fetchLatestLocations, 6000);

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      clearTimeout(reconnectTimeout);
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [tenantId]);

  // Handle employee locate button click
  const locateEmployee = (emp) => {
    if (emp.lat && emp.lng) {
      setMapCenter([emp.lat, emp.lng]);
      setMapZoom(16);
      setSelectedEmpId(emp.userId);
    }
  };

  const employeeList = Object.values(employees);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 bg-slate-50 rounded-3xl overflow-hidden border border-slate-100 p-6 shadow-xs">
      
      {/* LEFT COLUMN: ACTIVE EMPLOYEES PANEL */}
      <div className="lg:col-span-1 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-violet-600" />
            <h3 className="font-extrabold text-slate-800 text-sm tracking-tight">Xodimlar Live</h3>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 font-mono">
            {employeeList.length} faol
          </span>
        </div>

        {/* WebSocket Live Status Badge */}
        <div className="flex items-center gap-2 text-xs p-2.5 rounded-xl border bg-slate-50/50">
          <span className="relative flex h-2 w-2">
            {wsStatus === 'open' ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </>
            ) : wsStatus === 'connecting' ? (
              <>
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
              </>
            ) : (
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
            )}
          </span>
          <span className="font-semibold text-slate-600">
            {wsStatus === 'open' ? (
              <span className="text-emerald-600">Jonli aloqa ulangan</span>
            ) : wsStatus === 'connecting' ? (
              <span className="text-amber-600">Ulanish jarayonida...</span>
            ) : (
              <span className="text-red-600">Aloqa uzildi, qayta ulanmoqda</span>
            )}
          </span>
        </div>

        {/* Scrollable employee location list */}
        <div className="flex flex-col gap-2 max-h-[350px] overflow-y-auto pr-1">
          {employeeList.length === 0 ? (
            <div className="text-center py-8 px-4 border border-dashed border-slate-200 rounded-xl">
              <ShieldAlert className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-400 font-medium leading-relaxed">
                Hozircha xaritada xodimlar joylashuvi aniqlanmadi. Xodim mobil ilovadan "GPS Yoqish" tugmasini bossa, bu yerda ko'rinadi.
              </p>
            </div>
          ) : (
            employeeList.map((emp) => {
              const isSelected = selectedEmpId === emp.userId;
              return (
                <div
                  key={emp.userId}
                  onClick={() => locateEmployee(emp)}
                  className={`p-3 rounded-xl border text-left transition duration-200 cursor-pointer flex flex-col gap-1.5 ${
                    isSelected
                      ? 'border-violet-600 bg-violet-50/30 ring-1 ring-violet-500/20'
                      : 'border-slate-100 bg-white hover:border-slate-200 hover:bg-slate-50/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-slate-700 block truncate max-w-[120px]">{emp.name}</span>
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                        emp.current_status === 'inside'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {emp.current_status === 'inside' ? 'Ichkarida' : 'Tashqarida'}
                    </span>
                  </div>
                  
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono">
                    <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                    <span className="truncate">{emp.lat?.toFixed(5)}, {emp.lng?.toFixed(5)}</span>
                  </div>

                  <div className="flex items-center justify-between mt-1 pt-1.5 border-t border-slate-50 text-[9px] text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      {emp.timestamp ? new Date(emp.timestamp).toLocaleTimeString() : 'Noma\'lum'}
                    </span>
                    <span className="text-violet-600 font-bold hover:underline">Xaritada topish &rarr;</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: REACT-LEAFLET LIVE MAP CONTAINER */}
      <div className="lg:col-span-3 h-[460px] relative rounded-2xl overflow-hidden border border-slate-100 shadow-sm">
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          scrollWheelZoom={true}
          className="w-full h-full z-10"
        >
          {/* Custom recenter helper */}
          <MapRecenterHelper center={mapCenter} zoom={mapZoom} />

          {/* OpenStreetMap TileLayer with high quality graphics */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* Render Geofence Buildings on the Map */}
          {buildings.map((b) => (
            <React.Fragment key={`b-${b.id}`}>
              {/* Geofence circular area */}
              <Circle
                center={[b.latitude, b.longitude]}
                radius={b.radius_meters}
                pathOptions={{
                  color: '#d97706', // amber-600
                  fillColor: '#fef3c7', // amber-100
                  fillOpacity: 0.35,
                  weight: 2
                }}
              />
              {/* Geofence central marker */}
              <Marker position={[b.latitude, b.longitude]} icon={BuildingIcon}>
                <Popup>
                  <div className="p-1">
                    <span className="font-extrabold text-xs text-slate-800 block mb-0.5">🏛️ {b.name}</span>
                    <span className="text-[10px] text-amber-600 font-bold font-mono">GEOFENCE HUDUDI: {b.radius_meters}m</span>
                  </div>
                </Popup>
              </Marker>
            </React.Fragment>
          ))}

          {/* Render Real-time Tracked Employees */}
          {employeeList.map((emp) => (
            <Marker
              key={`emp-${emp.userId}`}
              position={[emp.lat, emp.lng]}
              icon={emp.current_status === 'inside' ? EmployeeInsideIcon : EmployeeOutsideIcon}
            >
              <Popup>
                <div className="p-1 flex flex-col gap-1 min-w-[140px]">
                  <span className="font-extrabold text-xs text-slate-800">👤 {emp.name}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-400">Holat:</span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                        emp.current_status === 'inside'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {emp.current_status === 'inside' ? 'Hokimiyat binosida' : 'Tashqarida (Yo\'lda)'}
                    </span>
                  </div>
                  <span className="text-[9px] text-slate-400 font-mono mt-0.5 block">
                    📍 Koord: {emp.lat?.toFixed(5)}, {emp.lng?.toFixed(5)}
                  </span>
                  {emp.timestamp && (
                    <span className="text-[8px] text-slate-400 block border-t pt-1 mt-1 font-mono">
                      Yuborildi: {new Date(emp.timestamp).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Legend Overlay inside Map */}
        <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-xs px-3.5 py-2.5 rounded-xl shadow-md text-xs font-semibold text-slate-600 z-50 flex flex-wrap gap-4 border border-slate-100">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-amber-500 rounded-full inline-block animate-pulse"></span>
            <span className="text-[10px] text-slate-500">🏛️ Idoralar (Geofence)</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block"></span>
            <span className="text-[10px] text-slate-500">👤 Bino ichidagi xodim</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-blue-500 rounded-full inline-block"></span>
            <span className="text-[10px] text-slate-500">👤 Tashqaridagi xodim</span>
          </span>
        </div>
      </div>
    </div>
  );
}
