/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Users,
  Shield,
  Briefcase,
  Compass,
  LogOut,
  Building2,
  Lock,
  Globe,
  Settings as SettingsIcon,
  HelpCircle,
  Plus,
  User as UserIcon,
  Eye,
  EyeOff,
  Info
} from 'lucide-react';
import { Tenant, User } from './types';
import AdminPanel from './components/AdminPanel';
import EmployeeCabinet from './components/EmployeeCabinet';

export default function App() {
  // SaaS Multi-tenant States
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [selectedTenantId, setSelectedTenantId] = useState<number | null>(null);

  // Auth States
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // New Tenant Creation State
  const [newTenantName, setNewTenantName] = useState('');
  const [showAddTenantModal, setShowAddTenantModal] = useState(false);

  // Real-time Login Inputs
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [showDemoList, setShowDemoList] = useState(false);

  // UTCTime helper
  const [utcTime, setUtcTime] = useState<string>('');

  // Fetch initial Tenants list
  const fetchTenants = async () => {
    try {
      const res = await fetch('/api/tenants');
      if (res.ok) {
        const data = await res.json();
        setTenants(data);
        if (data.length > 0 && !selectedTenantId) {
          setSelectedTenantId(data[0].id);
        }
      }
    } catch (err) {
      console.error('Error fetching tenants:', err);
    }
  };

  useEffect(() => {
    fetchTenants();

    // Setup UTC Time display
    const timer = setInterval(() => {
      const now = new Date();
      setUtcTime(now.toUTCString());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Fetch users when Tenant is selected
  const fetchUsers = async () => {
    if (selectedTenantId) {
      try {
        const res = await fetch(`/api/users/${selectedTenantId}`);
        if (res.ok) {
          const data = await res.json();
          setUsers(data);
        }
      } catch (err) {
        console.error('Error fetching users:', err);
      }
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [selectedTenantId]);

  // Handle Login action via API
  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError('');

    if (!username.trim() || !password.trim()) {
      setLoginError('Iltimos, foydalanuvchi nomi va parolni kiriting');
      return;
    }

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password: password.trim() })
      });

      if (res.ok) {
        const user = await res.json();
        setCurrentUser(user);
        setUsername('');
        setPassword('');
        setLoginError('');
      } else {
        const errData = await res.json();
        setLoginError(errData.error || 'Foydalanuvchi nomi yoki parol xato!');
      }
    } catch (err) {
      console.error('Login error:', err);
      setLoginError('Tizimga ulanishda xatolik yuz berdi');
    }
  };

  // Handle Logout action
  const handleLogout = () => {
    setCurrentUser(null);
  };

  // Add new tenant
  const handleAddTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenantName.trim()) return;

    // Simulate adding tenant (for demo, just append in local state or reset mock)
    // To keep it simple, we just register it or update local state
    // In real system, this would make a POST /api/tenants
    alert('Yangi SaaS kompaniyasi (Tenant) yaratildi. Demo rejimida uning idorasi va sozlamalarini boshqaring!');
    const mockNewTenant: Tenant = {
      id: tenants.length + 1,
      name: newTenantName,
      created_at: new Date().toISOString()
    };
    setTenants([...tenants, mockNewTenant]);
    setSelectedTenantId(mockNewTenant.id);
    setNewTenantName('');
    setShowAddTenantModal(false);
  };

  if (!currentUser) {
    return (
      <div className="relative min-h-screen bg-[#0f0e24] overflow-hidden flex items-center justify-center p-4">
        {/* Background Ambient Glows precisely matching the image */}
        <div className="absolute top-[-10%] right-[-10%] w-[65%] h-[65%] rounded-full bg-gradient-to-br from-[#1d4ed8]/30 to-[#0284c7]/5 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-15%] left-[-15%] w-[65%] h-[65%] rounded-full bg-gradient-to-tr from-[#ea580c]/15 via-[#db2777]/5 to-transparent blur-[120px] pointer-events-none" />

        {/* Elegant Glassmorphic Login Card */}
        <div className="w-full max-w-[395px] rounded-[44px] bg-[#ffffff]/[0.05] border border-white/[0.14] backdrop-blur-2xl p-9 sm:p-11 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.7)] flex flex-col gap-6 relative z-10 transition-all">
          <div className="text-left mt-1">
            <h2 className="text-2xl font-semibold text-white tracking-wide">Login</h2>
            <p className="text-[11px] text-white/50 mt-1 font-medium tracking-wide">welcome back please login to your account</p>
          </div>

          <form onSubmit={handleLogin} className="flex flex-col gap-5 mt-2">
            {/* Username Input with User icon inside */}
            <div className="relative">
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="User Name"
                className="w-full text-xs bg-transparent border border-white/20 hover:border-white/35 focus:border-white/60 rounded-xl pl-5 pr-11 py-3.5 text-white outline-none transition-all placeholder:text-white/40 font-medium"
              />
              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none">
                <UserIcon className="w-4.5 h-4.5" />
              </div>
            </div>

            {/* Password Input with Eye icon inside */}
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full text-xs bg-transparent border border-white/20 hover:border-white/35 focus:border-white/60 rounded-xl pl-5 pr-11 py-3.5 text-white outline-none transition-all placeholder:text-white/40 font-medium"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition-all flex items-center justify-center p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Remember me checkbox */}
            <div className="flex items-center justify-between px-0.5 mt-0.5">
              <label className="flex items-center gap-2.5 text-xs text-white/70 select-none cursor-pointer hover:text-white/90 transition-all font-medium">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded-md border-white/20 bg-white/5 checked:bg-violet-600 checked:border-transparent text-violet-600 focus:ring-0 focus:ring-offset-0 cursor-pointer transition-all"
                />
                <span className="text-[11px] text-white/60 font-semibold">Remember me</span>
              </label>
            </div>

            {/* Error Message */}
            {loginError && (
              <div className="p-3 text-xs text-rose-300 bg-rose-950/45 rounded-2xl border border-rose-500/25 font-semibold text-center animate-shake">
                ⚠️ {loginError}
              </div>
            )}

            {/* Submit Button */}
            <div className="flex justify-center mt-3">
              <button
                type="submit"
                className="w-[180px] bg-white/10 hover:bg-white/20 active:scale-95 text-white font-bold py-2.5 px-6 rounded-full border border-white/30 hover:border-white/45 shadow-lg transition-all text-xs tracking-wider text-center cursor-pointer font-sans"
              >
                Login
              </button>
            </div>
          </form>

          {/* Bottom link & view demo list */}
          <div className="text-center mt-1">
            <button
              type="button"
              onClick={() => setShowDemoList(!showDemoList)}
              className="text-[10px] text-white/45 hover:text-white/85 transition-all font-semibold underline underline-offset-4 cursor-pointer"
            >
              Don't have an account ? Signup
            </button>
          </div>

          {/* Expandable Demo Accounts Info inside the card beautifully */}
          {showDemoList && (
            <div className="mt-2 p-3.5 rounded-[20px] bg-white/[0.03] border border-white/10 text-xs text-white/80 animate-fade-in flex flex-col gap-2">
              <div className="flex items-center gap-2 font-bold text-white/90 text-[11px]">
                <Shield className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                <span>Sinov uchun hisoblar (Demo):</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-[10px] text-white/70 font-mono">
                <div className="bg-white/[0.03] p-2 rounded-xl border border-white/5">
                  <span className="font-semibold text-violet-300 block">🗝️ Hokimiyat Admini:</span>
                  Login: <code className="bg-white/10 px-1 py-0.5 rounded font-bold text-white">admin</code> | Parol: <code className="bg-white/10 px-1 py-0.5 rounded font-bold text-white">admin</code>
                </div>
                <div className="bg-white/[0.03] p-2 rounded-xl border border-white/5">
                  <span className="font-semibold text-cyan-300 block">👤 Xodimlar (parol: 1234):</span>
                  Logins: <code className="bg-white/10 px-1 py-0.5 rounded font-bold text-white">ali</code>, <code className="bg-white/10 px-1 py-0.5 rounded font-bold text-white">olim</code>, <code className="bg-white/10 px-1 py-0.5 rounded font-bold text-white">dilshod</code>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* HEADER BAR */}
      <header className="bg-[#0f172a] text-white border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-[100] shadow-md">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-tr from-violet-600 to-amber-400 p-2.5 rounded-xl text-white shadow-lg shadow-violet-500/20">
            <Compass className="w-5 h-5 text-white animate-spin-slow" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight flex items-center gap-2">
              🏆 To'rtko'l Jibble <span className="text-[10px] bg-amber-400 text-slate-900 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider">Davomat & GPS</span>
            </h1>
            <p className="text-xs text-slate-400 font-medium">To'rtko'l tumani hokimiyati uchun Jibble.io muqobil biometrik tizimi</p>
          </div>
        </div>

        {/* Real-time UTC Time & Active User Info */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="text-right hidden sm:block">
            <p className="text-[11px] font-mono text-slate-400 font-semibold">{utcTime || 'Yuklanmoqda...'}</p>
            <p className="text-[10px] text-slate-400">Tizim vaqti (UTC)</p>
          </div>

          {currentUser && (
            <div className="flex items-center gap-3 bg-slate-50 border border-slate-100 rounded-xl pl-3.5 pr-2.5 py-1.5">
              <div className="text-right">
                <h5 className="text-xs font-bold text-slate-700">{currentUser.name}</h5>
                <p className="text-[10px] font-semibold text-slate-400 uppercase">
                  {currentUser.role === 'admin' ? 'Hokimiyat Admini' : 'Xodim'}
                </p>
              </div>

              <button
                onClick={handleLogout}
                title="Chiqish"
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* MAIN LAYOUT */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 flex flex-col justify-center">
        {currentUser.role === 'admin' ? (
          /* ADMIN DASHBOARD WORKSPACE */
          <div className="flex flex-col gap-6 animate-fade-in">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
                  Kompaniya boshqaruv paneli (Admin Workspace)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Barcha binolar, geofence radiuslari, xodimlar biometrikasi va telegram integratsiyasini to'liq boshqaring.
                </p>
              </div>
            </div>

            <AdminPanel 
              tenantId={currentUser.tenant_id} 
              currentUser={currentUser} 
              onUserUpdate={(updatedUser) => setCurrentUser(updatedUser)} 
            />
          </div>
        ) : (
          /* EMPLOYEE CABINET WORKSPACE */
          <div className="flex flex-col gap-6 animate-fade-in">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h2 className="text-xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
                  Xodim shaxsiy kabineti (Employee Cabinet)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Xaritada joriy joylashuvingizni simulyatsiya qilib binoga kiring va Face ID skanerlash orqali davomatni amalga oshiring.
                </p>
              </div>
            </div>

            <EmployeeCabinet 
              userId={currentUser.id} 
              currentUser={currentUser} 
              onUserUpdate={(updatedUser) => setCurrentUser(updatedUser)} 
            />
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t border-slate-100 py-5 px-6 text-center text-xs text-slate-400 font-medium">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>© 2026 To'rtko'l tumani hokimiyati. Barcha huquqlar himoyalangan.</p>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5" /> Qoraqalpog'iston, O'zbekiston</span>
            <span className="text-slate-300">|</span>
            <a href="#" className="hover:text-blue-600 transition">Maxfiylik siyosati</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

