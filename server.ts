import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { readDB, writeDB, initDB } from './src/db/dbStore';
import { trackEmployeeLocation, verifyEmployeeFace } from './src/services/attendanceService';
import { sendTelegramNotification } from './src/services/telegramService';
import { Building, User, AttendanceLog, Settings } from './src/types';
import { WebSocketServer, WebSocket } from 'ws';

// Ensure the JSON DB is initialized before server boots up
initDB();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Keep track of active WebSocket clients for broadcasting
  const clients = new Set<WebSocket>();

  function broadcast(event: string, data: any) {
    const payload = JSON.stringify({ event, data });
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    });
  }

  app.use(express.json({ limit: '10mb' }));

  // --------------------------------------------------------
  // API ENDPOINTS
  // --------------------------------------------------------

  // 1. Health check
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // 2. Tenants (Companies) API
  app.get('/api/tenants', (req: Request, res: Response) => {
    const db = readDB();
    res.json(db.tenants);
  });

  // 3. Settings (Telegram Bot Settings)
  app.get('/api/settings/:tenantId', (req: Request, res: Response) => {
    const tenantId = parseInt(req.params.tenantId, 10);
    const db = readDB();
    let tenantSettings = db.settings.find((s) => s.tenant_id === tenantId);

    if (!tenantSettings) {
      tenantSettings = {
        id: db.settings.length > 0 ? Math.max(...db.settings.map((s) => s.id)) + 1 : 1,
        tenant_id: tenantId,
        telegram_bot_token: '',
        telegram_chat_id: '',
        work_start_time: '09:00',
        created_at: new Date().toISOString()
      };
      db.settings.push(tenantSettings);
      writeDB(db);
    } else if (!tenantSettings.work_start_time) {
      tenantSettings.work_start_time = '09:00';
      writeDB(db);
    }
    res.json(tenantSettings);
  });

  app.post('/api/settings', (req: Request, res: Response) => {
    const { tenant_id, telegram_bot_token, telegram_chat_id, work_start_time } = req.body;
    const db = readDB();
    const index = db.settings.findIndex((s) => s.tenant_id === Number(tenant_id));

    if (index !== -1) {
      db.settings[index].telegram_bot_token = telegram_bot_token;
      db.settings[index].telegram_chat_id = telegram_chat_id;
      db.settings[index].work_start_time = work_start_time || '09:00';
    } else {
      db.settings.push({
        id: db.settings.length > 0 ? Math.max(...db.settings.map((s) => s.id)) + 1 : 1,
        tenant_id: Number(tenant_id),
        telegram_bot_token,
        telegram_chat_id,
        work_start_time: work_start_time || '09:00',
        created_at: new Date().toISOString()
      });
    }

    writeDB(db);
    res.json({ success: true, message: 'Sozlamalar muvaffaqiyatli saqlandi!' });
  });

  // 4. Buildings (Geofenced buildings) API
  app.get('/api/buildings/:tenantId', (req: Request, res: Response) => {
    const tenantId = parseInt(req.params.tenantId, 10);
    const db = readDB();
    const buildings = db.buildings.filter((b) => b.tenant_id === tenantId);
    res.json(buildings);
  });

  app.post('/api/buildings', (req: Request, res: Response) => {
    const { tenant_id, name, latitude, longitude, radius_meters } = req.body;
    const db = readDB();

    const newBuilding: Building = {
      id: db.buildings.length > 0 ? Math.max(...db.buildings.map((b) => b.id)) + 1 : 1,
      tenant_id: Number(tenant_id),
      name,
      latitude: Number(latitude),
      longitude: Number(longitude),
      radius_meters: Number(radius_meters) || 50,
      created_at: new Date().toISOString()
    };

    db.buildings.push(newBuilding);
    writeDB(db);

    res.status(201).json(newBuilding);
  });

  app.delete('/api/buildings/:id', (req: Request, res: Response) => {
    const id = parseInt(req.params.id, 10);
    const db = readDB();
    db.buildings = db.buildings.filter((b) => b.id !== id);
    writeDB(db);
    res.json({ success: true, message: 'Bino muvaffaqiyatli o\'chirildi' });
  });

  // 5. Users (Employees) API
  app.get('/api/users/:tenantId', (req: Request, res: Response) => {
    const tenantId = parseInt(req.params.tenantId, 10);
    const db = readDB();
    const users = db.users.filter((u) => u.tenant_id === tenantId);
    res.json(users);
  });

  // Auth & Login API
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { username, password } = req.body;
    if (!username || !password) {
      res.status(400).json({ error: 'Foydalanuvchi nomi va parol kiritilishi shart' });
      return;
    }

    const db = readDB();
    const user = db.users.find(
      (u) => 
        (u.username === username || u.email === username) && 
        u.password === password
    );

    if (!user) {
      res.status(401).json({ error: 'Foydalanuvchi nomi yoki parol xato' });
      return;
    }

    res.json(user);
  });

  // Change Credentials API
  app.post('/api/users/update-credentials', (req: Request, res: Response) => {
    const { userId, newUsername, newPassword, name, email, phone } = req.body;
    if (!userId) {
      res.status(400).json({ error: 'Foydalanuvchi ID taqdim etilishi kerak' });
      return;
    }

    const db = readDB();
    const userIndex = db.users.findIndex((u) => u.id === Number(userId));

    if (userIndex === -1) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }

    if (newUsername) {
      const usernameExists = db.users.some(
        (u) => u.id !== Number(userId) && u.username === newUsername
      );
      if (usernameExists) {
        res.status(400).json({ error: 'Ushbu foydalanuvchi nomi allaqachon band' });
        return;
      }
      db.users[userIndex].username = newUsername;
    }

    if (newPassword) {
      db.users[userIndex].password = newPassword;
    }

    if (name) {
      db.users[userIndex].name = name;
    }
    if (email) {
      db.users[userIndex].email = email;
    }
    if (phone !== undefined) {
      db.users[userIndex].phone = phone;
    }

    writeDB(db);
    res.json({ success: true, message: 'Ma\'lumotlar muvaffaqiyatli yangilandi!', user: db.users[userIndex] });
  });

  app.post('/api/users', (req: Request, res: Response) => {
    const { tenant_id, name, email, phone, role, username, password, shift_start, shift_end } = req.body;
    const db = readDB();

    // Check if email already exists for this tenant
    const exists = db.users.some((u) => u.tenant_id === Number(tenant_id) && u.email === email);
    if (exists) {
      res.status(400).json({ error: 'Ushbu email manzilli foydalanuvchi kompaniyada allaqachon mavjud' });
      return;
    }

    // Default username to email prefix or name if not provided
    const finalUsername = username || email.split('@')[0] || name.toLowerCase().replace(/\s+/g, '');
    const finalPassword = password || '1234';

    // Check if username already exists
    const usernameExists = db.users.some((u) => u.username === finalUsername);
    if (usernameExists) {
      res.status(400).json({ error: 'Ushbu foydalanuvchi nomi allaqachon band' });
      return;
    }

    const newUser: User = {
      id: db.users.length > 0 ? Math.max(...db.users.map((u) => u.id)) + 1 : 1,
      tenant_id: Number(tenant_id),
      name,
      email,
      phone: phone || '',
      role: role || 'employee',
      face_embedding: JSON.stringify([Math.random(), Math.random(), Math.random()]), // simulated matrix
      current_status: 'outside',
      username: finalUsername,
      password: finalPassword,
      shift_start: shift_start || '09:00',
      shift_end: shift_end || '18:00',
      created_at: new Date().toISOString()
    };

    db.users.push(newUser);
    writeDB(db);

    res.status(201).json(newUser);
  });

  // Delete user API
  app.delete('/api/users/:userId', (req: Request, res: Response) => {
    const userId = parseInt(req.params.userId, 10);
    const db = readDB();
    const index = db.users.findIndex((u) => u.id === userId);
    
    if (index === -1) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }

    db.users.splice(index, 1);
    writeDB(db);
    res.json({ success: true, message: 'Foydalanuvchi o\'chirildi' });
  });

  // Update user API
  app.put('/api/users/:userId', (req: Request, res: Response) => {
    const userId = parseInt(req.params.userId, 10);
    const { name, email, phone, role, username, password, shift_start, shift_end } = req.body;
    const db = readDB();
    const index = db.users.findIndex((u) => u.id === userId);

    if (index === -1) {
      res.status(404).json({ error: 'Foydalanuvchi topilmadi' });
      return;
    }

    const user = db.users[index];

    // Check email uniqueness if email changed
    if (email && email !== user.email) {
      const exists = db.users.some((u) => u.tenant_id === user.tenant_id && u.email === email && u.id !== userId);
      if (exists) {
        res.status(400).json({ error: 'Ushbu email manzilli foydalanuvchi kompaniyada allaqachon mavjud' });
        return;
      }
      user.email = email;
    }

    // Check username uniqueness if username changed
    if (username && username !== user.username) {
      const usernameExists = db.users.some((u) => u.username === username && u.id !== userId);
      if (usernameExists) {
        res.status(400).json({ error: 'Ushbu foydalanuvchi nomi allaqachon band' });
        return;
      }
      user.username = username;
    }

    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (role) user.role = role;
    if (password) user.password = password;
    if (shift_start) user.shift_start = shift_start;
    if (shift_end) user.shift_end = shift_end;

    writeDB(db);
    res.json(user);
  });

  // 6. Logs API (Live Feed & History)
  app.get('/api/logs/:tenantId', (req: Request, res: Response) => {
    const tenantId = parseInt(req.params.tenantId, 10);
    const db = readDB();

    // Find users of this tenant
    const tenantUserIds = db.users.filter((u) => u.tenant_id === tenantId).map((u) => u.id);

    // Filter and map logs
    const logs = db.attendance_logs
      .filter((l) => tenantUserIds.includes(l.user_id))
      .map((l) => {
        const user = db.users.find((u) => u.id === l.user_id);
        const building = db.buildings.find((b) => b.id === l.building_id);
        return {
          ...l,
          userName: user ? user.name : 'Noma\'lum',
          buildingName: building ? building.name : 'Hududdan tashqari'
        };
      })
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    res.json(logs);
  });

  // 6.5. Latest Locations API for Seeding Live Tracker Maps
  app.get('/api/attendance/latest-locations/:tenantId', (req: Request, res: Response) => {
    const tenantId = parseInt(req.params.tenantId, 10);
    const db = readDB();
    const tenantEmployees = db.users.filter((u) => u.tenant_id === tenantId && u.role === 'employee');
    
    const latestLocations = tenantEmployees.map((emp) => {
      // Find the latest attendance log with lat and lng for this user
      const logs = db.attendance_logs
        .filter((l) => l.user_id === emp.id && l.lat !== undefined && l.lng !== undefined)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      
      const latestLog = logs[0];
      return {
        userId: emp.id,
        name: emp.name,
        current_status: emp.current_status,
        lat: latestLog ? latestLog.lat : null,
        lng: latestLog ? latestLog.lng : null,
        timestamp: latestLog ? latestLog.created_at : null
      };
    }).filter(loc => loc.lat !== null && loc.lng !== null);

    res.json(latestLocations);
  });

  // 7. Track location API (Core controller from Phase 2)
  app.post('/api/attendance/track-location', async (req: Request, res: Response) => {
    const { userId, lat, lng } = req.body;

    if (!userId || lat === undefined || lng === undefined) {
      res.status(400).json({ error: 'Foydalanuvchi ID va joriy GPS koordinatalar (lat, lng) taqdim etilishi kerak' });
      return;
    }

    try {
      const result = await trackEmployeeLocation(Number(userId), Number(lat), Number(lng));
      
      // Real-time broadcast using WebSockets
      try {
        const db = readDB();
        const user = db.users.find((u) => u.id === Number(userId));
        broadcast('employee_moved', {
          userId: Number(userId),
          name: user ? user.name : 'Xodim',
          lat: Number(lat),
          lng: Number(lng),
          current_status: result.newStatus,
          timestamp: new Date().toISOString()
        });
      } catch (wsErr) {
        console.error('[WebSocket] Failed to broadcast employee move:', wsErr);
      }

      res.json(result);
    } catch (err: any) {
      res.status(404).json({ error: err.message || 'Xato yuz berdi' });
    }
  });

  // 8. Verify face API (Core controller from Phase 2)
  app.post('/api/attendance/verify-face', (req: Request, res: Response) => {
    const { userId, buildingId, lat, lng } = req.body;

    if (!userId || !buildingId || lat === undefined || lng === undefined) {
      res.status(400).json({ error: 'Foydalanuvchi, Bino ID va joylashuv (lat, lng) to\'liq berilishi kerak' });
      return;
    }

    try {
      const result = verifyEmployeeFace(Number(userId), Number(buildingId), Number(lat), Number(lng));
      res.json(result);
    } catch (err: any) {
      res.status(404).json({ error: err.message || 'Face verification failed' });
    }
  });

  // 9. Reset simulated DB for demo purposes
  app.post('/api/admin/reset-db', (req: Request, res: Response) => {
    const db = readDB();
    // Reset statuses to outside and clear most logs except the default seed ones
    db.users.forEach((u) => {
      u.current_status = 'outside';
    });
    db.attendance_logs = db.attendance_logs.slice(0, 3); // keep original 3 logs
    writeDB(db);
    res.json({ success: true, message: 'Tizim ma\'lumotlari boshlang\'ich holatga qaytarildi' });
  });

  // --------------------------------------------------------
  // VITE OR STATIC SERVING MIDDLEWARE
  // --------------------------------------------------------

  if (process.env.NODE_ENV !== 'production') {
    // Development mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production mode
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[GeoAttendance] Server running on http://localhost:${PORT}`);
  });

  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    console.log('[WebSocket] Client connected');
    clients.add(ws);
    ws.on('close', () => {
      console.log('[WebSocket] Client disconnected');
      clients.delete(ws);
    });
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
});
