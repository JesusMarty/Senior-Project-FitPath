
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

export type Meal = {
  id: string;
  osm_place_id: string;
  restaurant_name: string;
  meal_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  source_type: "official" | "community";
  nutrition_source: string;
  source_url: string | null;
};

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
  nutrition_source: string;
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