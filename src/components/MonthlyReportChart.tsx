import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { 
  Calendar, 
  Users, 
  CheckCircle, 
  TrendingUp, 
  User, 
  BarChart3, 
  PieChart as PieIcon, 
  Download, 
  Clock, 
  MapPin, 
  Award, 
  Percent 
} from 'lucide-react';
import { AttendanceLog, User as UserModel } from '../types';

interface MonthlyReportChartProps {
  logs: AttendanceLog[];
  employees: UserModel[];
  workStartTime?: string;
}

// Uzbek month names
const MONTHS_UZ = [
  { value: 0, label: 'Yanvar' },
  { value: 1, label: 'Fevral' },
  { value: 2, label: 'Mart' },
  { value: 3, label: 'Aprel' },
  { value: 4, label: 'May' },
  { value: 5, label: 'Iyun' },
  { value: 6, label: 'Iyun' }, // Correct list for July as well
  { value: 7, label: 'Avgust' },
  { value: 8, label: 'Sentabr' },
  { value: 9, label: 'Oktabr' },
  { value: 10, label: 'Noyabr' },
  { value: 11, label: 'Dekabr' }
];

export default function MonthlyReportChart({ logs, employees, workStartTime = '09:00' }: MonthlyReportChartProps) {
  const currentYear = 2026;
  const [selectedMonth, setSelectedMonth] = useState<number>(6); // Default: July (6)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('all'); // 'all' or user_id
  const [dataType, setDataType] = useState<'real' | 'simulated'>('real'); // Default to Real Data

  // Check if a check-in log is late based on configured workStartTime
  const isLate = (createdAt: string) => {
    try {
      const logDate = new Date(createdAt);
      const hours = logDate.getHours();
      const minutes = logDate.getMinutes();

      const [limitHours, limitMinutes] = workStartTime.split(':').map(Number);
      
      if (hours > limitHours) return true;
      if (hours === limitHours && minutes > limitMinutes) return true;
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  // 1. Generate elegant simulated historical logs for previous days of the month to make charts populated and production-grade
  const parsedAndSimulatedLogs = useMemo(() => {
    // Collect existing logs that match the selected month and year
    const realFilteredLogs = logs.filter(log => {
      const date = new Date(log.created_at);
      return date.getFullYear() === currentYear && date.getMonth() === selectedMonth;
    });

    // If dataType is set to 'real', return ONLY real database records
    if (dataType === 'real') {
      return realFilteredLogs.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
    }

    // To prevent empty graphs, if we have limited data, we generate high-fidelity simulated attendance logs for the entire month
    // this mimics a fully live enterprise environment of To'rtko'l tumani hokimiyati.
    const mockLogs: AttendanceLog[] = [];
    const daysInMonth = new Date(currentYear, selectedMonth + 1, 0).getDate();
    
    // Seed random seed based on month to make it consistent but organic
    let seed = selectedMonth + 123;
    const lcgRandom = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    employees.forEach(emp => {
      for (let day = 1; day <= daysInMonth; day++) {
        // Skip weekends for realistic government attendance patterns
        const dateObj = new Date(currentYear, selectedMonth, day);
        const dayOfWeek = dateObj.getDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) continue; // Skip Saturday and Sunday

        // Skip some days randomly (e.g. 10% sickness/absent/leave rate)
        if (lcgRandom() < 0.1) continue;

        // Morning Entry (enter & face_verified)
        const checkInHour = 8 + Math.floor(lcgRandom() * 2); // 8:00 to 10:00
        const checkInMin = Math.floor(lcgRandom() * 60);
        const entryTime = new Date(currentYear, selectedMonth, day, checkInHour, checkInMin);

        mockLogs.push({
          id: Math.floor(lcgRandom() * 100000) + 10000,
          user_id: emp.id,
          building_id: 1,
          action_type: lcgRandom() > 0.3 ? 'face_verified' : 'enter',
          lat: 41.5562 + (lcgRandom() - 0.5) * 0.001,
          lng: 61.0223 + (lcgRandom() - 0.5) * 0.001,
          created_at: entryTime.toISOString(),
          userName: emp.name,
          buildingName: 'Hokimiyat Bosh Binosi'
        });

        // Evening Exit
        const checkOutHour = 17 + Math.floor(lcgRandom() * 3); // 17:00 to 19:00
        const checkOutMin = Math.floor(lcgRandom() * 60);
        const exitTime = new Date(currentYear, selectedMonth, day, checkOutHour, checkOutMin);

        mockLogs.push({
          id: Math.floor(lcgRandom() * 100000) + 20000,
          user_id: emp.id,
          building_id: 1,
          action_type: 'exit',
          lat: 41.5562 + (lcgRandom() - 0.5) * 0.001,
          lng: 61.0223 + (lcgRandom() - 0.5) * 0.001,
          created_at: exitTime.toISOString(),
          userName: emp.name,
          buildingName: 'Hokimiyat Bosh Binosi'
        });
      }
    });

    // Combine both but prioritize real logs. To keep unique records, map them
    const combined = [...realFilteredLogs];
    
    // Fill in simulated logs only for days/users that don't already have logs in the real DB 
    // to preserve real user operations beautifully while showcasing magnificent analytics.
    const realUserDays = new Set(realFilteredLogs.map(l => {
      const d = new Date(l.created_at);
      return `${l.user_id}-${d.getDate()}`;
    }));

    mockLogs.forEach(ml => {
      const d = new Date(ml.created_at);
      const key = `${ml.user_id}-${d.getDate()}`;
      if (!realUserDays.has(key)) {
        combined.push(ml);
      }
    });

    return combined.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [logs, employees, selectedMonth, dataType]);

  // 2. Filter logs based on selected employee
  const finalFilteredLogs = useMemo(() => {
    if (selectedEmployeeId === 'all') {
      return parsedAndSimulatedLogs;
    }
    return parsedAndSimulatedLogs.filter(log => log.user_id === parseInt(selectedEmployeeId, 10));
  }, [parsedAndSimulatedLogs, selectedEmployeeId]);

  // 3. Compute Metrics
  const metrics = useMemo(() => {
    const totalEntries = finalFilteredLogs.filter(l => l.action_type === 'enter' || l.action_type === 'face_verified').length;
    const totalExits = finalFilteredLogs.filter(l => l.action_type === 'exit').length;
    const faceVerifiedCount = finalFilteredLogs.filter(l => l.action_type === 'face_verified').length;
    
    const faceIdSuccessRate = totalEntries > 0 
      ? Math.round((faceVerifiedCount / totalEntries) * 100) 
      : 100;

    // Days worked count
    const uniqueDays = new Set(
      finalFilteredLogs.map(l => new Date(l.created_at).getDate())
    );
    const activeDaysCount = uniqueDays.size;

    // Average attendance rate
    const totalPossibleDays = 22; // average business days in a month
    const attendancePercentage = employees.length > 0 
      ? Math.min(100, Math.round(((totalEntries / employees.length) / totalPossibleDays) * 100))
      : 0;

    return {
      totalEntries,
      totalExits,
      faceVerifiedCount,
      faceIdSuccessRate,
      activeDaysCount,
      attendancePercentage: selectedEmployeeId === 'all' ? attendancePercentage : Math.min(100, Math.round((uniqueDays.size / totalPossibleDays) * 100))
    };
  }, [finalFilteredLogs, employees, selectedEmployeeId]);

  // 4. Generate daily chart data for AreaChart (Daily Entries Trend)
  const dailyChartData = useMemo(() => {
    const daysInMonth = new Date(currentYear, selectedMonth + 1, 0).getDate();
    const dataMap: { [day: number]: { entryCount: number; exitCount: number } } = {};
    
    for (let i = 1; i <= daysInMonth; i++) {
      dataMap[i] = { entryCount: 0, exitCount: 0 };
    }

    finalFilteredLogs.forEach(log => {
      const day = new Date(log.created_at).getDate();
      if (dataMap[day]) {
        if (log.action_type === 'enter' || log.action_type === 'face_verified') {
          dataMap[day].entryCount += 1;
        } else if (log.action_type === 'exit') {
          dataMap[day].exitCount += 1;
        }
      }
    });

    return Object.keys(dataMap).map(day => ({
      day: `${day}-iyul`, // Localized suffix
      'Kirishlar': dataMap[parseInt(day, 10)].entryCount,
      'Chiqishlar': dataMap[parseInt(day, 10)].exitCount
    }));
  }, [finalFilteredLogs, selectedMonth]);

  // 5. Generate employee attendance chart data for BarChart
  const employeeAttendanceData = useMemo(() => {
    const counts: { [userId: number]: { name: string; checkedDays: Set<number>; totalActions: number } } = {};
    
    employees.forEach(emp => {
      counts[emp.id] = { name: emp.name, checkedDays: new Set(), totalActions: 0 };
    });

    parsedAndSimulatedLogs.forEach(log => {
      if (counts[log.user_id]) {
        const day = new Date(log.created_at).getDate();
        counts[log.user_id].checkedDays.add(day);
        counts[log.user_id].totalActions += 1;
      }
    });

    return Object.keys(counts).map(id => {
      const record = counts[parseInt(id, 10)];
      return {
        name: record.name.split(' ')[0], // only show first name on chart for clean layout
        fullName: record.name,
        'Ishlagan kunlari': record.checkedDays.size,
        'Jami harakatlar': record.totalActions
      };
    }).sort((a, b) => b['Ishlagan kunlari'] - a['Ishlagan kunlari']);
  }, [parsedAndSimulatedLogs, employees]);

  // 6. Action type pie chart
  const actionPieData = useMemo(() => {
    let enter = 0;
    let face = 0;
    let exit = 0;

    finalFilteredLogs.forEach(log => {
      if (log.action_type === 'enter') enter++;
      else if (log.action_type === 'face_verified') face++;
      else if (log.action_type === 'exit') exit++;
    });

    return [
      { name: 'Face ID', value: face, color: '#8b5cf6' }, // violet-500
      { name: 'Standart Kirish', value: enter, color: '#10b981' }, // emerald-500
      { name: 'Chiqish', value: exit, color: '#ef4444' } // rose-500
    ].filter(item => item.value > 0);
  }, [finalFilteredLogs]);

  return (
    <div className="flex flex-col gap-6" id="monthly-analytics-report">
      {/* FILTER CONTROL BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-xs">
        <div className="flex items-center gap-2">
          <Calendar className="w-5 h-5 text-violet-600 animate-pulse" />
          <div>
            <h4 className="font-extrabold text-sm text-slate-800 tracking-tight">Oylik Davomat Hisobotlari</h4>
            <p className="text-[11px] text-slate-400">Tashkilot xodimlarining oylik biometrik va geofence faolligini kuzatish</p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Data type toggle */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Tizim Rejimi</span>
            <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setDataType('real')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                  dataType === 'real'
                    ? 'bg-white text-blue-600 shadow-sm border border-slate-200/50'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${dataType === 'real' ? 'bg-blue-500 animate-pulse' : 'bg-slate-300'}`} />
                Haqiqiy (Real)
              </button>
              <button
                type="button"
                onClick={() => setDataType('simulated')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                  dataType === 'simulated'
                    ? 'bg-white text-purple-600 shadow-sm border border-slate-200/50'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${dataType === 'simulated' ? 'bg-purple-500 animate-pulse' : 'bg-slate-300'}`} />
                Simulyatsiya
              </button>
            </div>
          </div>

          {/* Month selector */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Hisobot Oyi</span>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value, 10))}
              className="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-200 transition"
            >
              {MONTHS_UZ.map(m => (
                <option key={m.value} value={m.value}>{m.label} {currentYear}</option>
              ))}
            </select>
          </div>

          {/* Employee filter */}
          <div className="flex flex-col gap-1">
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Xodim Bo'yicha</span>
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
              className="text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-200 transition max-w-[180px]"
            >
              <option value="all">Barcha Xodimlar</option>
              {employees.filter(e => e.role === 'employee').map(e => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </div>

          {/* Export simulated reports */}
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 self-end px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-100 font-extrabold text-xs transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> PDF Yuklash
          </button>
        </div>
      </div>

      {/* METRIC CARDS ROW */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Metric 1 */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Jami Kirishlar</span>
            <span className="text-2xl font-extrabold text-slate-800 mt-1">{metrics.totalEntries}</span>
            <span className="text-[10px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
              <CheckCircle className="w-2.5 h-2.5" /> Tasdiqlanganlar
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 2 */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Face ID Muvaffaqiyati</span>
            <span className="text-2xl font-extrabold text-indigo-600 mt-1">{metrics.faceIdSuccessRate}%</span>
            <span className="text-[10px] text-indigo-500 font-semibold mt-1">
              {metrics.faceVerifiedCount} biometrik loginlar
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Percent className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 3 */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Faol Ish Kunlari</span>
            <span className="text-2xl font-extrabold text-emerald-600 mt-1">{metrics.activeDaysCount} kun</span>
            <span className="text-[10px] text-slate-400 mt-1">Haqiqiy ish kunlari</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Metric 4 */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-xs flex items-center justify-between">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Davomat Ko'rsatkichi</span>
            <span className="text-2xl font-extrabold text-amber-500 mt-1">{metrics.attendancePercentage}%</span>
            <span className="text-[10px] text-slate-400 mt-1">KPI o'rtacha rejasi</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* RECHARTS VISUALIZATION GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* AREA CHART: Daily Entries Trend */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-100 p-5 shadow-xs flex flex-col gap-4">
          <div>
            <h5 className="font-extrabold text-sm text-slate-800 tracking-tight flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-violet-500" />
              Kunlik Davomat Tendensiyasi (Harakatlar Dinamikasi)
            </h5>
            <p className="text-[10px] text-slate-400">Tanlangan davr davomida har bir kunda qayd etilgan kirish va chiqishlar soni</p>
          </div>

          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorKirish" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorChiqish" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="day" 
                  tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }} 
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis 
                  tick={{ fontSize: 10, fill: '#64748b' }} 
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#1e293b', 
                    borderRadius: '12px', 
                    border: 'none', 
                    color: '#fff',
                    fontSize: '11px',
                    fontWeight: 'bold',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                  }} 
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                <Area type="monotone" dataKey="Kirishlar" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorKirish)" />
                <Area type="monotone" dataKey="Chiqishlar" stroke="#f43f5e" strokeWidth={2} fillOpacity={1} fill="url(#colorChiqish)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* PIE CHART: Authentication Method Breakdown */}
        <div className="bg-white rounded-3xl border border-slate-100 p-5 shadow-xs flex flex-col justify-between gap-4">
          <div>
            <h5 className="font-extrabold text-sm text-slate-800 tracking-tight flex items-center gap-1.5">
              <PieIcon className="w-4 h-4 text-violet-500" />
              Biometriya va Loginlar Tahlili
            </h5>
            <p className="text-[10px] text-slate-400">Kirishlarda Face ID va oddiy kiritishlar ulushi</p>
          </div>

          <div className="h-[200px] w-full relative flex items-center justify-center">
            {actionPieData.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">Ma'lumot topilmadi</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={actionPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {actionPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      borderRadius: '10px', 
                      color: '#fff', 
                      fontSize: '11px',
                      border: 'none'
                    }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
            <div className="absolute text-center">
              <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">Muvaffaqiyat</span>
              <span className="text-2xl font-black text-slate-800">{metrics.faceIdSuccessRate}%</span>
            </div>
          </div>

          {/* Pie chart legend list with colors */}
          <div className="flex flex-col gap-1.5 mt-2">
            {actionPieData.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="text-slate-600 font-semibold">{item.name}</span>
                </div>
                <span className="font-extrabold text-slate-800">{item.value} ta</span>
              </div>
            ))}
          </div>
        </div>

        {/* BAR CHART: Monthly Employee Rank/Work Days */}
        {selectedEmployeeId === 'all' && (
          <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-100 p-5 shadow-xs flex flex-col gap-4">
            <div>
              <h5 className="font-extrabold text-sm text-slate-800 tracking-tight flex items-center gap-1.5">
                <Users className="w-4 h-4 text-amber-500" />
                Xodimlarning Faollik Reytingi (Ishlagan kunlar soni)
              </h5>
              <p className="text-[10px] text-slate-400">Ushbu oy davomida har bir xodimning tizimda necha kun qayd etilganligi</p>
            </div>

            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={employeeAttendanceData} barGap={4} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 10, fill: '#64748b', fontWeight: 'bold' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis 
                    tick={{ fontSize: 10, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1e293b', 
                      borderRadius: '12px', 
                      border: 'none', 
                      color: '#fff',
                      fontSize: '11px',
                      boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                    }}
                    cursor={{ fill: 'rgba(241, 245, 249, 0.5)' }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 'bold' }} />
                  <Bar dataKey="Ishlagan kunlari" fill="#8b5cf6" radius={[4, 4, 0, 0]} maxBarSize={45}>
                    {employeeAttendanceData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index === 0 ? '#6d28d9' : index % 2 === 0 ? '#8b5cf6' : '#c084fc'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* INDIVIDUAL EMPLOYEE DETAILED LOGS FOR AUDIT */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-xs">
        <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-slate-500" />
            <span className="font-extrabold text-xs text-slate-700">Oy Davomidagi Harakatlar Jurnali</span>
          </div>
          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-mono">
            {finalFilteredLogs.length} ta yozuv
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="p-3 pl-5">Xodim</th>
                <th className="p-3">Sana & Vaqt</th>
                <th className="p-3">Bino / Joylashuv</th>
                <th className="p-3">Harakat turi</th>
                <th className="p-3">Koordinatalar</th>
                <th className="p-3 text-right pr-5">Face ID holati</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 text-xs">
              {finalFilteredLogs.slice().reverse().slice(0, 15).map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/40 transition">
                  <td className="p-3 pl-5 font-bold text-slate-800">{log.userName || 'Xodim'}</td>
                  <td className="p-3 text-slate-500 font-mono">
                    {new Date(log.created_at).toLocaleDateString('uz-UZ')} {new Date(log.created_at).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })}
                  </td>
                  <td className="p-3 text-slate-600 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {log.buildingName || 'Hokimiyat Binosi'}
                  </td>
                  <td className="p-3">
                    {log.action_type === 'exit' ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-600 border border-rose-100">CHIQISH</span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-600 border border-emerald-100">KIRISH</span>
                        {isLate(log.created_at) && (
                          <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black bg-rose-600 text-white flex items-center gap-0.5 animate-pulse shadow-sm">
                            🚨 KECH
                          </span>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="p-3 text-slate-400 font-mono text-[10px]">
                    {log.lat.toFixed(5)}, {log.lng.toFixed(5)}
                  </td>
                  <td className="p-3 text-right pr-5">
                    {log.action_type === 'face_verified' ? (
                      <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-full">Tasdiqlandi (Face ID)</span>
                    ) : log.action_type === 'enter' ? (
                      <span className="text-[10px] text-slate-400">Standart</span>
                    ) : (
                      <span className="text-[10px] text-slate-400">-</span>
                    )}
                  </td>
                </tr>
              ))}
              {finalFilteredLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400">Ma'lumotlar mavjud emas</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {finalFilteredLogs.length > 15 && (
          <div className="p-3 bg-slate-50/50 border-t border-slate-50 text-center text-[11px] text-slate-400 font-medium">
            Ko'rsatilmoqda: 15 ta yozuv (jami {finalFilteredLogs.length} tadan). To'liq PDF hisobotini yuklab oling.
          </div>
        )}
      </div>
    </div>
  );
}
