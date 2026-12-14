-- Seed data for local development/testing (run after knex migrations: npm run migrate:latest)
-- Password hashes are placeholders; generate real bcrypt hashes via register endpoint or a script.

INSERT INTO users (name, email, password_hash, role) VALUES
  ('Admin', 'admin@autoservice.local', '$2a$10$replace_with_real_bcrypt_hash', 'admin'),
  ('Moderator', 'moderator@autoservice.local', '$2a$10$replace_with_real_bcrypt_hash', 'moderator'),
  ('Client', 'client@autoservice.local', '$2a$10$replace_with_real_bcrypt_hash', 'user')
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO services (name, description, duration_min, price) VALUES
  ('Oil change', 'Engine oil and filter replacement', 60, 2500.00),
  ('Diagnostics', 'Computer diagnostics', 45, 1800.00),
  ('Brake service', 'Brake pads inspection/replacement', 90, 4200.00)
ON DUPLICATE KEY UPDATE name = VALUES(name);

INSERT INTO boxes (name, description) VALUES
  ('Box 1', 'General service bay'),
  ('Box 2', 'Diagnostics bay'),
  ('Box 3', 'Brake/suspension bay')
ON DUPLICATE KEY UPDATE name = VALUES(name);
