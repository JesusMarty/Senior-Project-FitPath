
import { supabase } from "@/lib/supabase";

export type Restaurant = {
  placeId: string;
  name: string;
  latitude: number;
  longitude: number;
  type: string;
  address: string;
  openingHours: string | null;
  website: string | null;
};

export interface Meal {
  id: string;
  meal_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source_type: "official" | "community";
  order_instructions: string | null;
  average_rating: number;
  rating_count: number;
  user_rating: number | null;
}

export interface RestaurantWithDistance extends Restaurant {
  distance: number;
}

// =====================================================
// GET NEARBY RESTAURANTS
// =====================================================

export async function getNearbyRestaurants(
  latitude: number,
  longitude: number,
  radius = 5000
) {
  const { data, error } = await supabase.functions.invoke(
    "nearby-restaurants",
    {
      body: {
        latitude,
        longitude,
        radius,
      },
    }
  );

  if (error) {
    console.error("Nearby restaurants error:", error.message);

    if (error.context) {
      console.error("HTTP status:", error.context.status);

      try {
        const details = await error.context.clone().text();
        console.error("Edge Function response:", details);
      } catch {
        console.error("Could not read Edge Function response.");
      }
    }

    throw error;
  }

  return data?.restaurants ?? [];
}

// =====================================================
// GET RESTAURANT MEALS AND RATINGS
// =====================================================

export async function getRestaurantMeals(
  restaurantName: string
): Promise<Meal[]> {
  const chainKey = normalizeRestaurantChainKey(restaurantName);

  const { data: meals, error: mealsError } = await supabase
    .from("local_food_meals")
    .select("*")
    .eq("restaurant_chain_key", chainKey)
    .eq("is_approved", true)
    .order("protein_g", { ascending: false });

  if (mealsError) throw mealsError;

  if (!meals || meals.length === 0) {
    return [];
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const mealIds = meals.map((meal) => meal.id);

  const { data: ratings, error: ratingsError } = await supabase
    .from("local_food_meal_ratings")
    .select("meal_id, user_id, rating")
    .in("meal_id", mealIds);

  if (ratingsError) throw ratingsError;

  return meals.map((meal) => {
    const mealRatings = (ratings ?? []).filter(
      (rating) => rating.meal_id === meal.id
    );

    const totalRating = mealRatings.reduce(
      (total, rating) => total + rating.rating,
      0
    );

    const averageRating =
      mealRatings.length > 0
        ? totalRating / mealRatings.length
        : 0;

    const currentUserRating = user
      ? mealRatings.find(
          (rating) => rating.user_id === user.id
        )?.rating ?? null
      : null;

    return {
      id: meal.id,
      meal_name: meal.meal_name,
      calories: meal.calories,
      protein_g: meal.protein_g,
      carbs_g: meal.carbs_g,
      fat_g: meal.fat_g,
      source_type: meal.source_type,
      order_instructions: meal.order_instructions ?? null,
      average_rating: Number(averageRating.toFixed(1)),
      rating_count: mealRatings.length,
      user_rating: currentUserRating,
    };
  });
}

export function normalizeRestaurantChainKey(name: string): string {
  const normalized = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  // Add brand aliases here when different names
  // refer to the same restaurant chain.
  const aliases: Record<string, string> = {
    whataburger: "whataburger",
  };

  return aliases[normalized] ?? normalized;
}


// =====================================================
// ADD COMMUNITY MEAL
// =====================================================

export async function addCommunityMeal(meal: {
  osm_place_id: string;
  restaurant_name: string;
  meal_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  order_instructions?: string;
  nutrition_source?: string;
  source_url?: string;
  
}) {
  console.log("SERVICE STEP 1: Checking authentication");

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) throw authError;

  if (!user) {
    throw new Error("Please sign in first.");
  }

  console.log("SERVICE STEP 2: User authenticated");

  const { data, error } = await supabase
    .from("local_food_meals")
    .insert({
      osm_place_id: meal.osm_place_id,
      restaurant_name: meal.restaurant_name,
      meal_name: meal.meal_name,
      calories: meal.calories,
      protein_g: meal.protein_g,
      carbs_g: meal.carbs_g,
      fat_g: meal.fat_g,
      order_instructions: meal.order_instructions ?? null,
      nutrition_source: meal.nutrition_source ?? null,
      source_url: meal.source_url ?? null,
      source_type: "community",
      submitted_by: user.id,
      is_approved: false,
      restaurant_chain_key: normalizeRestaurantChainKey(
        meal.restaurant_name
      ),
    })
    .select()
    .single();

  if (error) {
    console.log("DATABASE INSERT FAILED:", error.message);
    console.log("DATABASE ERROR CODE:", error.code);
    console.log("DATABASE ERROR DETAILS:", error.details);
    throw error;
  }

  console.log("SERVICE STEP 3: Meal successfully inserted");

  return data;
}


// =====================================================
// RATE A MEAL
// =====================================================

export async function rateMeal(
  mealId: string,
  rating: number
) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error("Rating must be between 1 and 5.");
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    throw new Error("Please sign in to rate a meal.");
  }

  const { error } = await supabase
    .from("local_food_meal_ratings")
    .upsert(
      {
        meal_id: mealId,
        user_id: user.id,
        rating,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "meal_id,user_id",
      }
    );

  if (error) {
    console.error("Meal rating error:", error);
    throw error;
  }
}
