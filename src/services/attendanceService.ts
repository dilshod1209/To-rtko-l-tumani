import { readDB, writeDB } from '../db/dbStore';
import { User, Building, AttendanceLog, Settings, TrackLocationResponse } from '../types';
import { sendTelegramNotification } from './telegramService';

/**
 * 1. Haversine Formulasi: Ikki koordinata o'rtasidagi masofani metrda hisoblaydi.
 */
export function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth's radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

/**
 * Core Geofencing tracking function
 */
export async function trackEmployeeLocation(
  userId: number,
  lat: number,
  lng: number
): Promise<TrackLocationResponse> {
  const db = readDB();
  const userIndex = db.users.findIndex((u) => u.id === userId);

  if (userIndex === -1) {
    throw new Error('Xodim topilmadi');
  }

  const user = db.users[userIndex];
  const oldStatus = user.current_status;

  // Find all buildings belonging to this tenant
  const tenantBuildings = db.buildings.filter((b) => b.tenant_id === user.tenant_id);

  // Find if employee is inside any building's geofence
  let activeBuilding: Building | null = null;
  let minDistance = Infinity;

  for (const building of tenantBuildings) {
    const dist = calculateDistance(lat, lng, building.latitude, building.longitude);
    if (dist <= building.radius_meters) {
      if (dist < minDistance) {
        minDistance = dist;
        activeBuilding = building;
      }
    }
  }

  let statusChanged = false;
  let newStatus = oldStatus;
  let action: 'enter' | 'exit' | null = null;
  let message = 'Tashqarida';
  let requireFaceID = false;
  let buildingId: number | null = null;
  let buildingName: string | null = null;

  if (activeBuilding) {
    buildingId = activeBuilding.id;
    buildingName = activeBuilding.name;
    message = `Siz ${activeBuilding.name} hududi ichidasiz. Masofa: ${Math.round(minDistance)} metr.`;

    if (oldStatus === 'outside') {
      // 1. Enter Geofence
      newStatus = 'inside';
      statusChanged = true;
      action = 'enter';
      requireFaceID = true;

      // Update user status
      db.users[userIndex].current_status = 'inside';

      // Log the enter action
      const newLog: AttendanceLog = {
        id: db.attendance_logs.length > 0 ? Math.max(...db.attendance_logs.map((l) => l.id)) + 1 : 1,
        user_id: user.id,
        building_id: activeBuilding.id,
        action_type: 'enter',
        lat,
        lng,
        created_at: new Date().toISOString()
      };
      db.attendance_logs.push(newLog);
      writeDB(db);

      message = `Bino hududiga kirdingiz (${activeBuilding.name}). Iltimos, Face ID yordamida yuzingizni skanerlang!`;
    } else {
      // Already inside, but check if face is verified or if we need to remind
      // If there is no face_verified log after the latest 'enter' log, we might still ask for it
      const logs = db.attendance_logs
        .filter((l) => l.user_id === user.id)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      const latestEnter = logs.find((l) => l.action_type === 'enter');
      const latestVerified = logs.find((l) => l.action_type === 'face_verified');

      if (!latestVerified || (latestEnter && new Date(latestVerified.created_at) < new Date(latestEnter.created_at))) {
        requireFaceID = true;
        message = `Siz binodasiz, lekin Face ID hali tasdiqlanmagan. Iltimos, yuzingizni skanerlang!`;
      }
    }
  } else {
    // Employee is outside all buildings
    if (oldStatus === 'inside') {
      // 2. Exit Geofence
      newStatus = 'outside';
      statusChanged = true;
      action = 'exit';

      // Find which building they were previously in
      // Let's look up the latest log that has a building
      const userLogs = db.attendance_logs
        .filter((l) => l.user_id === user.id && l.building_id !== null)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      const lastBuildingId = userLogs.length > 0 ? userLogs[0].building_id : null;
      const lastBuilding = db.buildings.find((b) => b.id === lastBuildingId) || null;

      db.users[userIndex].current_status = 'outside';

      // Log the exit action
      const newLog: AttendanceLog = {
        id: db.attendance_logs.length > 0 ? Math.max(...db.attendance_logs.map((l) => l.id)) + 1 : 1,
        user_id: user.id,
        building_id: lastBuildingId,
        action_type: 'exit',
        lat,
        lng,
        created_at: new Date().toISOString()
      };
      db.attendance_logs.push(newLog);
      writeDB(db);

      message = `Siz nazorat hududini tark etdingiz!`;

      // Trigger Telegram notification to admin
      if (lastBuilding) {
        const tenantSettings = db.settings.find((s) => s.tenant_id === user.tenant_id);
        if (tenantSettings) {
          // Trigger async Telegram alert
          sendTelegramNotification(
            user,
            lastBuilding,
            tenantSettings.telegram_bot_token,
            tenantSettings.telegram_chat_id
          ).catch((err) => console.error('Telegram notification failed:', err));
        }
      }
    }
  }

  return {
    statusChanged,
    newStatus,
    action,
    buildingId,
    buildingName,
    distance: minDistance === Infinity ? -1 : Math.round(minDistance),
    message,
    requireFaceID
  };
}

/**
 * 3. Face verification and logging
 */
export function verifyEmployeeFace(
  userId: number,
  buildingId: number,
  lat: number,
  lng: number
): { success: boolean; message: string } {
  const db = readDB();
  const user = db.users.find((u) => u.id === userId);
  const building = db.buildings.find((b) => b.id === buildingId);

  if (!user) {
    return { success: false, message: 'Xodim topilmadi' };
  }
  if (!building) {
    return { success: false, message: 'Bino topilmadi' };
  }

  // Create log with face_verified action
  const newLog: AttendanceLog = {
    id: db.attendance_logs.length > 0 ? Math.max(...db.attendance_logs.map((l) => l.id)) + 1 : 1,
    user_id: user.id,
    building_id: building.id,
    action_type: 'face_verified',
    lat,
    lng,
    created_at: new Date().toISOString()
  };

  db.attendance_logs.push(newLog);
  writeDB(db);

  return {
    success: true,
    message: `Face ID muvaffaqiyatli tasdiqlandi va davomatga kiritildi! Obyekt: ${building.name}`
  };
}
