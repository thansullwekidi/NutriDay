import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
  date,
  jsonb,
  unique,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// 1. AUTHENTICATION TABLES
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }),
  fullName: varchar("full_name", { length: 255 }).notNull(),
  avatarUrl: varchar("avatar_url", { length: 512 }),
  role: varchar("role", { length: 32 }).notNull().default("user"), // 'user' | 'admin'
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 64 }).notNull(), // 'google'
    providerAccountId: varchar("provider_account_id", { length: 255 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("oauth_provider_account_unique").on(table.provider, table.providerAccountId)]
);

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  refreshTokenHash: varchar("refresh_token_hash", { length: 255 }).notNull(),
  userAgent: varchar("user_agent", { length: 512 }),
  ipAddress: varchar("ip_address", { length: 128 }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verificationTokens = pgTable("verification_tokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 255 }).notNull(),
  type: varchar("type", { length: 32 }).notNull(), // 'email_verify' | 'password_reset'
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
});

// 2. USER NUTRITION PROFILE
export const userProfiles = pgTable("user_profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  gender: varchar("gender", { length: 16 }).notNull(), // 'male' | 'female'
  age: integer("age").notNull(),
  weightKg: numeric("weight_kg", { precision: 5, scale: 2 }).notNull(),
  initialWeightKg: numeric("initial_weight_kg", { precision: 5, scale: 2 }),
  targetWeightKg: numeric("target_weight_kg", { precision: 5, scale: 2 }),
  heightCm: numeric("height_cm", { precision: 5, scale: 2 }).notNull(),
  activityLevel: varchar("activity_level", { length: 32 }).notNull(), // 'sedentary' | 'light' | 'moderate' | 'active'
  dietMode: varchar("diet_mode", { length: 32 }).notNull(), // 'bulking' | 'cutting' | 'healthy'
  calorieDelta: integer("calorie_delta").notNull().default(400),
  durationWeeks: integer("duration_weeks"),
  targetKcal: integer("target_kcal").notNull(),
  targetProteinG: integer("target_protein_g").notNull(),
  targetCarbsG: integer("target_carbs_g").notNull(),
  targetFatG: integer("target_fat_g").notNull(),
  includeSnack: boolean("include_snack").notNull().default(false),
  allergens: text("allergens")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// 3. NUTRITION & MEAL CATALOG
export const ingredients = pgTable("ingredients", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull().unique(),
  category: varchar("category", { length: 32 }).notNull(), // 'protein' | 'carb' | 'veggie' | 'fruit' | 'dairy' | 'seasoning'
  kcal100g: numeric("kcal_100g", { precision: 6, scale: 2 }).notNull(),
  protein100g: numeric("protein_100g", { precision: 6, scale: 2 }).notNull(),
  carbs100g: numeric("carbs_100g", { precision: 6, scale: 2 }).notNull(),
  fat100g: numeric("fat_100g", { precision: 6, scale: 2 }).notNull(),
  fiber100g: numeric("fiber_100g", { precision: 6, scale: 2 }).notNull().default("0"),
  stateType: varchar("state_type", { length: 16 }).notNull(), // 'raw' | 'cooked'
  allergenTags: text("allergen_tags")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  sourceRef: varchar("source_ref", { length: 64 }).notNull().default("TKPI"),
});

export const meals = pgTable("meals", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 255 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  slotType: varchar("slot_type", { length: 32 }).notNull(), // 'breakfast' | 'lunch' | 'dinner' | 'snack'
  dietModes: text("diet_modes").array().notNull(), // e.g. {'bulking', 'healthy'}
  prepTimeMin: integer("prep_time_min").notNull(),
  budgetTier: varchar("budget_tier", { length: 32 }).notNull().default("standard"), // 'economical' | 'standard' | 'premium'
  instructionsJson: jsonb("instructions_json").$type<string[]>().notNull(),
  coachTip: text("coach_tip"),
  imageUrl: varchar("image_url", { length: 512 }),
  isPublished: boolean("is_published").notNull().default(true),
});

export const mealIngredients = pgTable("meal_ingredients", {
  id: uuid("id").defaultRandom().primaryKey(),
  mealId: uuid("meal_id")
    .notNull()
    .references(() => meals.id, { onDelete: "cascade" }),
  ingredientId: uuid("ingredient_id")
    .notNull()
    .references(() => ingredients.id, { onDelete: "restrict" }),
  defaultGrams: numeric("default_grams", { precision: 6, scale: 2 }).notNull(),
  urtLabel: varchar("urt_label", { length: 255 }).notNull(),
  macroRole: varchar("macro_role", { length: 32 }).notNull(), // 'carb' | 'protein' | 'veggie' | 'fat_sauce'
  isScalable: boolean("is_scalable").notNull().default(true),
});

// 4. DAILY PLANNER & TRACKING
export const dailyPlans = pgTable(
  "daily_plans",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planDate: date("plan_date").notNull(),
    dietMode: varchar("diet_mode", { length: 32 }).notNull(),
    targetKcal: integer("target_kcal").notNull(),
    targetProteinG: integer("target_protein_g").notNull(),
    waterMlConsumed: integer("water_ml_consumed").notNull().default(0),
  },
  (table) => [unique("daily_plan_user_date_unique").on(table.userId, table.planDate)]
);

export const dailyPlanItems = pgTable("daily_plan_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  dailyPlanId: uuid("daily_plan_id")
    .notNull()
    .references(() => dailyPlans.id, { onDelete: "cascade" }),
  mealId: uuid("meal_id")
    .notNull()
    .references(() => meals.id, { onDelete: "restrict" }),
  slotType: varchar("slot_type", { length: 32 }).notNull(),
  carbScale: numeric("carb_scale", { precision: 3, scale: 2 }).notNull().default("1.00"),
  proteinScale: numeric("protein_scale", { precision: 3, scale: 2 }).notNull().default("1.00"),
  isLocked: boolean("is_locked").notNull().default(false),
  isConsumed: boolean("is_consumed").notNull().default(false),
});

// 5. WEEKLY WEIGHT TRACKING
export const weightLogs = pgTable(
  "weight_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    logDate: date("log_date").notNull(),
    weightKg: numeric("weight_kg", { precision: 5, scale: 2 }).notNull(),
    note: varchar("note", { length: 255 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("weight_log_user_date_unique").on(table.userId, table.logDate)]
);

export type UserRow = typeof users.$inferSelect;
export type UserProfileRow = typeof userProfiles.$inferSelect;
export type IngredientRow = typeof ingredients.$inferSelect;
export type MealRow = typeof meals.$inferSelect;
export type MealIngredientRow = typeof mealIngredients.$inferSelect;
export type DailyPlanRow = typeof dailyPlans.$inferSelect;
export type DailyPlanItemRow = typeof dailyPlanItems.$inferSelect;
export type WeightLogRow = typeof weightLogs.$inferSelect;
