
import { useEffect, useMemo, useState } from "react";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
  ActivityIndicator,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from "react-native";

import * as Location from "expo-location";

import RestaurantMap from "@/components/local-food/RestaurantMap";

import {
  Restaurant,
  Meal,
  getNearbyRestaurants,
  getRestaurantMeals,
  addCommunityMeal,
  searchUSDAFoods,
} from "@/services/localFoodService";

const COLORS = {
  background: "#FAFAFA",
  primary: "#430C10",
  accent: "#CF7B56",
  text: "#222222",
  muted: "#777777",
  border: "#E2E2E2",
  success: "#27834A",
  white: "#FFFFFF",
};

function distanceBetween(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
) {
  const R = 3958.8;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.atan2(
    Math.sqrt(a),
    Math.sqrt(1 - a)
  );
}

export default function Local_Food() {
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestaurant, setSelectedRestaurant] =
    useState<Restaurant | null>(null);

  const [meals, setMeals] = useState<Meal[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingMeals, setLoadingMeals] = useState(false);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");

  const [lowCalories, setLowCalories] = useState(false);
  const [highProtein, setHighProtein] = useState(false);
  const [lowCarbs, setLowCarbs] = useState(false);
  const [lowFat, setLowFat] = useState(false);

  const [modalVisible, setModalVisible] = useState(false);

  const [mealName, setMealName] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [nutritionSource, setNutritionSource] =
    useState("user_estimate");
  const [sourceUrl, setSourceUrl] = useState("");

  const [usdaQuery, setUsdaQuery] = useState("");
  const [usdaResults, setUsdaResults] = useState<any[]>([]);
  const [searchingUSDA, setSearchingUSDA] = useState(false);

  const loadNearbyRestaurants = async () => {
    try {
      setLoading(true);
      setError("");

      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (permission.status !== "granted") {
        throw new Error(
          "Location permission is required to find nearby restaurants."
        );
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const lat = location.coords.latitude;
      const lon = location.coords.longitude;

      setLatitude(lat);
      setLongitude(lon);

      const nearby: Restaurant[] =
  await getNearbyRestaurants(lat, lon);

  const sorted = nearby
    .map((restaurant: Restaurant) => ({
      ...restaurant,
      distance: distanceBetween(
        lat,
        lon,
        restaurant.latitude,
        restaurant.longitude
      ),
    }))
    .sort(
      (
        a: Restaurant & { distance: number },
        b: Restaurant & { distance: number }
      ) => a.distance - b.distance
    );

      setRestaurants(sorted);

    } catch (err: any) {
      setError(err.message ?? "Unable to load restaurants.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNearbyRestaurants();
  }, []);

  const selectRestaurant = async (restaurant: Restaurant) => {
    setSelectedRestaurant(restaurant);
    setMeals([]);
    setLoadingMeals(true);

    try {
      const result = await getRestaurantMeals(
        restaurant.placeId
      );

      setMeals(result);
    } catch (err: any) {
      Alert.alert(
        "Nutrition error",
        err.message ?? "Unable to load meals."
      );
    } finally {
      setLoadingMeals(false);
    }
  };

  const filteredRestaurants = useMemo(() => {
    return restaurants.filter((restaurant) =>
      restaurant.name.toLowerCase().includes(
        query.trim().toLowerCase()
      )
    );
  }, [restaurants, query]);

  const filteredMeals = useMemo(() => {
    return meals.filter((meal) => {
      if (lowCalories && meal.calories >= 500) {
        return false;
      }

      if (highProtein && meal.protein_g < 25) {
        return false;
      }

      if (lowCarbs && meal.carbs_g >= 40) {
        return false;
      }

      if (lowFat && meal.fat_g >= 15) {
        return false;
      }

      return true;
    });
  }, [meals, lowCalories, highProtein, lowCarbs, lowFat]);

  const resetMealForm = () => {
    setMealName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setNutritionSource("user_estimate");
    setSourceUrl("");
    setUsdaQuery("");
    setUsdaResults([]);
  };

  const findUSDAFood = async () => {
    if (usdaQuery.trim().length < 2) {
      Alert.alert("Search", "Enter a food name first.");
      return;
    }

    try {
      setSearchingUSDA(true);

      const results = await searchUSDAFoods(usdaQuery);

      setUsdaResults(results);

      if (!results.length) {
        Alert.alert("No results", "No matching foods found.");
      }
    } catch (err: any) {
      Alert.alert(
        "USDA search failed",
        err.message ?? "Please try again."
      );
    } finally {
      setSearchingUSDA(false);
    }
  };

  const selectUSDAFood = (food: any) => {
    setMealName(food.name);
    setCalories(String(Math.round(food.calories)));
    setProtein(String(food.protein));
    setCarbs(String(food.carbs));
    setFat(String(food.fat));
    setNutritionSource("usda");
    setSourceUrl(
      `https://fdc.nal.usda.gov/food-details/${food.fdcId}/nutrients`
    );
    setUsdaResults([]);
  };

  const submitMeal = async () => {
    if (!selectedRestaurant) return;

    const values = [
      calories,
      protein,
      carbs,
      fat,
    ].map(Number);

    if (
      !mealName.trim() ||
      values.some((value) => !Number.isFinite(value) || value < 0) ||
      !calories.trim() ||
      !protein.trim() ||
      !carbs.trim() ||
      !fat.trim()
    ) {
      Alert.alert(
        "Invalid information",
        "Enter a meal name and valid non-negative nutrition values."
      );
      return;
    }

    try {
      await addCommunityMeal({
        osm_place_id: selectedRestaurant.placeId,
        restaurant_name: selectedRestaurant.name,
        meal_name: mealName.trim(),
        calories: values[0],
        protein_g: values[1],
        carbs_g: values[2],
        fat_g: values[3],
        nutrition_source: nutritionSource,
        source_url: sourceUrl.trim() || undefined,
      });

      Alert.alert(
        "Meal submitted",
        "Your meal was submitted for review. It will appear in the restaurant recommendations after approval."
      );

      setModalVisible(false);
      resetMealForm();

    } catch (err: any) {
      Alert.alert(
        "Submission failed",
        err.message ?? "Unable to submit meal."
      );
    }
  };

  const openDirections = async (restaurant: Restaurant) => {
    const url =
      `https://www.openstreetmap.org/?mlat=${restaurant.latitude}` +
      `&mlon=${restaurant.longitude}` +
      `#map=17/${restaurant.latitude}/${restaurant.longitude}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Error", "Unable to open the map.");
    }
  };

  const toggleFilter = (
    value: boolean,
    setter: (value: boolean) => void
  ) => setter(!value);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.muted}>
          Finding restaurants near you...
        </Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Local Food</Text>
        <Text style={styles.muted}>{error}</Text>

        <Pressable
          style={styles.primaryButton}
          onPress={loadNearbyRestaurants}
        >
          <Text style={styles.buttonText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Local Food</Text>

      <Text style={styles.subtitle}>
        Find healthier meals at restaurants near you.
      </Text>

      <TextInput
        style={styles.input}
        placeholder="Search nearby restaurants"
        value={query}
        onChangeText={setQuery}
      />

      {latitude !== null && longitude !== null && (
        <>
          <Text style={styles.sectionTitle}>
            Restaurants near you
          </Text>

          <RestaurantMap
            latitude={latitude}
            longitude={longitude}
            restaurants={filteredRestaurants}
            selectedPlaceId={selectedRestaurant?.placeId}
            onSelectRestaurant={selectRestaurant}
          />
        </>
      )}

      <View style={styles.rowBetween}>
        <Text style={styles.sectionTitle}>
          Nearby Restaurants
        </Text>

        <Pressable onPress={loadNearbyRestaurants}>
          <Text style={styles.link}>Refresh</Text>
        </Pressable>
      </View>

      {filteredRestaurants.map((restaurant: any) => (
        <Pressable
          key={restaurant.placeId}
          style={[
            styles.restaurantCard,
            selectedRestaurant?.placeId === restaurant.placeId &&
              styles.selectedCard,
          ]}
          onPress={() => selectRestaurant(restaurant)}
        >
          <View style={styles.restaurantIcon}>
            <Text style={styles.restaurantIconText}>🍽️</Text>
          </View>

          <View style={styles.restaurantInfo}>
            <Text style={styles.restaurantName}>
              {restaurant.name}
            </Text>

            <Text style={styles.muted}>
              {restaurant.type} • {restaurant.distance.toFixed(1)} mi
            </Text>

            {!!restaurant.address && (
              <Text style={styles.small}>
                {restaurant.address}
              </Text>
            )}
          </View>

          <Text style={styles.chevron}>›</Text>
        </Pressable>
      ))}

      {filteredRestaurants.length === 0 && (
        <Text style={styles.muted}>
          No restaurants found. Try another search.
        </Text>
      )}

      {selectedRestaurant && (
        <View style={styles.mealSection}>
          <Text style={styles.sectionTitle}>
            Healthy Options
          </Text>

          <Text style={styles.subtitle}>
            {selectedRestaurant.name}
          </Text>

          <Pressable
            style={styles.directionsButton}
            onPress={() => openDirections(selectedRestaurant)}
          >
            <Text style={styles.directionsText}>
              Get Directions
            </Text>
          </Pressable>

          <Text style={styles.filterHeading}>
            Nutrition Filters
          </Text>

          <View style={styles.filters}>
            {[
              {
                label: "Under 500 cal",
                value: lowCalories,
                setter: setLowCalories,
              },
              {
                label: "High protein",
                value: highProtein,
                setter: setHighProtein,
              },
              {
                label: "Low carb",
                value: lowCarbs,
                setter: setLowCarbs,
              },
              {
                label: "Low fat",
                value: lowFat,
                setter: setLowFat,
              },
            ].map((filter) => (
              <Pressable
                key={filter.label}
                onPress={() =>
                  toggleFilter(filter.value, filter.setter)
                }
                style={[
                  styles.filterChip,
                  filter.value && styles.filterChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.filterText,
                    filter.value && styles.filterTextActive,
                  ]}
                >
                  {filter.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {loadingMeals ? (
            <ActivityIndicator color={COLORS.primary} />
          ) : filteredMeals.length > 0 ? (
            filteredMeals.map((meal) => (
              <View key={meal.id} style={styles.mealCard}>
                <Text style={styles.mealName}>
                  {meal.meal_name}
                </Text>

                <Text style={styles.calories}>
                  {meal.calories} calories
                </Text>

                <View style={styles.macros}>
                  <Macro label="Protein" value={meal.protein_g} />
                  <Macro label="Carbs" value={meal.carbs_g} />
                  <Macro label="Fat" value={meal.fat_g} />
                </View>

                <Text style={styles.source}>
                  {meal.source_type === "official"
                    ? "Official restaurant nutrition"
                    : "Community submitted"}
                  {" • "}
                  {meal.nutrition_source.replace("_", " ")}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.muted}>
              No approved meal recommendations match these filters.
              You can submit a meal below.
            </Text>
          )}

          <Pressable
            style={styles.primaryButton}
            onPress={() => setModalVisible(true)}
          >
            <Text style={styles.buttonText}>
              + Add Healthy Meal
            </Text>
          </Pressable>
        </View>
      )}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackground}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            style={styles.modal}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.sectionTitle}>
              Add Healthy Meal
            </Text>

            <Text style={styles.muted}>
              {selectedRestaurant?.name}
            </Text>

            <Text style={styles.filterHeading}>
              Find nutrition using USDA
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Search a food or meal"
              value={usdaQuery}
              onChangeText={setUsdaQuery}
            />

            <Pressable
              style={styles.secondaryButton}
              onPress={findUSDAFood}
              disabled={searchingUSDA}
            >
              <Text style={styles.secondaryButtonText}>
                {searchingUSDA
                  ? "Searching..."
                  : "Search USDA Foods"}
              </Text>
            </Pressable>

            {usdaResults.map((food) => (
              <Pressable
                key={food.fdcId}
                style={styles.usdaResult}
                onPress={() => selectUSDAFood(food)}
              >
                <Text style={styles.restaurantName}>
                  {food.name}
                </Text>

                <Text style={styles.small}>
                  {food.brand ?? "USDA food"}
                  {" • "}
                  {food.calories} cal
                  {" • "}
                  {food.protein}g protein
                </Text>

                {food.servingSize != null && (
                  <Text style={styles.small}>
                    Serving: {food.servingSize} {food.servingUnit ?? ""}
                  </Text>
                )}

                <Text style={styles.link}>Select food</Text>
              </Pressable>
            ))}

            <Text style={styles.filterHeading}>Meal Details</Text>

            <FormField
              label="Meal Name"
              value={mealName}
              setter={setMealName}
              placeholder="Example: Grilled chicken bowl"
            />

            <FormField
              label="Calories"
              value={calories}
              setter={setCalories}
              numeric
            />

            <FormField
              label="Protein (g)"
              value={protein}
              setter={setProtein}
              numeric
            />

            <FormField
              label="Carbohydrates (g)"
              value={carbs}
              setter={setCarbs}
              numeric
            />

            <FormField
              label="Fat (g)"
              value={fat}
              setter={setFat}
              numeric
            />

            <Text style={styles.filterHeading}>
              Nutrition source
            </Text>

            <View style={styles.filters}>
              <Pressable
                style={[
                  styles.filterChip,
                  nutritionSource === "user_estimate" &&
                    styles.filterChipActive,
                ]}
                onPress={() => setNutritionSource("user_estimate")}
              >
                <Text style={styles.filterText}>
                  User estimate
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.filterChip,
                  nutritionSource === "usda" &&
                    styles.filterChipActive,
                ]}
                onPress={() => setNutritionSource("usda")}
              >
                <Text style={styles.filterText}>
                  USDA
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.filterChip,
                  nutritionSource === "restaurant_menu" &&
                    styles.filterChipActive,
                ]}
                onPress={() =>
                  setNutritionSource("restaurant_menu")
                }
              >
                <Text style={styles.filterText}>
                  Restaurant menu
                </Text>
              </Pressable>
            </View>

            <FormField
              label="Nutrition source URL (optional)"
              value={sourceUrl}
              setter={setSourceUrl}
              placeholder="https://..."
            />

            <Text style={styles.small}>
              Community submissions require approval before they
              become visible to other users. Selecting Restaurant
              Menu does not automatically make a submission official.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={submitMeal}
            >
              <Text style={styles.buttonText}>
                Submit Meal
              </Text>
            </Pressable>

            <Pressable
              style={styles.cancelButton}
              onPress={() => {
                setModalVisible(false);
                resetMealForm();
              }}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
  );
}

function Macro({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <View style={styles.macro}>
      <Text style={styles.macroValue}>{Number(value)}g</Text>
      <Text style={styles.small}>{label}</Text>
    </View>
  );
}

function FormField({
  label,
  value,
  setter,
  placeholder,
  numeric,
}: {
  label: string;
  value: string;
  setter: (value: string) => void;
  placeholder?: string;
  numeric?: boolean;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>

      <TextInput
        style={styles.input}
        value={value}
        onChangeText={setter}
        placeholder={placeholder ?? label}
        keyboardType={numeric ? "decimal-pad" : "default"}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    padding: 16,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    gap: 12,
    backgroundColor: COLORS.background,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 5,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: COLORS.primary,
    marginTop: 20,
    marginBottom: 12,
  },
  input: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    color: COLORS.text,
  },
  muted: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 4,
  },
  small: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 4,
  },
  rowBetween: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  restaurantCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    marginBottom: 10,
  },
  selectedCard: {
    borderColor: COLORS.success,
    borderWidth: 2,
  },
  restaurantIcon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#F4E7DF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  restaurantIconText: {
    fontSize: 20,
  },
  restaurantInfo: {
    flex: 1,
  },
  restaurantName: {
    fontSize: 14,
    fontWeight: "bold",
    color: COLORS.text,
  },
  chevron: {
    fontSize: 25,
    color: COLORS.primary,
  },
  link: {
    color: COLORS.success,
    fontSize: 12,
    fontWeight: "bold",
  },
  mealSection: {
    marginTop: 8,
  },
  mealCard: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  mealName: {
    fontSize: 15,
    fontWeight: "bold",
    color: COLORS.primary,
  },
  calories: {
    fontSize: 21,
    fontWeight: "bold",
    color: COLORS.success,
    marginTop: 8,
  },
  macros: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  macro: {
    alignItems: "center",
    flex: 1,
  },
  macroValue: {
    fontSize: 15,
    fontWeight: "bold",
    color: COLORS.text,
  },
  source: {
    fontSize: 10,
    color: COLORS.muted,
    marginTop: 12,
  },
  filterHeading: {
    fontSize: 13,
    fontWeight: "bold",
    color: COLORS.text,
    marginTop: 18,
    marginBottom: 8,
  },
  filters: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    color: COLORS.text,
    fontSize: 11,
  },
  filterTextActive: {
    color: COLORS.white,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 16,
  },
  buttonText: {
    color: COLORS.white,
    fontWeight: "bold",
    fontSize: 13,
  },
  directionsButton: {
    backgroundColor: "#F4E7DF",
    borderRadius: 8,
    padding: 10,
    alignItems: "center",
  },
  directionsText: {
    color: COLORS.primary,
    fontWeight: "bold",
  },
  modalBackground: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  modal: {
    maxHeight: "90%",
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  field: {
    marginBottom: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "bold",
    color: COLORS.text,
    marginBottom: 5,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 10,
    padding: 12,
    alignItems: "center",
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontWeight: "bold",
  },
  usdaResult: {
    padding: 12,
    backgroundColor: COLORS.white,
    borderRadius: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelButton: {
    alignItems: "center",
    padding: 15,
    marginBottom: 20,
  },
  cancelText: {
    color: COLORS.primary,
    fontWeight: "bold",
  },
});
