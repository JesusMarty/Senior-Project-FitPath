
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

    const details = await error.context.clone().text();

    console.error("Edge Function response:", details);
  }

  throw error;
}

  return data.restaurants;
}

export async function getRestaurantMeals(
  placeId: string
): Promise<Meal[]> {
  const { data, error } = await supabase
    .from("local_food_meals")
    .select("*")
    .eq("osm_place_id", placeId)
    .eq("is_approved", true)
    .order("protein_g", { ascending: false });

  if (error) throw error;

  return data ?? [];
}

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
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Please sign in first.");
  }

  const { error } = await supabase
    .from("local_food_meals")
    .insert({
      ...meal,
      source_type: "community",
      submitted_by: user.id,
      is_approved: false,
      order_instructions: meal.order_instructions ?? null,
    });

  if (error) throw error;
}

export async function searchUSDAFoods(query: string) {
  const { data, error } =
    await supabase.functions.invoke(
      "search-food",
      {
        body: { query },
      }
    );

  if (error) throw error;

  return data?.foods ?? [];
}

export interface RestaurantWithDistance extends Restaurant {
  distance: number;
}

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

  if (userError || !user) {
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

  if (error) throw error;
}