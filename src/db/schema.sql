-- --------------------------------------------------------
-- DATABASE SCHEMA FOR GEOATTENDANCE (JIBBLE ANALOG)
-- Designed for PostgreSQL (SaaS Multi-tenant Model)
-- --------------------------------------------------------

-- 1. tenants (Kompaniyalar jadvallari)
CREATE TABLE tenants (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index for tenant lookups
CREATE INDEX idx_tenants_name ON tenants(name);

-- 2. users (Adminlar va Xodimlar)
CREATE TYPE user_role AS ENUM ('admin', 'employee');
CREATE TYPE user_status AS ENUM ('inside', 'outside');

CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    role user_role DEFAULT 'employee',
    face_embedding TEXT, -- JSON-stringified face descriptor matrix (e.g. from face-api.js or server-side model)
    current_status user_status DEFAULT 'outside',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT unique_email_per_tenant UNIQUE (tenant_id, email)
);

CREATE INDEX idx_users_tenant_id ON users(tenant_id);
CREATE INDEX idx_users_email ON users(email);

-- 3. buildings (Nazorat ostidagi binolar / Geofence hududlari)
CREATE TABLE buildings (
    id SERIAL PRIMARY KEY,
    tenant_id INT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    radius_meters INT NOT NULL DEFAULT 50,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_buildings_tenant_id ON buildings(tenant_id);

-- 4. attendance_logs (Davomat va Harakatlar)
CREATE TYPE action_type AS ENUM ('enter', 'face_verified', 'exit');

CREATE TABLE attendance_logs (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    building_id INT REFERENCES buildings(id) ON DELETE SET NULL,
    action_type action_type NOT NULL,
    lat DOUBLE PRECISION NOT NULL,
    lng DOUBLE PRECISION NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_attendance_logs_user_id ON attendance_logs(user_id);
CREATE INDEX idx_attendance_logs_created_at ON attendance_logs(created_at);

-- 5. settings (Telegram sozlamalari)
CREATE TABLE settings (
    id SERIAL PRIMARY KEY,
    tenant_id INT NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    telegram_bot_token VARCHAR(255),
    telegram_chat_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- --------------------------------------------------------
-- SAMPLE SEED DATA FOR DEMO PURPOSES
-- --------------------------------------------------------

-- Insert a default tenant
INSERT INTO tenants (name) VALUES ('Najot Ta''lim LLC');

-- Insert settings for default tenant (placeholder bot config)
INSERT INTO settings (tenant_id, telegram_bot_token, telegram_chat_id) 
VALUES (1, '7123456789:AAF_mock_token_for_demo_purposes', '-1001234567890');

-- Insert buildings (Geofences)
INSERT INTO buildings (tenant_id, name, latitude, longitude, radius_meters) 
VALUES 
(1, 'Najot Ta''lim Chilonzor Filiali', 41.2783, 69.2075, 100),
(1, 'Najot Ta''lim Xadra Filiali', 41.3232, 69.2435, 75);

-- Insert Users (1 Admin, 2 Employees)
INSERT INTO users (tenant_id, name, email, phone, role, face_embedding, current_status) 
VALUES 
(1, 'Dilshod Admin', 'admin@geojibble.uz', '+998901234567', 'admin', '[]', 'outside'),
(1, 'Ali Vali', 'ali@geojibble.uz', '+998931112233', 'employee', '[0.1, -0.2, 0.45]', 'outside'),
(1, 'Olim Toshov', 'olim@geojibble.uz', '+998944445566', 'employee', '[0.05, 0.12, -0.3]', 'outside');
