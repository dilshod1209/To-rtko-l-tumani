import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  MapPin,
  Clock,
  Settings as SettingsIcon,
  Plus,
  Trash2,
  Pencil,
  X,
  Send,
  AlertCircle,
  TrendingUp,
  Map,
  RotateCcw,
  UserCheck,
  BarChart3
} from 'lucide-react';
import { User, Building, AttendanceLog, Settings } from '../types';
import MapComponent from './MapComponent';
import LiveTrackerMap from './LiveTrackerMap';
import MonthlyReportChart from './MonthlyReportChart';

interface AdminPanelProps {
  tenantId: number;
  currentUser?: User | null;
  onUserUpdate?: (updatedUser: User) => void;
}

export default function AdminPanel({ tenantId, currentUser, onUserUpdate }: AdminPanelProps) {
  // Data State
  const [users, setUsers] = useState<User[]>([]);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);

  // Form States
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingRadius, setNewBuildingRadius] = useState(50);
  const [newBuildingLat, setNewBuildingLat] = useState<number | null>(null);
  const [newBuildingLng, setNewBuildingLng] = useState<number | null>(null);

  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserRole, setNewUserRole] = useState<'admin' | 'employee'>('employee');
  const [newUserShiftStart, setNewUserShiftStart] = useState('09:00');
  const [newUserShiftEnd, setNewUserShiftEnd] = useState('18:00');

  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [workStartTime, setWorkStartTime] = useState('09:00');

  // Edit User States
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserName, setEditUserName] = useState('');
  const [editUserEmail, setEditUserEmail] = useState('');
  const [editUserPhone, setEditUserPhone] = useState('');
  const [editUserRole, setEditUserRole] = useState<'admin' | 'employee'>('employee');
  const [editUserShiftStart, setEditUserShiftStart] = useState('09:00');
  const [editUserShiftEnd, setEditUserShiftEnd] = useState('18:00');
  const [editUserUsername, setEditUserUsername] = useState('');
  const [editUserPassword, setEditUserPassword] = useState('');

  // Account tab fields
  const [currentName, setCurrentName] = useState('');
  const [currentUsername, setCurrentUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');

  // UI States
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'reports' | 'buildings' | 'employees' | 'settings' | 'account'>('overview');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');

  // Custom Deletion Confirm Dialog States
  const [deletingUserId, setDeletingUserId] = useState<number | null>(null);
  const [deletingBuildingId, setDeletingBuildingId] = useState<number | null>(null);

  // Initialize account settings form
  useEffect(() => {
    if (currentUser) {
      setCurrentName(currentUser.name || '');
      setCurrentUsername(currentUser.username || '');
      setCurrentPassword(currentUser.password || '');
    }
  }, [currentUser]);

  // Fetch all data
  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, buildingsRes, logsRes, settingsRes] = await Promise.all([
        fetch(`/api/users/${tenantId}`),
        fetch(`/api/buildings/${tenantId}`),
        fetch(`/api/logs/${tenantId}`),
        fetch(`/api/settings/${tenantId}`)
      ]);

      if (usersRes.ok) setUsers(await usersRes.json());
      if (buildingsRes.ok) setBuildings(await buildingsRes.json());
      if (logsRes.ok) setLogs(await logsRes.json());
      if (settingsRes.ok) {
        const settingsData = await settingsRes.json();
        setSettings(settingsData);
        setBotToken(settingsData.telegram_bot_token || '');
        setChatId(settingsData.telegram_chat_id || '');
        setWorkStartTime(settingsData.work_start_time || '09:00');
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
      setErrorMessage('Ma\'lumotlarni yuklashda xatolik yuz berdi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    // Set periodic polling for Live Feed logs
    const interval = setInterval(() => {
      fetch(`/api/logs/${tenantId}`)
        .then((res) => res.json())
        .then((data) => setLogs(data))
        .catch((err) => console.error('Polling error:', err));

      fetch(`/api/users/${tenantId}`)
        .then((res) => res.json())
        .then((data) => setUsers(data))
        .catch((err) => console.error('Polling error:', err));
    }, 4000);

    return () => clearInterval(interval);
  }, [tenantId]);

  // Handle map click to select building coordinates
  const handleMapClick = (lat: number, lng: number) => {
    setNewBuildingLat(lat);
    setNewBuildingLng(lng);
    setSuccessMessage(`Koordinatalar tanlandi: Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`);
    setTimeout(() => setSuccessMessage(''), 3000);
  };

  // Add new building
  const handleAddBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBuildingName || !newBuildingLat || !newBuildingLng) {
      setErrorMessage('Iltimos, obyekt nomini kiriting va xaritadan joylashuvni belgilang.');
      return;
    }

    try {
      const res = await fetch('/api/buildings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: tenantId,
          name: newBuildingName,
          latitude: newBuildingLat,
          longitude: newBuildingLng,
          radius_meters: newBuildingRadius
        })
      });

      if (res.ok) {
        const added = await res.json();
        setBuildings([...buildings, added]);
        setNewBuildingName('');
        setNewBuildingLat(null);
        setNewBuildingLng(null);
        setNewBuildingRadius(50);
        setSuccessMessage('Yangi nazorat ostidagi bino muvaffaqiyatli qo\'shildi!');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        setErrorMessage('Binoni saqlashda xatolik yuz berdi.');
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Server bilan bog\'lanishda xatolik.');
    }
  };

  // Delete building click
  const handleDeleteBuildingClick = (id: number) => {
    setDeletingBuildingId(id);
  };

  // Confirm delete building
  const handleConfirmDeleteBuilding = async () => {
    if (!deletingBuildingId) return;
    try {
      const res = await fetch(`/api/buildings/${deletingBuildingId}`, { method: 'DELETE' });
      if (res.ok) {
        setBuildings(buildings.filter((b) => b.id !== deletingBuildingId));
        setSuccessMessage('Bino o\'chirildi.');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        setErrorMessage('Binoni o\'chirishda xatolik.');
        setTimeout(() => setErrorMessage(''), 3000);
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Server xatosi.');
      setTimeout(() => setErrorMessage(''), 3000);
    } finally {
      setDeletingBuildingId(null);
    }
  };

  // Add user
  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName || !newUserEmail) {
      setErrorMessage('Iltimos, ism va email manzilini kiriting.');
      return;
    }

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: tenantId,
          name: newUserName,
          email: newUserEmail,
          phone: newUserPhone,
          role: newUserRole,
          shift_start: newUserShiftStart,
          shift_end: newUserShiftEnd
        })
      });

      if (res.ok) {
        const added = await res.json();
        setUsers([...users, added]);
        setNewUserName('');
        setNewUserEmail('');
        setNewUserPhone('');
        setNewUserRole('employee');
        setNewUserShiftStart('09:00');
        setNewUserShiftEnd('18:00');
        setSuccessMessage('Xodim muvaffaqiyatli ro\'yxatga olindi!');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        const errData = await res.json();
        setErrorMessage(errData.error || 'Xodimni qo\'shishda xatolik yuz berdi.');
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Server xatosi.');
    }
  };

  // Delete user click
  const handleDeleteUserClick = (id: number) => {
    // Prevent deleting self
    if (currentUser && currentUser.id === id) {
      setErrorMessage('Siz o\'zingizning administrator hisobingizni o\'chira olmaysiz.');
      setTimeout(() => setErrorMessage(''), 4000);
      return;
    }
    setDeletingUserId(id);
  };

  // Confirm delete user
  const handleConfirmDeleteUser = async () => {
    if (!deletingUserId) return;
    try {
      const res = await fetch(`/api/users/${deletingUserId}`, { method: 'DELETE' });
      if (res.ok) {
        setUsers(users.filter((u) => u.id !== deletingUserId));
        setSuccessMessage('Xodim muvaffaqiyatli o\'chirildi.');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        const errData = await res.json();
        setErrorMessage(errData.error || 'Xodimni o\'chirishda xatolik.');
        setTimeout(() => setErrorMessage(''), 3000);
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Server xatosi.');
      setTimeout(() => setErrorMessage(''), 3000);
    } finally {
      setDeletingUserId(null);
    }
  };

  // Start edit user
  const handleStartEdit = (user: User) => {
    setEditingUser(user);
    setEditUserName(user.name || '');
    setEditUserEmail(user.email || '');
    setEditUserPhone(user.phone || '');
    setEditUserRole(user.role || 'employee');
    setEditUserShiftStart(user.shift_start || '09:00');
    setEditUserShiftEnd(user.shift_end || '18:00');
    setEditUserUsername(user.username || '');
    setEditUserPassword(user.password || '');
  };

  // Save edited user
  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    if (!editUserName || !editUserEmail) {
      setErrorMessage('Iltimos, ism va email manzilini kiriting.');
      return;
    }

    try {
      const res = await fetch(`/api/users/${editingUser.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editUserName,
          email: editUserEmail,
          phone: editUserPhone,
          role: editUserRole,
          username: editUserUsername,
          password: editUserPassword,
          shift_start: editUserShiftStart,
          shift_end: editUserShiftEnd
        })
      });

      if (res.ok) {
        const updated = await res.json();
        setUsers(users.map((u) => u.id === updated.id ? updated : u));
        
        // If the admin is editing their own user profile, update it in parent
        if (currentUser && currentUser.id === updated.id && onUserUpdate) {
          onUserUpdate(updated);
        }

        setEditingUser(null);
        setSuccessMessage('Xodim ma\'lumotlari muvaffaqiyatli yangilandi!');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        const errData = await res.json();
        setErrorMessage(errData.error || 'Xodimni tahrirlashda xatolik yuz berdi.');
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Server xatosi.');
    }
  };

  // Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: tenantId,
          telegram_bot_token: botToken,
          telegram_chat_id: chatId,
          work_start_time: workStartTime
        })
      });

      if (res.ok) {
        setSuccessMessage('Tizim sozlamalari muvaffaqiyatli saqlandi!');
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        setErrorMessage('Sozlamalarni saqlashda muammo.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Reset system for test
  const handleResetSystem = async () => {
    if (!window.confirm('Barcha simulyatsiya qilingan holatlarni dastlabki tashqi (outside) statusga o\'tkazishni va davomat jurnali demo holatiga qaytarishni xohlaysizmi?')) return;
    try {
      const res = await fetch('/api/admin/reset-db', { method: 'POST' });
      if (res.ok) {
        setSuccessMessage('Tizim boshlang\'ich holatga muvaffaqiyatli qaytarildi.');
        fetchData();
        setTimeout(() => setSuccessMessage(''), 3000);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Update admin credentials
  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    setErrorMessage('');
    setSuccessMessage('');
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
        setSuccessMessage('Hisob ma\'lumotlari muvaffaqiyatli o\'zgartirildi!');
        if (onUserUpdate) {
          onUserUpdate(data.user);
        }
        setTimeout(() => setSuccessMessage(''), 3000);
      } else {
        const errData = await res.json();
        setErrorMessage(errData.error || 'Hisobni yangilashda xatolik.');
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Server bilan bog\'lanishda xatolik.');
    }
  };

  // Calculations for cards
  const totalEmployees = users.filter((u) => u.role === 'employee').length;
  const employeesInside = users.filter((u) => u.role === 'employee' && u.current_status === 'inside').length;
  const employeesOutside = totalEmployees - employeesInside;

  // Check if a check-in log is late based on configured workStartTime
  const isLate = (createdAt: string) => {
    try {
      const logDate = new Date(createdAt);
      const hours = logDate.getHours();
      const minutes = logDate.getMinutes();

      const [limitHours, limitMinutes] = (workStartTime || '09:00').split(':').map(Number);
      
      if (hours > limitHours) return true;
      if (hours === limitHours && minutes > limitMinutes) return true;
    } catch (e) {
      console.error('Error parsing isLate:', e);
    }
    return false;
  };

  // Filter logs by date range (sandan sangacha)
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      if (!log.created_at) return true;
      const logDate = new Date(log.created_at);
      
      // Clear hours/minutes for day-level comparison
      const logDateTime = new Date(logDate.getFullYear(), logDate.getMonth(), logDate.getDate()).getTime();

      if (filterDateFrom) {
        const fromDate = new Date(filterDateFrom);
        const fromDateTime = new Date(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate()).getTime();
        if (logDateTime < fromDateTime) return false;
      }

      if (filterDateTo) {
        const toDate = new Date(filterDateTo);
        const toDateTime = new Date(toDate.getFullYear(), toDate.getMonth(), toDate.getDate()).getTime();
        if (logDateTime > toDateTime) return false;
      }

      return true;
    });
  }, [logs, filterDateFrom, filterDateTo]);

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Sleek Sidebar Navigation */}
      <aside className="w-full lg:w-64 bg-[#0f172a] text-[#f8fafc] rounded-2xl flex flex-col shrink-0 overflow-hidden shadow-lg border border-slate-800 self-stretch">
        <div className="p-5 border-b border-slate-800/60 flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-tr from-violet-600 to-amber-400 rounded-lg flex items-center justify-center font-extrabold text-white text-base">J</div>
          <span className="text-lg font-bold tracking-tight">Jibble Boshqaruv</span>
        </div>
        <nav className="flex flex-row lg:flex-col p-3 gap-1 overflow-x-auto lg:overflow-x-visible">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-3 rounded-xl text-sm font-medium transition flex items-center gap-3 shrink-0 lg:w-full ${
              activeTab === 'overview'
                ? 'bg-[#1e293b] text-amber-400 border-l-4 border-amber-400 pl-3'
                : 'text-[#94a3b8] hover:bg-[#1e293b]/40 hover:text-[#f8fafc]'
            }`}
          >
            <TrendingUp className="w-4 h-4 text-violet-400" />
            <span>Boshqaruv paneli</span>
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-3 rounded-xl text-sm font-medium transition flex items-center gap-3 shrink-0 lg:w-full ${
              activeTab === 'reports'
                ? 'bg-[#1e293b] text-amber-400 border-l-4 border-amber-400 pl-3'
                : 'text-[#94a3b8] hover:bg-[#1e293b]/40 hover:text-[#f8fafc]'
            }`}
          >
            <BarChart3 className="w-4 h-4 text-violet-400" />
            <span>Oylik Davomat Hisoboti</span>
          </button>
          <button
            onClick={() => setActiveTab('buildings')}
            className={`px-4 py-3 rounded-xl text-sm font-medium transition flex items-center gap-3 shrink-0 lg:w-full ${
              activeTab === 'buildings'
                ? 'bg-[#1e293b] text-amber-400 border-l-4 border-amber-400 pl-3'
                : 'text-[#94a3b8] hover:bg-[#1e293b]/40 hover:text-[#f8fafc]'
            }`}
          >
            <Map className="w-4 h-4 text-violet-400" />
            <span>Binolar & Hududlar</span>
          </button>
          <button
            onClick={() => setActiveTab('employees')}
            className={`px-4 py-3 rounded-xl text-sm font-medium transition flex items-center gap-3 shrink-0 lg:w-full ${
              activeTab === 'employees'
                ? 'bg-[#1e293b] text-amber-400 border-l-4 border-amber-400 pl-3'
                : 'text-[#94a3b8] hover:bg-[#1e293b]/40 hover:text-[#f8fafc]'
            }`}
          >
            <Users className="w-4 h-4 text-violet-400" />
            <span>Xodimlar</span>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-3 rounded-xl text-sm font-medium transition flex items-center gap-3 shrink-0 lg:w-full ${
              activeTab === 'settings'
                ? 'bg-[#1e293b] text-amber-400 border-l-4 border-amber-400 pl-3'
                : 'text-[#94a3b8] hover:bg-[#1e293b]/40 hover:text-[#f8fafc]'
            }`}
          >
            <SettingsIcon className="w-4 h-4 text-violet-400" />
            <span>Sozlamalar</span>
          </button>
          <button
            onClick={() => setActiveTab('account')}
            className={`px-4 py-3 rounded-xl text-sm font-medium transition flex items-center gap-3 shrink-0 lg:w-full ${
              activeTab === 'account'
                ? 'bg-[#1e293b] text-amber-400 border-l-4 border-amber-400 pl-3'
                : 'text-[#94a3b8] hover:bg-[#1e293b]/40 hover:text-[#f8fafc]'
            }`}
          >
            <UserCheck className="w-4 h-4 text-violet-400" />
            <span>Hisobim (Profil)</span>
          </button>
        </nav>
        <div className="p-4 mt-auto border-t border-slate-800 hidden lg:block bg-[#0a0f1d]/55">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center font-bold text-xs text-slate-200">
              AD
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-200">Hokimiyat Admini</div>
              <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Super Admin</div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Workspace Panel */}
      <div className="flex-1 w-full flex flex-col gap-6">
        {/* Messages inside content pane */}
        {successMessage && (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl flex items-center gap-2 text-sm shadow-sm animate-fade-in">
            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></span>
            {successMessage}
          </div>
        )}
        {errorMessage && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl flex items-center gap-2 text-sm shadow-sm">
            <AlertCircle className="w-4 h-4 text-rose-500" />
            {errorMessage}
            <button onClick={() => setErrorMessage('')} className="ml-auto text-xs text-rose-400 hover:text-rose-600">Yopish</button>
          </div>
        )}

        {/* Demo reset option floating row */}
        <div className="flex justify-end lg:-mb-2">
          <button
            onClick={handleResetSystem}
            title="Tizimni dastlabki holatga qaytarish (Simulyatsiya uchun)"
            className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-600 bg-white hover:bg-red-50 rounded-xl border border-slate-200 shadow-sm flex items-center gap-1.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Demo Reset
          </button>
        </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Stat Cards */}
          <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl p-5 border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md">
              <div className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Xodimlar</div>
              <div className="text-3xl font-extrabold text-[#1e293b]">{totalEmployees}</div>
              <div className="mt-2 text-xs text-slate-400">+12 o'tgan oydan</div>
            </div>

            <div className="bg-white rounded-xl p-5 border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md">
              <div className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Ichkarida</div>
              <div className="text-3xl font-extrabold text-emerald-600">{employeesInside}</div>
              <div className="mt-2 text-xs text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#22c55e] inline-block animate-pulse"></span>
                Faol ish vaqti
              </div>
            </div>

            <div className="bg-white rounded-xl p-5 border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.05)] transition hover:shadow-md">
              <div className="text-slate-500 text-xs font-bold uppercase tracking-wider mb-1">Tashqarida</div>
              <div className="text-3xl font-extrabold text-rose-500">{employeesOutside}</div>
              <div className="mt-2 text-xs text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#ef4444] inline-block"></span>
                Tanaffus yoki yo'q
              </div>
            </div>
          </div>

          {/* Real-time GPS Tracking Live Map */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-sm flex flex-col gap-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-800 tracking-tight flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                  </span>
                  Real-vaqtda Xodimlarni Kuzatish Xaritasi (Live GPS Map)
                </h3>
                <p className="text-xs text-slate-400">Xodimlar o'z telefonlaridan GPS ma'lumotlarini jo'natganda, xaritadagi belgilar bir zumda yangilanadi. Geofence hududlari sarg'ish doirada ko'rsatiladi.</p>
              </div>
              <LiveTrackerMap tenantId={tenantId} />
            </div>
          </div>

          {/* Live Feed Log Grid */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.05)] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-[#e2e8f0] bg-slate-50 flex flex-col gap-3">
              <div className="flex justify-between items-center">
                <span className="font-bold text-sm text-[#1e293b]">Jonli Harakatlar (Live Feed)</span>
                <div className="flex items-center gap-1.5 bg-red-50 text-red-600 px-2 py-0.5 rounded-full border border-red-100/50">
                  <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse"></span>
                  <span className="text-[10px] font-bold uppercase tracking-wider">Jonli</span>
                </div>
              </div>

              {/* Date filters (sandan sangacha) */}
              <div className="grid grid-cols-2 gap-3 bg-white p-2.5 rounded-xl border border-slate-200 shadow-2xs">
                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">📅 Dan (from)</label>
                  <input
                    type="date"
                    value={filterDateFrom}
                    onChange={(e) => setFilterDateFrom(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-600 outline-none bg-slate-50 hover:bg-slate-100 p-2 rounded-lg border border-slate-200 transition"
                  />
                </div>
                <div>
                  <label className="block text-[9px] font-bold text-slate-400 uppercase tracking-wider mb-1">📅 Gacha (to)</label>
                  <input
                    type="date"
                    value={filterDateTo}
                    onChange={(e) => setFilterDateTo(e.target.value)}
                    className="w-full text-xs font-semibold text-slate-600 outline-none bg-slate-50 hover:bg-slate-100 p-2 rounded-lg border border-slate-200 transition"
                  />
                </div>
              </div>
            </div>

            <div className="divide-y divide-[#f1f5f9] max-h-[400px] overflow-y-auto">
              {filteredLogs.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">Harakatlar topilmadi yoki tanlangan sanada mavjud emas.</div>
              ) : (
                filteredLogs.map((log) => (
                  <div key={log.id} className="p-4 hover:bg-slate-50/50 transition text-slate-700">
                    <div className="flex justify-between items-start mb-1">
                      <span className="font-bold text-sm text-slate-800">{log.userName}</span>
                      <span className="text-slate-400 text-[10px] font-mono">
                        {new Date(log.created_at).toLocaleTimeString('uz-UZ', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit'
                        })}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex items-center gap-1">
                      {log.action_type === 'enter' ? (
                        <span>Binoga kirdi ({log.buildingName})</span>
                      ) : log.action_type === 'face_verified' ? (
                        <span>Face ID tasdiqlandi ({log.buildingName})</span>
                      ) : (
                        <span>Hududni tark etdi ({log.buildingName})</span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1 items-center">
                      {log.action_type === 'face_verified' ? (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase bg-emerald-100 text-emerald-700 font-bold">FACE ID ✅</span>
                      ) : log.action_type === 'enter' ? (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase bg-emerald-100 text-emerald-700 font-bold">ENTER</span>
                      ) : (
                        <>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase bg-rose-100 text-rose-700">EXIT</span>
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase bg-blue-100 text-blue-700">TELEGRAM 📢</span>
                        </>
                      )}

                      {isLate(log.created_at) && (log.action_type === 'enter' || log.action_type === 'face_verified') && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-rose-600 text-white shadow-sm flex items-center gap-1 animate-pulse">
                          🚨 KECHIKDI ({workStartTime} dan keyin)
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="p-3 bg-slate-50 border-t border-[#e2e8f0] text-center">
              <span className="text-blue-600 text-xs font-bold hover:underline cursor-pointer">Barcha jurnallarni ko'rish</span>
            </div>
          </div>

          {/* Active Employees List Widget */}
          <div className="bg-white rounded-xl border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.05)] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-[#e2e8f0] bg-slate-50 font-bold text-sm text-slate-800">
              Xodimlar Statusi
            </div>

            <div className="flex flex-col divide-y divide-[#f1f5f9] max-h-[400px] overflow-y-auto">
              {users.filter(u => u.role === 'employee').length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-sm">Xodimlar mavjud emas</div>
              ) : (
                users
                  .filter((u) => u.role === 'employee')
                  .map((user) => (
                    <div
                      key={user.id}
                      className="flex items-center justify-between p-4 hover:bg-slate-50/30 transition"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-800">{user.name}</p>
                        <p className="text-xs text-slate-400 mt-0.5">{user.email}</p>
                      </div>

                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
                          user.current_status === 'inside'
                            ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                            : 'bg-rose-50 text-rose-600 border border-rose-100'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            user.current_status === 'inside' ? 'bg-[#22c55e]' : 'bg-[#ef4444]'
                          }`}
                        />
                        {user.current_status === 'inside' ? 'Ichkarida' : 'Tashqarida'}
                      </span>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY REPORTS & ANALYTICS TAB */}
      {activeTab === 'reports' && (
        <MonthlyReportChart logs={logs} employees={users} workStartTime={workStartTime} />
      )}

      {/* BUILDINGS & GEOFENCING TAB */}
      {activeTab === 'buildings' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map display */}
          <div className="lg:col-span-2 flex flex-col gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div>
              <h4 className="text-base font-semibold text-slate-800">GPS Geofencing Xaritasi (Leaflet.js)</h4>
              <p className="text-xs text-slate-400 mt-1">
                Yangi obyekt qo'shish uchun xarita ustiga bosing. Doira siz kiritgan radius masofasini bildiradi.
              </p>
            </div>

            <MapComponent
              buildings={buildings}
              selectedLat={newBuildingLat}
              selectedLng={newBuildingLng}
              selectedRadius={newBuildingRadius}
              onMapClick={handleMapClick}
            />
          </div>

          {/* Add Building Form */}
          <div className="flex flex-col gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-4">
              <h4 className="text-base font-semibold text-slate-800 flex items-center gap-1.5">
                <Plus className="w-5 h-5 text-blue-500" /> Yangi obyekt qo'shish
              </h4>

              <form onSubmit={handleAddBuilding} className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Bino / Obyekt Nomi
                  </label>
                  <input
                    type="text"
                    required
                    value={newBuildingName}
                    onChange={(e) => setNewBuildingName(e.target.value)}
                    placeholder="Masalan: Bosh Ofis, Chilonzor Filiali"
                    className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Nazorat Radiusi (metrda): {newBuildingRadius}m
                  </label>
                  <input
                    type="range"
                    min="10"
                    max="500"
                    step="5"
                    value={newBuildingRadius}
                    onChange={(e) => setNewBuildingRadius(Number(e.target.value))}
                    className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 mt-1">
                    <span>10m</span>
                    <span>100m</span>
                    <span>250m</span>
                    <span>500m</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Latitude
                    </label>
                    <input
                      type="number"
                      step="0.000001"
                      required
                      placeholder="Masalan: 41.2783"
                      value={newBuildingLat || ''}
                      onChange={(e) => setNewBuildingLat(e.target.value ? Number(e.target.value) : null)}
                      className="w-full text-xs font-mono border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 transition"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                      Longitude
                    </label>
                    <input
                      type="number"
                      step="0.000001"
                      required
                      placeholder="Masalan: 69.2075"
                      value={newBuildingLng || ''}
                      onChange={(e) => setNewBuildingLng(e.target.value ? Number(e.target.value) : null)}
                      className="w-full text-xs font-mono border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-blue-500 transition"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 bg-slate-50 p-3 rounded-lg leading-relaxed">
                  💡 <strong>Maslahat:</strong> Latitude va Longitude larni qo'lda kiritish o'rniga chap tarafdagi xaritadan kerakli nuqtani bossangiz, koordinatalar avtomatik to'ldiriladi.
                </p>

                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-xl shadow-sm text-sm transition flex items-center justify-center gap-2 mt-2"
                >
                  <Plus className="w-4 h-4" /> Saqlash
                </button>
              </form>
            </div>
          </div>

          {/* Buildings List Table */}
          <div className="lg:col-span-3 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-4">
            <div>
              <h4 className="text-base font-semibold text-slate-800">Mavjud Binolar va Geofence Ko'rsatkichlari</h4>
              <p className="text-xs text-slate-400 mt-0.5">Faol bo'lgan davomat nazorati nuqtalari</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
                    <th className="pb-3 pl-4">ID</th>
                    <th className="pb-3">Obyekt Nomi</th>
                    <th className="pb-3">Kenglik (Lat)</th>
                    <th className="pb-3">Uzunlik (Lng)</th>
                    <th className="pb-3 text-center">Radius</th>
                    <th className="pb-3 text-right pr-4">Harakat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-slate-700">
                  {buildings.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-400 text-sm">Binolar qo'shilmagan.</td>
                    </tr>
                  ) : (
                    buildings.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-50/50 transition">
                        <td className="py-3.5 pl-4 font-mono text-xs text-slate-400">#{b.id}</td>
                        <td className="py-3.5 font-semibold text-slate-800">{b.name}</td>
                        <td className="py-3.5 font-mono text-xs">{b.latitude.toFixed(6)}</td>
                        <td className="py-3.5 font-mono text-xs">{b.longitude.toFixed(6)}</td>
                        <td className="py-3.5 text-center">
                          <span className="px-2 py-1 rounded bg-blue-50 text-blue-600 text-xs font-semibold">
                            {b.radius_meters} metr
                          </span>
                        </td>
                        <td className="py-3.5 text-right pr-4">
                          <button
                            onClick={() => handleDeleteBuildingClick(b.id)}
                            className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition cursor-pointer"
                            title="O'chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* EMPLOYEES TAB */}
      {activeTab === 'employees' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Register New User */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-4">
            <h4 className="text-base font-semibold text-slate-800 flex items-center gap-1.5">
              <Plus className="w-5 h-5 text-blue-500" /> Yangi Xodimni Ro'yxatdan O'tkazish
            </h4>

            <form onSubmit={handleAddUser} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Xodimning To'liq Ismi
                </label>
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Masalan: Davronov Islom"
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Email Manzili (Tizimga kirish uchun)
                </label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="Masalan: islom@geojibble.uz"
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Telefon Raqami (Majburiy emas)
                </label>
                <input
                  type="text"
                  value={newUserPhone}
                  onChange={(e) => setNewUserPhone(e.target.value)}
                  placeholder="Masalan: +998901234567"
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Roli
                </label>
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as any)}
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 bg-white transition"
                >
                  <option value="employee">Xodim (Employee)</option>
                  <option value="admin">Administrator (Admin)</option>
                </select>
              </div>

              {/* Work shift start and end (sandan sangacha) */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    ⏱️ Ish boshi
                  </label>
                  <input
                    type="time"
                    required
                    value={newUserShiftStart}
                    onChange={(e) => setNewUserShiftStart(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 outline-none focus:border-blue-500 bg-white transition font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    ⏱️ Ish tugashi
                  </label>
                  <input
                    type="time"
                    required
                    value={newUserShiftEnd}
                    onChange={(e) => setNewUserShiftEnd(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 outline-none focus:border-blue-500 bg-white transition font-semibold"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-400 bg-blue-50/50 p-3 rounded-lg leading-relaxed border border-blue-100/50">
                🔒 <strong>Face ID biometrikasi:</strong> Har bir yangi ro'yxatga olingan xodim uchun tizim tomonidan xavfsiz default yuz matritsasi (embedding) avtomatik generatsiya qilinadi.
              </p>

              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-xl shadow-sm text-sm transition flex items-center justify-center gap-2 mt-2"
              >
                <Plus className="w-4 h-4" /> Ro'yxatdan O'tkazish
              </button>
            </form>
          </div>

          {/* Employees List */}
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-4">
            <div>
              <h4 className="text-base font-semibold text-slate-800">Kompaniya Xodimlari</h4>
              <p className="text-xs text-slate-400 mt-0.5">Tizimda mavjud barcha foydalanuvchilar ro'yxati</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
                    <th className="pb-3 pl-4">Ismi</th>
                    <th className="pb-3">Aloqa</th>
                    <th className="pb-3">Roli</th>
                    <th className="pb-3 text-center">Face ID</th>
                    <th className="pb-3 text-center">Holati</th>
                    <th className="pb-3 text-right pr-4">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50 text-slate-700">
                  {users.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50/50 transition">
                      <td className="py-3.5 pl-4">
                        <p className="font-semibold text-slate-800">{user.name}</p>
                        <div className="flex flex-col gap-1 mt-1">
                          <span className="text-[10px] text-blue-600 font-bold bg-blue-50/80 border border-blue-100/60 rounded px-1.5 py-0.5 w-fit">
                            ⏱️ {user.shift_start || '09:00'} - {user.shift_end || '18:00'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono">User ID: #{user.id}</span>
                        </div>
                      </td>
                      <td className="py-3.5">
                        <p className="text-sm font-medium">{user.email}</p>
                        <p className="text-xs text-slate-400 font-mono mt-0.5">{user.phone || '—'}</p>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            user.role === 'admin'
                              ? 'bg-purple-50 text-purple-600 border border-purple-100'
                              : 'bg-blue-50 text-blue-600 border border-blue-100'
                          }`}
                        >
                          {user.role === 'admin' ? 'Admin' : 'Xodim'}
                        </span>
                      </td>
                      <td className="py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                          ✓ Faol
                        </span>
                      </td>
                      <td className="py-3.5 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1 ${
                            user.current_status === 'inside'
                              ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                              : 'bg-rose-50 text-rose-600 border border-rose-100'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              user.current_status === 'inside' ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          {user.current_status === 'inside' ? 'Ichkarida' : 'Tashqarida'}
                        </span>
                      </td>
                      <td className="py-3.5 text-right pr-4">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => handleStartEdit(user)}
                            className="text-slate-400 hover:text-blue-600 p-1.5 rounded-lg hover:bg-blue-50 transition"
                            title="Tahrirlash"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteUserClick(user.id)}
                            className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition cursor-pointer"
                            title="O'chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS TAB */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-5">
            <div>
              <h4 className="text-base font-semibold text-slate-800">Telegram Bot Ogohlantirish Sozlamalari (BOSQICH 5)</h4>
              <p className="text-xs text-slate-400 mt-1">
                Xodim GPS-geofence hududini tark etganda adminlarga real vaqtda xabar yuborilishi uchun telegram bot ma'lumotlarini kiriting.
              </p>
            </div>

            <form onSubmit={handleSaveSettings} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Telegram Bot Token (@BotFather orqali olingan)
                </label>
                <input
                  type="password"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder="Masalan: 7123456789:AAF_your_bot_secret_token_here"
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                  Telegram Chat / Group ID (Ogohlantirish borishi kerak bo'lgan guruh/kanal ID)
                </label>
                <input
                  type="text"
                  value={chatId}
                  onChange={(e) => setChatId(e.target.value)}
                  placeholder="Masalan: -1001234567890 yoki guruh ID"
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-mono"
                />
              </div>

              <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex gap-3 text-xs text-slate-500 leading-relaxed">
                <AlertCircle className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <h5 className="font-semibold text-slate-700 mb-1">Telegram Guruhni Sozlash Bo'yicha Yo'riqnoma:</h5>
                  <ul className="list-decimal pl-4 flex flex-col gap-1">
                    <li>Telegramda @BotFather orqali yangi bot yarating va <b>Bot Token</b> ni oling.</li>
                    <li>O'zingizning adminlar yoki ogohlantirish guruhingizga ushbu botni qo'shing va unga <b>Administrator</b> huquqlarini bering.</li>
                    <li>Guruh ID sini aniqlash uchun botga guruhda xabar yuboring va keyin <code className="bg-slate-200 px-1 py-0.5 rounded">https://api.telegram.org/bot[TOKEN]/getUpdates</code> orqali <code className="bg-slate-200 px-1 py-0.5 rounded">{'chat: {"id": -100xxxxxxxx}'}</code> guruh ID sini (chat_id) oling va yuqoriga kiriting.</li>
                  </ul>
                </div>
              </div>

              {/* Work start time and late warnings configuration */}
              <div className="border-t border-slate-100 pt-5 mt-4">
                <h4 className="text-sm font-bold text-slate-800 mb-2 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-rose-500 animate-pulse" />
                  Ish Boshlanish Vaqti va Kechikishlarni Nazorat Qilish
                </h4>
                <p className="text-xs text-slate-400 mb-3">
                  Xodimlar belgilangan vaqtdan kech qolganda avtomatik ravishda qizil rangda ogohlantirish (Late Flag) ko'rsatiladi.
                </p>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                  <div className="w-full sm:w-auto sm:min-w-[200px]">
                    <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                      Belgilangan Ish Vaqti (Format: OO:DD)
                    </label>
                    <input
                      type="time"
                      value={workStartTime}
                      onChange={(e) => setWorkStartTime(e.target.value)}
                      className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2 outline-none focus:border-rose-500 transition font-mono font-bold text-slate-700"
                    />
                  </div>
                  <div className="bg-rose-50 border border-rose-100 rounded-xl p-3 flex-1 text-[11px] text-rose-700 font-medium">
                    Hozirgi kechikish chegarasi: <b className="font-extrabold font-mono text-xs">{workStartTime}</b>. Ushbu vaqtdan keyin tizimga kirgan xodimlar davomat jurnallarida va jonli tasmada <b className="font-extrabold text-xs text-red-600">🚨 KECHIKKAN</b> belgisi bilan qizil rangda ogohlantiriladi.
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="w-fit bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 px-6 rounded-xl shadow-sm text-sm transition flex items-center justify-center gap-2 self-start mt-2"
              >
                <Send className="w-4 h-4" /> Sozlamalarni Saqlash
              </button>
            </form>
          </div>

          {/* Telegram bot status preview widget */}
          <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-4">
            <h4 className="text-base font-semibold text-slate-800">Bot Integratsiya Statusi</h4>
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-xl border border-slate-50 bg-slate-50/50 flex flex-col gap-2">
                <p className="text-xs text-slate-400 font-medium">Bosh Bot Aloqasi</p>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${botToken ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'}`} />
                  <span className="text-sm font-semibold text-slate-700">{botToken ? 'Sozlangan (Faol)' : 'Bot token kiritilmagan'}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-50 bg-slate-50/50 flex flex-col gap-2">
                <p className="text-xs text-slate-400 font-medium">Ogohlantirish Chat ID</p>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${chatId ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                  <span className="text-sm font-semibold text-slate-700">{chatId ? `Guruh ID: ${chatId}` : 'Guruh ID kiritilmagan'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACCOUNT SETTINGS TAB */}
      {activeTab === 'account' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col gap-5">
          <div>
            <h4 className="text-lg font-bold text-slate-800">Hisobingizni tahrirlash (Profile Settings)</h4>
            <p className="text-xs text-slate-400 mt-1">
              Hokimiyat tizimidagi kirish loginingiz va parolingizni xavfsizlik uchun shu yerdan o'zgartiring.
            </p>
          </div>

          <form onSubmit={handleUpdateAccount} className="max-w-xl flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                To'liq ismingiz (Foydalanuvchi ismi)
              </label>
              <input
                type="text"
                required
                value={currentName}
                onChange={(e) => setCurrentName(e.target.value)}
                placeholder="Masalan: Dilshod Allaberdiyev"
                className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-semibold text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                Kirish Logini (Username)
              </label>
              <input
                type="text"
                required
                value={currentUsername}
                onChange={(e) => setCurrentUsername(e.target.value)}
                placeholder="Masalan: admin"
                className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-mono font-semibold text-slate-700"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                Yangi Parol
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-mono text-slate-700"
              />
            </div>

            <button
              type="submit"
              className="w-fit bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-2.5 px-6 rounded-xl shadow-md text-sm transition flex items-center justify-center gap-2 self-start mt-2 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" /> Ma'lumotlarni Yangilash
            </button>
          </form>
        </div>
      )}
      </div>

      {/* EDIT USER MODAL */}
      {editingUser && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-55">
          <div className="bg-white rounded-3xl shadow-xl border border-slate-100 max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <div>
                <h4 className="text-base font-bold text-slate-800">📝 Xodim Ma'lumotlarini Tahrirlash</h4>
                <p className="text-[11px] text-slate-400 mt-0.5">Xodim profili, ish rejimi va tizim sozlamalarini tahrirlang</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEditUser} className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Xodimning To'liq Ismi
                </label>
                <input
                  type="text"
                  required
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  placeholder="Masalan: Davronov Islom"
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Email Manzili
                  </label>
                  <input
                    type="email"
                    required
                    value={editUserEmail}
                    onChange={(e) => setEditUserEmail(e.target.value)}
                    placeholder="Masalan: islom@geojibble.uz"
                    className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Telefon Raqami
                  </label>
                  <input
                    type="text"
                    value={editUserPhone}
                    onChange={(e) => setEditUserPhone(e.target.value)}
                    placeholder="Masalan: +998901234567"
                    className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-medium"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Kirish Logini (Username)
                  </label>
                  <input
                    type="text"
                    required
                    value={editUserUsername}
                    onChange={(e) => setEditUserUsername(e.target.value)}
                    placeholder="islom"
                    className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-mono font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                    Yangi Parol
                  </label>
                  <input
                    type="text"
                    required
                    value={editUserPassword}
                    onChange={(e) => setEditUserPassword(e.target.value)}
                    placeholder="Kamida 4 belgili"
                    className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 transition font-mono font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
                  Lavozimi (Roli)
                </label>
                <select
                  value={editUserRole}
                  onChange={(e) => setEditUserRole(e.target.value as any)}
                  className="w-full text-sm border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:border-blue-500 bg-white transition font-semibold"
                >
                  <option value="employee">Xodim (Employee)</option>
                  <option value="admin">Administrator (Admin)</option>
                </select>
              </div>

              {/* Work shift start and end (sandan sangacha) */}
              <div className="grid grid-cols-2 gap-3 bg-slate-50/50 p-3 rounded-xl border border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    ⏱️ Ish boshi
                  </label>
                  <input
                    type="time"
                    required
                    value={editUserShiftStart}
                    onChange={(e) => setEditUserShiftStart(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 outline-none focus:border-blue-500 bg-white transition font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    ⏱️ Ish tugashi
                  </label>
                  <input
                    type="time"
                    required
                    value={editUserShiftEnd}
                    onChange={(e) => setEditUserShiftEnd(e.target.value)}
                    className="w-full text-sm border border-slate-200 rounded-lg px-3 py-1.5 outline-none focus:border-blue-500 bg-white transition font-semibold"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 border-t border-slate-100 pt-5 mt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50 transition cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-sm font-semibold text-white shadow-sm transition flex items-center gap-2 cursor-pointer"
                >
                  Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CUSTOM DELETE USER CONFIRMATION MODAL */}
      {deletingUserId !== null && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-55 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-xl border border-slate-100 max-w-md w-full overflow-hidden p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-50 text-red-600 rounded-2xl border border-red-100/50">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h4 className="text-base font-bold text-slate-800">⚠️ Xodimni O'chirish</h4>
                <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                  Haqiqatdan ham ushbu xodimni tizimdan butunlay o'chirib tashlamoqchimisiz? Ushbu xodim bilan bog'liq barcha ma'lumotlar o'chirilishi mumkin. Ushbu amal ortga qaytarilmaydi!
                </p>
                
                {/* User details if found */}
                {users.find(u => u.id === deletingUserId) && (
                  <div className="mt-4 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                    <p className="text-xs font-bold text-slate-700">
                      👤 {users.find(u => u.id === deletingUserId)?.name}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      📧 {users.find(u => u.id === deletingUserId)?.email}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
              <button
                type="button"
                onClick={() => setDeletingUserId(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50 transition cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteUser}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white shadow-sm transition cursor-pointer"
              >
                Ha, o'chirilsin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM DELETE BUILDING CONFIRMATION MODAL */}
      {deletingBuildingId !== null && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-55 animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-xl border border-slate-100 max-w-md w-full overflow-hidden p-6 animate-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="p-3 bg-red-50 text-red-600 rounded-2xl border border-red-100/50">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="flex-1">
                <h4 className="text-base font-bold text-slate-800">⚠️ Binoni O'chirish</h4>
                <p className="text-sm text-slate-500 mt-2 leading-relaxed">
                  Haqiqatdan ham ushbu geofence nazorati ostidagi binoni o'chirib tashlamoqchimisiz? Ushbu amaldan keyin ushbu bino hududidagi GPS kirdi-chiqdi nazorati to'xtatiladi.
                </p>

                {/* Building details if found */}
                {buildings.find(b => b.id === deletingBuildingId) && (
                  <div className="mt-4 bg-slate-50 p-3.5 rounded-2xl border border-slate-100">
                    <p className="text-xs font-bold text-slate-700">
                      🏢 {buildings.find(b => b.id === deletingBuildingId)?.name}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                      📍 Lat: {buildings.find(b => b.id === deletingBuildingId)?.latitude.toFixed(5)}, Lng: {buildings.find(b => b.id === deletingBuildingId)?.longitude.toFixed(5)}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 mt-6">
              <button
                type="button"
                onClick={() => setDeletingBuildingId(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 hover:bg-slate-50 transition cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteBuilding}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-semibold text-white shadow-sm transition cursor-pointer"
              >
                Ha, o'chirilsin
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
