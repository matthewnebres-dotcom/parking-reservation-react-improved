CREATE DATABASE IF NOT EXISTS parking_reservation_system
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE parking_reservation_system;

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  contact_no VARCHAR(30) NOT NULL,
  username VARCHAR(60) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('customer','admin') NOT NULL DEFAULT 'customer',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parking_locations (
  location_id INT AUTO_INCREMENT PRIMARY KEY,
  location_name VARCHAR(120) NOT NULL,
  address VARCHAR(255) NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS parking_spaces (
  space_id INT AUTO_INCREMENT PRIMARY KEY,
  location_id INT NOT NULL,
  slot_code VARCHAR(30) NOT NULL,
  vehicle_type ENUM('motorcycle','car','any') NOT NULL DEFAULT 'any',
  space_status ENUM('active','maintenance','disabled') NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_location_slot (location_id, slot_code),
  CONSTRAINT fk_space_location FOREIGN KEY (location_id)
    REFERENCES parking_locations(location_id)
);

CREATE TABLE IF NOT EXISTS reservations (
  reservation_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  space_id INT NOT NULL,
  vehicle_type ENUM('motorcycle','car') NOT NULL,
  plate_number VARCHAR(30) NOT NULL,
  start_at DATETIME NOT NULL,
  end_at DATETIME NOT NULL,
  status ENUM('confirmed','cancelled','completed') NOT NULL DEFAULT 'confirmed',
  reference_code VARCHAR(24) NOT NULL UNIQUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reservation_user FOREIGN KEY (user_id) REFERENCES users(user_id),
  CONSTRAINT fk_reservation_space FOREIGN KEY (space_id) REFERENCES parking_spaces(space_id),
  INDEX idx_reservation_space_time (space_id, start_at, end_at, status),
  INDEX idx_reservation_user (user_id)
);

INSERT INTO parking_locations (location_name,address,description)
SELECT 'Main Parking Area','Campus Main Entrance','Demo parking location'
WHERE NOT EXISTS (SELECT 1 FROM parking_locations);
INSERT INTO parking_spaces (location_id,slot_code,vehicle_type)
SELECT l.location_id, s.slot_code, s.vehicle_type
FROM parking_locations l
JOIN (
  SELECT 'M-01' slot_code,'motorcycle' vehicle_type UNION ALL
  SELECT 'M-02','motorcycle' UNION ALL
  SELECT 'C-01','car' UNION ALL
  SELECT 'C-02','car'
) s
WHERE l.location_name='Main Parking Area'
AND NOT EXISTS (SELECT 1 FROM parking_spaces p WHERE p.location_id=l.location_id AND p.slot_code=s.slot_code);
