import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Clock,
  MapPin,
  Camera,
  Activity,
  UserCheck,
  Calendar,
  AlertCircle,
  HelpCircle,
  Play,
  Compass,
  CheckCircle,
  Map,
  Settings as SettingsIcon,
  Battery,
  Zap,
  Radio
} from 'lucide-react';
import { User, Building, AttendanceLog } from '../types';
import MapComponent from './MapComponent';
import FaceScanner from './FaceScanner';

interface EmployeeCabinetProps {
  userId: number;
  currentUser?: User | null;
  onUserUpdate?: (updatedUser: User) => void;
}

export default function EmployeeCabinet({ userId, currentUser, onUserUpdate }: EmployeeCabinetProps) {
  // Data States
  const [user, setUser] = useState<User | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);

  // Simulation GPS States
  const [currentLat, setCurrentLat] = useState<number>(41.5540); // close to To'rtko'l tumani hokimiyati (41.5562)
  const [currentLng, setCurrentLng] = useState<number>(61.0200);

  // Hardware/Status States
  const [gpsStatus, setGpsStatus] = useState<'searching' | 'active' | 'error'>('searching');
  const [gpsMode, setGpsMode] = useState<'active' | 'idle'>('active');
  const [cameraStatus, setCameraStatus] = useState<'checking' | 'active' | 'denied'>('checking');
  const [trackingResult, setTrackingResult] = useState<any | null>(null);

  // Active overlays
  const [showFaceScanner, setShowFaceScanner] = useState(false);
  const [activeBuildingForFace, setActiveBuildingForFace] = useState<{ id: number; name: string } | null>(null);

  // Profile Settings Form
  const [currentName, setCurrentName] = useState('');
  const [currentUsername, setCurrentUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);

  // Messages
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch initial employee cabinet data
  const fetchEmployeeData = async () => {
    try {
      const userRes = await fetch('/api/tenants'); // we need to know user first
      // Let's get user from tenant-users
      const res = await fetch(`/api/users/1`); // demo tenant = 1
      if (res.ok) {
        const usersList: User[] = await res.json();
        const found = usersList.find((u) => u.id === userId);
        if (found) {
          setUser(found);
          // Set initial coordinates near first building to make simulation fun
          setCurrentLat(41.5545);
          setCurrentLng(61.0205);
        }
      }

      const buildingsRes = await fetch(`/api/buildings/1`);
      if (buildingsRes.ok) setBuildings(await buildingsRes.json());

      const logsRes = await fetch(`/api/logs/1`);
      if (logsRes.ok) {
        const allLogs: AttendanceLog[] = await logsRes.json();
        // filter for this user
        setLogs(allLogs.filter((l) => l.user_id === userId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchEmployeeData();

    // Check camera permission initially
    navigator.mediaDevices.getUserMedia({ video: true })
      .then((s) => {
        setCameraStatus('active');
        s.getTracks().forEach((t) => t.stop());
      })
      .catch(() => {
        setCameraStatus('denied');
      });

    // Simulated GPS initial check
    setTimeout(() => {
      setGpsStatus('active');
    }, 1200);
  }, [userId]);

  // Sync profile editing inputs when current user changes
  useEffect(() => {
    if (currentUser) {
      setCurrentName(currentUser.name || '');
      setCurrentUsername(currentUser.username || '');
      setCurrentPassword(currentUser.password || '');
    }
  }, [currentUser]);

  // Update employee credentials
  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/users/update-credentials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          name: currentName.trim(),
          newUsername: currentUsername.trim(),
          newPassword: currentPassword.trim()
        })
      });

      if (res.ok) {
        const data = await res.json();
        setSuccessMsg('Sizning hisob ma\'lumotlaringiz muvaffaqiyatli o\'zgartirildi!');
        if (onUserUpdate) {
          onUserUpdate(data.user);
        }
        setUser(data.user);
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        const errData = await res.json();
        setErrorMsg(errData.error || 'Hisobni yangilashda xatolik yuz berdi.');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg('Server bilan bog\'lanishda xatolik.');
    }
  };

  // Track location API request
  const handleTrackLocation = async (lat: number, lng: number) => {
    setCurrentLat(lat);
    setCurrentLng(lng);
    setGpsStatus('searching');

    try {
      const res = await fetch('/api/attendance/track-location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, lat, lng })
      });

      setGpsStatus('active');

      if (res.ok) {
        const data = await res.json();
        setTrackingResult(data);

        // Update local user status in UI if changed
        if (user) {
          setUser({ ...user, current_status: data.newStatus });
        }

        if (data.statusChanged) {
          if (data.action === 'enter') {
            setSuccessMsg(`🚀 Diqqat! Siz ${data.buildingName} hududiga kirdingiz.`);
            if (data.requireFaceID) {
              setActiveBuildingForFace({ id: data.buildingId, name: data.buildingName });
              setShowFaceScanner(true);
            }
          } else if (data.action === 'exit') {
            setErrorMsg(`⚠️ Ogohlantirish! Siz nazorat hududini tark etdingiz. Telegram ogohlantirish guruhga yuborildi!`);
            setTimeout(() => setErrorMsg(''), 6000);
          }
          // Refresh logs
          const logsRes = await fetch(`/api/logs/1`);
          if (logsRes.ok) {
            const allLogs: AttendanceLog[] = await logsRes.json();
            setLogs(allLogs.filter((l) => l.user_id === userId));
          }
        } else {
          // No status change but check if face is still needed
          if (data.requireFaceID && data.buildingId) {
            setActiveBuildingForFace({ id: data.buildingId, name: data.buildingName });
            setShowFaceScanner(true);
          }
        }
      }
    } catch (err) {
      setGpsStatus('error');
      console.error(err);
    }
  };

  // Helper to place user inside the building (simulation shortcut)
  const jumpToBuilding = (building: Building) => {
    // Exact building coordinate
    handleTrackLocation(building.latitude, building.longitude);
  };

  // Helper to place user outside all buildings
  const jumpOutside = () => {
    // Desert or empty coordinate away from buildings
    handleTrackLocation(41.5400, 61.0000);
  };

  // Callback when Face ID scanner successfully finishes
  const handleFaceVerified = async () => {
    setShowFaceScanner(false);
    setActiveBuildingForFace(null);
    setSuccessMsg('Face ID muvaffaqiyatli tasdiqlandi. Bugungi ish kuningiz faollashtirildi!');
    setTimeout(() => setSuccessMsg(''), 5000);

    // Refresh data
    fetchEmployeeData();
  };

  // Calculations for worked hours
  const calculateHoursWorkedToday = () => {
    // Simulated calculation from enter to exit logs
    // Filter face_verified or enter logs for today
    const today = new Date().toDateString();
    const todayLogs = logs.filter((l) => new Date(l.created_at).toDateString() === today);

    if (todayLogs.length === 0) return '00:00';

    // Find first 'enter' or 'face_verified' and last 'exit'
    const enters = todayLogs.filter((l) => l.action_type === 'enter' || l.action_type === 'face_verified')
      .map((l) => new Date(l.created_at).getTime());
    const exits = todayLogs.filter((l) => l.action_type === 'exit')
      .map((l) => new Date(l.created_at).getTime());

    if (enters.length === 0) return '00:00';

    const firstIn = Math.min(...enters);
    const lastOut = exits.length > 0 ? Math.max(...exits) : Date.now();

    const diffMs = lastOut - firstIn;
    const diffHrs = Math.floor(diffMs / 3600000);
    const diffMins = Math.floor((diffMs % 3600000) / 60000);

    const formattedHrs = diffHrs < 10 ? `0${diffHrs}` : diffHrs;
    const formattedMins = diffMins < 10 ? `0${diffMins}` : diffMins;

    return `${formattedHrs}:${formattedMins}`;
  };

  if (!user) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-100 shadow-sm text-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-500 text-sm">Xodim ma'lumotlari yuklanmoqda...</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Alert Overlays */}
      {showFaceScanner && activeBuildingForFace && (
        <FaceScanner
          userId={user.id}
          buildingId={activeBuildingForFace.id}
          buildingName={activeBuildingForFace.name}
          onVerificationComplete={handleFaceVerified}
          onCancel={() => {
            setShowFaceScanner(false);
            setActiveBuildingForFace(null);
          }}
        />
      )}

      {/* Main Status messages */}
      <div className="lg:col-span-3 flex flex-col gap-3">
        {successMsg && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 text-sm shadow-sm animate-bounce">
            <CheckCircle className="w-5 h-5 text-emerald-500" />
            <span className="font-medium">{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl flex items-center gap-2 text-sm shadow-sm">
            <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
            <span className="font-medium">{errorMsg}</span>
          </div>
        )}
      </div>

      {/* LEFT COL: Personal Dashboard & Stat Cards */}
      <div className="flex flex-col gap-6">
        {/* User Card */}
        <div className="bg-white p-5 rounded-xl border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.05)] flex flex-col items-center text-center">
          <div className="w-20 h-20 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center text-2xl font-extrabold border-4 border-blue-100">
            {user.name.substring(0, 2).toUpperCase()}
          </div>
          <h4 className="text-base font-extrabold text-slate-800 mt-4">{user.name}</h4>
          <p className="text-xs text-slate-400 font-mono mt-0.5">{user.email}</p>

          <div className="mt-4 flex flex-col gap-2 items-center">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 border border-[#e2e8f0]">
              <UserCheck className="w-4 h-4 text-slate-400" />
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Roli: Xodim</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-blue-700">
              <Clock className="w-4.5 h-4.5 text-blue-500 animate-pulse" />
              <span className="text-[10px] font-extrabold uppercase tracking-wider">
                Ish rejimi: {user.shift_start || '09:00'} - {user.shift_end || '18:00'}
              </span>
            </div>
          </div>

          <hr className="w-full border-[#f1f5f9] my-5" />

          {/* Current Geofence Status */}
          <div className="w-full flex flex-col gap-2">
            <div className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-[#e2e8f0]">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-semibold text-slate-500">Joriy Status:</span>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                  user.current_status === 'inside'
                    ? 'bg-[#22c55e] text-white shadow-sm'
                    : 'bg-[#ef4444] text-white shadow-sm'
                }`}
              >
                <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                {user.current_status === 'inside' ? 'Ichkarida' : 'Tashqarida'}
              </span>
            </div>

            {/* Current GPS tracking mode status row */}
            <div className="w-full flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-[#e2e8f0]">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-semibold text-slate-500">GPS Rejimi:</span>
              </div>
              {gpsMode === 'active' ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500 text-white shadow-sm flex items-center gap-1 animate-pulse">
                  <span className="w-1.5 h-1.5 bg-white rounded-full animate-ping" />
                  Active Tracking
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500 text-white shadow-sm flex items-center gap-1">
                  <Battery className="w-3 h-3 fill-white" />
                  Battery Saver
                </span>
              )}
            </div>
          </div>

          {/* Collapsible settings button */}
          <button
            onClick={() => setShowSettingsPanel(!showSettingsPanel)}
            className="mt-3 w-full text-xs font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 transition py-2.5 px-3 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer border border-blue-100"
          >
            <SettingsIcon className="w-3.5 h-3.5" />
            {showSettingsPanel ? "Sozlamalarni yopish" : "Login & Parolni o'zgartirish"}
          </button>

          {/* Settings Form */}
          {showSettingsPanel && (
            <form onSubmit={handleUpdateAccount} className="w-full mt-4 p-3 rounded-lg border border-slate-100 bg-slate-50/50 flex flex-col gap-3 text-left animate-fade-in">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Hisob ma'lumotlari</span>
              
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  To'liq ismingiz
                </label>
                <input
                  type="text"
                  required
                  value={currentName}
                  onChange={(e) => setCurrentName(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 bg-white transition text-slate-700 font-semibold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Kirish Logini (Username)
                </label>
                <input
                  type="text"
                  required
                  value={currentUsername}
                  onChange={(e) => setCurrentUsername(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 bg-white transition text-slate-700 font-mono font-semibold"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Yangi Parol
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-blue-500 bg-white transition text-slate-700 font-mono"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-3 rounded-lg shadow-sm text-xs transition flex items-center justify-center gap-1.5 cursor-pointer mt-1"
              >
                <CheckCircle className="w-3.5 h-3.5" /> Saqlash
              </button>
            </form>
          )}
        </div>

        {/* WORK TIME REPORTS */}
        <div className="bg-white p-5 rounded-xl border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.05)] flex flex-col gap-4">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ish vaqti hisoboti</h4>

          <div className="grid grid-cols-1 gap-3">
            {/* Today */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 p-4 rounded-lg flex justify-between items-center">
              <div>
                <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Bugun ishladi</p>
                <h3 className="text-2xl font-extrabold text-blue-700 mt-0.5">{calculateHoursWorkedToday()}</h3>
              </div>
              <Clock className="w-8 h-8 text-blue-300 stroke-1.5" />
            </div>

            {/* Weekly/Monthly Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 rounded-lg border border-[#e2e8f0] bg-slate-50/50">
                <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Haftalik jami</p>
                <h4 className="text-base font-bold text-slate-700 mt-1">38 soat</h4>
                <p className="text-[9px] text-emerald-600 font-semibold mt-0.5">✓ Reja 100%</p>
              </div>

              <div className="p-4 rounded-lg border border-[#e2e8f0] bg-slate-50/50">
                <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">Oylik jami</p>
                <h4 className="text-base font-bold text-slate-700 mt-1">162 soat</h4>
                <p className="text-[9px] text-slate-400 mt-0.5">Iyul oyi uchun</p>
              </div>
            </div>
          </div>
        </div>

        {/* HARDWARE/SENSORS MONITOR */}
        <div className="bg-white p-5 rounded-xl border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.05)] flex flex-col gap-4">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Datchiklar statusi</h4>

          <div className="flex flex-col gap-3">
            {/* GPS Sensor */}
            <div className="flex flex-col gap-2.5 p-3 rounded-xl border border-[#f1f5f9] hover:border-[#e2e8f0] transition">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-lg ${gpsStatus === 'active' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                    <Compass className="w-4 h-4 animate-spin-slow" />
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-slate-700">GPS Sensor</h5>
                    <p className="text-[10px] text-slate-400 mt-0.5">Joylashuv koordinatasi</p>
                  </div>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  gpsStatus === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}>
                  {gpsStatus === 'active' ? 'Faol (GPS)' : 'Aniqlanmoqda'}
                </span>
              </div>

              {/* Dynamic Tracking Mode Indicators/Controls */}
              <div className="border-t border-slate-50 pt-2.5 mt-1 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Kuzatuv Rejimi</span>
                  {gpsMode === 'active' ? (
                    <span className="flex items-center gap-1 text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full animate-pulse">
                      <Zap className="w-2.5 h-2.5 fill-emerald-500" /> Active Tracking
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[9px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                      <Battery className="w-2.5 h-2.5 fill-amber-500" /> Battery Saver
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setGpsMode('active')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                      gpsMode === 'active'
                        ? 'bg-violet-600 text-white shadow-sm border border-violet-600'
                        : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <Radio className="w-3 h-3" /> Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setGpsMode('idle')}
                    className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all flex items-center justify-center gap-1 cursor-pointer ${
                      gpsMode === 'idle'
                        ? 'bg-amber-500 text-white shadow-sm border border-amber-500'
                        : 'bg-white border border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <Battery className="w-3 h-3" /> Saver
                  </button>
                </div>

                <p className="text-[9px] text-slate-400 font-medium leading-relaxed">
                  {gpsMode === 'active' ? (
                    <span className="text-emerald-600 font-semibold">⚡ Yuqori aniqlik: Har 5 soniyada koordinata yangilanadi.</span>
                  ) : (
                    <span className="text-amber-600 font-semibold">🔋 Tejamkorlik: Kamroq quvvat va intervalgacha kuzatuv.</span>
                  )}
                </p>
              </div>
            </div>

            {/* Camera Sensor */}
            <div className="flex items-center justify-between p-3 rounded-lg border border-[#f1f5f9] hover:border-[#e2e8f0] transition">
              <div className="flex items-center gap-2.5">
                <div className={`p-2 rounded-lg ${cameraStatus === 'active' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-slate-700">Kamera & Biometrika</h5>
                  <p className="text-[10px] text-slate-400 mt-0.5">Face ID uchun kamera</p>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                cameraStatus === 'active' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                {cameraStatus === 'active' ? 'Ruxsat berilgan' : 'Simulyatorda'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* MIDDLE & RIGHT COL: GPS Simulation map & Actions */}
      <div className="lg:col-span-2 flex flex-col gap-6">
        {/* INTERACTIVE GPS SIMULATION MAP */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h4 className="text-base font-semibold text-slate-800">Geolocatsiya Simulyatori xaritasi</h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Xaritani xohlagan joyingizga bosing. Bu sizning (xodimning) haqiqiy yurgandagi GPS harakatlaringizni to'liq simulyatsiya qiladi.
              </p>
            </div>
            {/* Coordinates display badge */}
            <span className="font-mono text-[10px] bg-slate-100 px-2.5 py-1 rounded text-slate-500">
              GPS: {currentLat.toFixed(5)}, {currentLng.toFixed(5)}
            </span>
          </div>

          <MapComponent
            buildings={buildings}
            employeePosition={{ lat: currentLat, lng: currentLng }}
            onMapClick={handleTrackLocation}
          />

          {/* Quick Shortcuts for Simulation */}
          <div className="flex flex-col gap-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Tezkor GPS ko'chirish tugmalari (Test qilish uchun):</p>
            <div className="flex items-center gap-2 flex-wrap">
              {buildings.map((building) => (
                <button
                  key={building.id}
                  onClick={() => jumpToBuilding(building)}
                  className="px-3 py-2 text-xs font-semibold bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-xl transition flex items-center gap-1"
                >
                  <Play className="w-3 h-3 fill-blue-600" /> "{building.name}" bino ichiga kirish
                </button>
              ))}
              <button
                onClick={jumpOutside}
                className="px-3 py-2 text-xs font-semibold bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-xl transition flex items-center gap-1"
              >
                <Map className="w-3 h-3" /> Tashqariga chiqish (Desert)
              </button>
            </div>
          </div>
        </div>

        {/* RECENT ATTENDANCE HISTORY FOR USER */}
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-4">
          <h4 className="text-base font-semibold text-slate-800">Sizning bugungi davomat jurnalingiz</h4>

          <div className="flex flex-col gap-3 max-h-[300px] overflow-y-auto pr-1">
            {logs.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-sm">Bugun hech qanday davomat loglari qayd etilmadi.</div>
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between p-3.5 rounded-xl border border-slate-50 hover:border-slate-100 bg-slate-50/50 transition"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs ${
                        log.action_type === 'enter'
                          ? 'bg-emerald-50 text-emerald-600'
                          : log.action_type === 'face_verified'
                          ? 'bg-blue-50 text-blue-600'
                          : 'bg-rose-50 text-rose-600'
                      }`}
                    >
                      {log.action_type === 'enter' ? 'IN' : log.action_type === 'face_verified' ? 'ID' : 'OUT'}
                    </div>

                    <div>
                      <h5 className="text-sm font-semibold text-slate-700 capitalize">
                        {log.action_type === 'enter'
                          ? 'Hududga kirish qayd etildi'
                          : log.action_type === 'face_verified'
                          ? 'Face ID biometrika tasdiqlandi'
                          : 'Hududdan chiqish qayd etildi'}
                      </h5>
                      <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-300" /> {log.buildingName || 'Hududdan tashqari'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-mono font-medium text-slate-600">
                      {new Date(log.created_at).toLocaleTimeString('uz-UZ', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                      })}
                    </p>
                    <p className="text-[10px] text-slate-300 mt-0.5">
                      {new Date(log.created_at).toLocaleDateString('uz-UZ')}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
