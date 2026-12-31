-- One row per (purchase, install). The purchase token is stored only as a hash.
CREATE TABLE IF NOT EXISTS purchase_claims (
  token_hash  text        NOT NULL,
  install_id  text        NOT NULL,
  platform    text        NOT NULL CHECK (platform IN ('ios', 'android')),
  app_id      text        NOT NULL,
  product_id  text        NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (token_hash, install_id)
);
