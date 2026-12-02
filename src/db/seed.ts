import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { ensureDbReady, closeDb, type AppDb } from "./index";
import {
  dailyPlanItems,
  dailyPlans,
  ingredients,
  meals,
  mealIngredients,
  users,
  userProfiles,
} from "./schema";
import { SEED_INGREDIENTS, SEED_MEALS } from "./seed-data";

export async function runSeed(dbInstance?: AppDb, options?: { cleanCatalogAndPlans?: boolean }) {
  const db = dbInstance ?? (await ensureDbReady());

  if (options?.cleanCatalogAndPlans) {
    await db.delete(dailyPlanItems);
    await db.delete(dailyPlans);
    await db.delete(mealIngredients);
    await db.delete(meals);
  }

  // 1. Upsert ingredients
  const ingredientIdByName = new Map<string, string>();
  for (const ing of SEED_INGREDIENTS) {
    const existing = await db
      .select()
      .from(ingredients)
      .where(eq(ingredients.name, ing.name))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(ingredients)
        .set({
          category: ing.category,
          kcal100g: ing.kcal100g.toFixed(2),
          protein100g: ing.protein100g.toFixed(2),
          carbs100g: ing.carbs100g.toFixed(2),
          fat100g: ing.fat100g.toFixed(2),
          fiber100g: ing.fiber100g.toFixed(2),
          stateType: ing.stateType,
          allergenTags: ing.allergenTags,
          sourceRef: ing.sourceRef,
        })
        .where(eq(ingredients.id, existing[0].id));
      ingredientIdByName.set(ing.name, existing[0].id);
    } else {
      const [inserted] = await db
        .insert(ingredients)
        .values({
          name: ing.name,
          category: ing.category,
          kcal100g: ing.kcal100g.toFixed(2),
          protein100g: ing.protein100g.toFixed(2),
          carbs100g: ing.carbs100g.toFixed(2),
          fat100g: ing.fat100g.toFixed(2),
          fiber100g: ing.fiber100g.toFixed(2),
          stateType: ing.stateType,
          allergenTags: ing.allergenTags,
          sourceRef: ing.sourceRef,
        })
        .returning({ id: ingredients.id });
      ingredientIdByName.set(ing.name, inserted.id);
    }
  }

  // 2. Upsert meals & their ingredients
  for (const meal of SEED_MEALS) {
    const existing = await db
      .select()
      .from(meals)
      .where(eq(meals.slug, meal.slug))
      .limit(1);

    let mealId: string;
    if (existing.length > 0) {
      mealId = existing[0].id;
      await db
        .update(meals)
        .set({
          title: meal.title,
          slotType: meal.slotType,
          dietModes: meal.dietModes,
          prepTimeMin: meal.prepTimeMin,
          budgetTier: meal.budgetTier,
          instructionsJson: meal.instructions,
          coachTip: meal.coachTip,
          imageUrl: meal.imageUrl,
          isPublished: true,
        })
        .where(eq(meals.id, mealId));

      await db.delete(mealIngredients).where(eq(mealIngredients.mealId, mealId));
    } else {
      const [inserted] = await db
        .insert(meals)
        .values({
          slug: meal.slug,
          title: meal.title,
          slotType: meal.slotType,
          dietModes: meal.dietModes,
          prepTimeMin: meal.prepTimeMin,
          budgetTier: meal.budgetTier,
          instructionsJson: meal.instructions,
          coachTip: meal.coachTip,
          imageUrl: meal.imageUrl,
          isPublished: true,
        })
        .returning({ id: meals.id });
      mealId = inserted.id;
    }

    for (const mi of meal.ingredients) {
      const ingId = ingredientIdByName.get(mi.ingredientName);
      if (!ingId) {
        throw new Error(`Missing ingredient in seed: ${mi.ingredientName}`);
      }
      await db.insert(mealIngredients).values({
        mealId,
        ingredientId: ingId,
        defaultGrams: mi.defaultGrams.toFixed(2),
        urtLabel: mi.urtLabel,
        macroRole: mi.macroRole,
        isScalable: mi.isScalable,
      });
    }
  }

  // 3. Seed admin & demo accounts ONLY when explicit passwords are provided via env vars
  // (Never store real credentials in source control)
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  if (adminPassword) {
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@nutriday.id").trim().toLowerCase();
    const existingAdmin = await db
      .select()
      .from(users)
      .where(eq(users.email, adminEmail))
      .limit(1);

    if (existingAdmin.length === 0) {
      const hash = await bcrypt.hash(adminPassword, 12);
      await db.insert(users).values({
        email: adminEmail,
        passwordHash: hash,
        fullName: "Admin NutriDay",
        role: "admin",
        emailVerifiedAt: new Date(),
      });
    }
  }

  const demoPassword = process.env.SEED_DEMO_PASSWORD?.trim();
  if (demoPassword) {
    const demoEmail = (process.env.SEED_DEMO_EMAIL || "demo@nutriday.id").trim().toLowerCase();
    const existingDemo = await db
      .select()
      .from(users)
      .where(eq(users.email, demoEmail))
      .limit(1);

    if (existingDemo.length === 0) {
      const hash = await bcrypt.hash(demoPassword, 12);
      const [demoUser] = await db
        .insert(users)
        .values({
          email: demoEmail,
          passwordHash: hash,
          fullName: "Raka Pratama",
          role: "user",
          emailVerifiedAt: new Date(),
        })
        .returning({ id: users.id });

      await db.insert(userProfiles).values({
        userId: demoUser.id,
        gender: "male",
        age: 27,
        weightKg: "70.00",
        heightCm: "174.00",
        activityLevel: "moderate",
        dietMode: "healthy",
        targetKcal: 2561,
        targetProteinG: 84,
        targetCarbsG: 396,
        targetFatG: 71,
        includeSnack: true,
        allergens: ["halal"],
      });
    }
  }

  return {
    ingredientCount: SEED_INGREDIENTS.length,
    mealCount: SEED_MEALS.length,
  };
}

// Auto-run only when executed directly via tsx src/db/seed.ts
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].replace(/\\/g, "/").endsWith("src/db/seed.ts");

if (isDirectRun) {
  const clean = process.argv.includes("--clean");
  runSeed(undefined, { cleanCatalogAndPlans: clean })
    .then(async (res) => {
      console.log(
        `[NutriDay] Seeded ${res.ingredientCount} ingredients and ${res.mealCount} meals successfully.`
      );
      await closeDb();
    })
    .catch(async (err) => {
      console.error("[NutriDay] Seed failed:", err);
      await closeDb();
      process.exit(1);
    });
}
