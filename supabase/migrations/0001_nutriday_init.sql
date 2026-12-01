-- NutriDay Production Schema for Supabase PostgreSQL
-- Jalankan di Supabase SQL Editor atau melalui: DATABASE_URL="..." npm run db:setup

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NULL,
  full_name VARCHAR(255) NOT NULL,
  avatar_url VARCHAR(512) NULL,
  role VARCHAR(32) NOT NULL DEFAULT 'user',
  email_verified_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS oauth_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(64) NOT NULL,
  provider_account_id VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(provider, provider_account_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash VARCHAR(255) NOT NULL,
  user_agent VARCHAR(512) NULL,
  ip_address VARCHAR(128) NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_refresh_hash ON sessions(refresh_token_hash);

CREATE TABLE IF NOT EXISTS verification_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  type VARCHAR(32) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_verification_tokens_hash ON verification_tokens(token_hash);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  gender VARCHAR(16) NOT NULL,
  age INT NOT NULL,
  weight_kg DECIMAL(5,2) NOT NULL,
  initial_weight_kg DECIMAL(5,2) NULL,
  target_weight_kg DECIMAL(5,2) NULL,
  height_cm DECIMAL(5,2) NOT NULL,
  activity_level VARCHAR(32) NOT NULL,
  diet_mode VARCHAR(32) NOT NULL,
  calorie_delta INT NOT NULL DEFAULT 400,
  duration_weeks INT NULL,
  target_kcal INT NOT NULL,
  target_protein_g INT NOT NULL,
  target_carbs_g INT NOT NULL,
  target_fat_g INT NOT NULL,
  include_snack BOOLEAN NOT NULL DEFAULT FALSE,
  allergens TEXT[] NOT NULL DEFAULT '{}'::text[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) UNIQUE NOT NULL,
  category VARCHAR(32) NOT NULL,
  kcal_100g DECIMAL(6,2) NOT NULL,
  protein_100g DECIMAL(6,2) NOT NULL,
  carbs_100g DECIMAL(6,2) NOT NULL,
  fat_100g DECIMAL(6,2) NOT NULL,
  fiber_100g DECIMAL(6,2) NOT NULL DEFAULT 0,
  state_type VARCHAR(16) NOT NULL,
  allergen_tags TEXT[] NOT NULL DEFAULT '{}'::text[],
  source_ref VARCHAR(64) NOT NULL DEFAULT 'TKPI'
);

CREATE TABLE IF NOT EXISTS meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(255) UNIQUE NOT NULL,
  title VARCHAR(255) NOT NULL,
  slot_type VARCHAR(32) NOT NULL,
  diet_modes TEXT[] NOT NULL,
  prep_time_min INT NOT NULL,
  budget_tier VARCHAR(32) NOT NULL DEFAULT 'standard',
  instructions_json JSONB NOT NULL,
  coach_tip TEXT NULL,
  image_url VARCHAR(512) NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS meal_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  meal_id UUID NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  default_grams DECIMAL(6,2) NOT NULL,
  urt_label VARCHAR(255) NOT NULL,
  macro_role VARCHAR(32) NOT NULL,
  is_scalable BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_meal_ingredients_meal_id ON meal_ingredients(meal_id);

CREATE TABLE IF NOT EXISTS daily_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_date DATE NOT NULL,
  diet_mode VARCHAR(32) NOT NULL,
  target_kcal INT NOT NULL,
  target_protein_g INT NOT NULL,
  water_ml_consumed INT NOT NULL DEFAULT 0,
  UNIQUE(user_id, plan_date)
);

CREATE TABLE IF NOT EXISTS daily_plan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  daily_plan_id UUID NOT NULL REFERENCES daily_plans(id) ON DELETE CASCADE,
  meal_id UUID NOT NULL REFERENCES meals(id) ON DELETE RESTRICT,
  slot_type VARCHAR(32) NOT NULL,
  carb_scale DECIMAL(3,2) NOT NULL DEFAULT 1.00,
  protein_scale DECIMAL(3,2) NOT NULL DEFAULT 1.00,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  is_consumed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_daily_plan_items_plan_id ON daily_plan_items(daily_plan_id);

CREATE TABLE IF NOT EXISTS weight_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  weight_kg DECIMAL(5,2) NOT NULL,
  note VARCHAR(255) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_weight_logs_user_date ON weight_logs(user_id, log_date);

-- Supabase Security Best Practice: Enable RLS on all tables in public schema
-- (Blocks direct public anon PostgREST exposure; server-side Next.js connects via postgres role)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE oauth_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_plan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE weight_logs ENABLE ROW LEVEL SECURITY;
