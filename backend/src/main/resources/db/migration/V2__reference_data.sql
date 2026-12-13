-- Számlacsomagok és bankfiókok: minden környezetben kellenek.
INSERT INTO account_packages (id, name, currency, type, monthly_price, transaction_fee, exchange_fee, active) VALUES
('smart', 'Smart', 'HUF', 'CURRENT', 360.00, 0.0200, 1.6000, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  currency = EXCLUDED.currency,
  type = EXCLUDED.type,
  monthly_price = EXCLUDED.monthly_price,
  transaction_fee = EXCLUDED.transaction_fee,
  exchange_fee = EXCLUDED.exchange_fee,
  active = EXCLUDED.active;
INSERT INTO account_packages (id, name, currency, type, monthly_price, transaction_fee, exchange_fee, active) VALUES
('plus', 'Plus', 'HUF', 'CURRENT', 2200.00, 1.5000, 1.0000, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  currency = EXCLUDED.currency,
  type = EXCLUDED.type,
  monthly_price = EXCLUDED.monthly_price,
  transaction_fee = EXCLUDED.transaction_fee,
  exchange_fee = EXCLUDED.exchange_fee,
  active = EXCLUDED.active;
INSERT INTO account_packages (id, name, currency, type, monthly_price, transaction_fee, exchange_fee, active) VALUES
('premium', 'Premium', 'HUF', 'CURRENT', 3000.00, 0.0500, 0.4500, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  currency = EXCLUDED.currency,
  type = EXCLUDED.type,
  monthly_price = EXCLUDED.monthly_price,
  transaction_fee = EXCLUDED.transaction_fee,
  exchange_fee = EXCLUDED.exchange_fee,
  active = EXCLUDED.active;
INSERT INTO account_packages (id, name, currency, type, monthly_price, transaction_fee, exchange_fee, active) VALUES
('save', 'Save', 'HUF', 'SAVINGS', 120.00, 0.0000, 0.0000, true)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  currency = EXCLUDED.currency,
  type = EXCLUDED.type,
  monthly_price = EXCLUDED.monthly_price,
  transaction_fee = EXCLUDED.transaction_fee,
  exchange_fee = EXCLUDED.exchange_fee,
  active = EXCLUDED.active;
INSERT INTO branches (id, name, address, city, lat, lng) VALUES
(1, 'Demo Bank Astoria', '1072 Budapest, Károly krt. 3.', 'Budapest', 47.4948, 19.0601)
ON CONFLICT (id) DO NOTHING;
INSERT INTO branches (id, name, address, city, lat, lng) VALUES
(2, 'Demo Bank Nyugati', '1132 Budapest, Váci út 1.', 'Budapest', 47.5109, 19.056)
ON CONFLICT (id) DO NOTHING;
INSERT INTO branches (id, name, address, city, lat, lng) VALUES
(3, 'Demo Bank Móricz', '1117 Budapest, Móricz Zsigmond körtér 2.', 'Budapest', 47.477, 19.0476)
ON CONFLICT (id) DO NOTHING;
INSERT INTO branches (id, name, address, city, lat, lng) VALUES
(4, 'Demo Bank Szeged Széchenyi', '6720 Szeged, Széchenyi tér 1.', 'Szeged', 46.253, 20.1486)
ON CONFLICT (id) DO NOTHING;
INSERT INTO branches (id, name, address, city, lat, lng) VALUES
(5, 'Demo Bank Szeged Dóm', '6720 Szeged, Dóm tér 1.', 'Szeged', 46.2476, 20.1472)
ON CONFLICT (id) DO NOTHING;
INSERT INTO branches (id, name, address, city, lat, lng) VALUES
(6, 'Demo Bank Szeged Nagyáruház', '6721 Szeged, Jókai utca 1.', 'Szeged', 46.2522, 20.1479)
ON CONFLICT (id) DO NOTHING;
SELECT setval(pg_get_serial_sequence('branches', 'id'), (SELECT max(id) FROM branches));
