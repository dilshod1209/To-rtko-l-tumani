import fs from 'fs';
import path from 'path';
import { Tenant, User, Building, AttendanceLog, Settings } from '../types';

const DB_FILE = path.join(process.cwd(), 'db.json');

interface Database {
  tenants: Tenant[];
  users: User[];
  buildings: Building[];
  attendance_logs: AttendanceLog[];
  settings: Settings[];
}

const DEFAULT_DB: Database = {
  tenants: [
    { id: 1, name: "To'rtko'l tumani hokimiyati", created_at: new Date().toISOString() }
  ],
  users: [
    {
      id: 1,
      tenant_id: 1,
      name: 'Dilshod Admin',
      email: 'admin@geojibble.uz',
      phone: '+998901234567',
      role: 'admin',
      face_embedding: JSON.stringify([0.1, 0.2, 0.3]),
      current_status: 'outside',
      username: 'admin',
      password: 'admin',
      created_at: new Date().toISOString()
    },
    {
      id: 2,
      tenant_id: 1,
      name: 'Ali Vali',
      email: 'ali@geojibble.uz',
      phone: '+998931112233',
      role: 'employee',
      face_embedding: JSON.stringify([0.1, -0.2, 0.45]),
      current_status: 'outside',
      username: 'ali',
      password: '1234',
      created_at: new Date().toISOString()
    },
    {
      id: 3,
      tenant_id: 1,
      name: 'Olim Toshov',
      email: 'olim@geojibble.uz',
      phone: '+998944445566',
      role: 'employee',
      face_embedding: JSON.stringify([0.05, 0.12, -0.3]),
      current_status: 'outside',
      username: 'olim',
      password: '1234',
      created_at: new Date().toISOString()
    }
  ],
  buildings: [
    {
      "id": 1,
      "tenant_id": 1,
      "name": "To'rtko'l tumani hokimiyati binosi",
      "latitude": 41.5562,
      "longitude": 61.0223,
      "radius_meters": 120,
      "created_at": new Date().toISOString()
    },
    {
      "id": 2,
      "tenant_id": 1,
      "name": "To'rtko'l tumani Yoshlar markazi",
      "latitude": 41.5535,
      "longitude": 61.0258,
      "radius_meters": 100,
      "created_at": new Date().toISOString()
    }
  ],
  attendance_logs: [
    {
      id: 1,
      user_id: 2,
      building_id: 1,
      action_type: 'enter',
      lat: 41.5561,
      lng: 61.0222,
      created_at: new Date(Date.now() - 3600000 * 2).toISOString()
    },
    {
      id: 2,
      user_id: 2,
      building_id: 1,
      action_type: 'face_verified',
      lat: 41.5561,
      lng: 61.0222,
      created_at: new Date(Date.now() - 3600000 * 1.9).toISOString()
    },
    {
      id: 3,
      user_id: 2,
      building_id: 1,
      action_type: 'exit',
      lat: 41.5510,
      lng: 61.0180,
      created_at: new Date(Date.now() - 3600000 * 1.5).toISOString()
    }
  ],
  settings: [
    {
      id: 1,
      tenant_id: 1,
      telegram_bot_token: '7123456789:AAF_mock_token_for_demo_purposes',
      telegram_chat_id: '-1001234567890',
      created_at: new Date().toISOString()
    }
  ]
};

// Ensure database file exists with initial data
export function initDB() {
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2), 'utf-8');
  }
}

export function readDB(): Database {
  initDB();
  try {
    const data = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(data) as Database;
  } catch (err) {
    console.error('Error reading DB, resetting to defaults:', err);
    return DEFAULT_DB;
  }
}

export function writeDB(db: Database) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing to DB:', err);
  }
}
