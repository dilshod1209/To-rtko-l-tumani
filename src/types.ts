// Global shared TypeScript types for GeoAttendance (Jibble Analog)

export type UserRole = 'admin' | 'employee';
export type UserStatus = 'inside' | 'outside';
export type ActionType = 'enter' | 'face_verified' | 'exit';

export interface Tenant {
  id: number;
  name: string;
  created_at: string;
}

export interface User {
  id: number;
  tenant_id: number;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  face_embedding: string; // JSON-string of array of numbers
  current_status: UserStatus;
  created_at: string;
  username?: string;
  password?: string;
  shift_start?: string;
  shift_end?: string;
}

export interface Building {
  id: number;
  tenant_id: number;
  name: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  created_at: string;
}

export interface AttendanceLog {
  id: number;
  user_id: number;
  building_id: number | null;
  action_type: ActionType;
  lat: number;
  lng: number;
  created_at: string;
  // Join fields for frontend display convenience
  userName?: string;
  buildingName?: string;
}

export interface Settings {
  id: number;
  tenant_id: number;
  telegram_bot_token: string;
  telegram_chat_id: string;
  work_start_time?: string; // e.g. "09:00"
  created_at: string;
}

export interface TrackLocationRequest {
  userId: number;
  lat: number;
  lng: number;
}

export interface TrackLocationResponse {
  statusChanged: boolean;
  newStatus: UserStatus;
  action: ActionType | null;
  buildingId: number | null;
  buildingName: string | null;
  distance: number;
  message: string;
  requireFaceID: boolean;
}

export interface VerifyFaceRequest {
  userId: number;
  buildingId: number;
  imageBlob?: string; // base64 represented face
}
