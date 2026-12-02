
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


import {
  getNearbyRestaurants,
  getRestaurantMeals,
  addCommunityMeal,
  rateMeal,
  type Restaurant,
  type Meal,
  type RestaurantWithDistance,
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

  const [restaurants, setRestaurants] = useState<RestaurantWithDistance[]>([]);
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

  const [orderInstructions, setOrderInstructions] = useState("");
  const [ratingInProgress, setRatingInProgress] = useState<string | null>(null);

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

      const nearby: Restaurant[] = await getNearbyRestaurants(lat, lon);

      const sorted: RestaurantWithDistance[] = nearby
      .map((restaurant) => ({
        ...restaurant,
        distance: distanceBetween(
          lat,
          lon,
          restaurant.latitude,
          restaurant.longitude
        ),
      }))
      .sort((a, b) => a.distance - b.distance);

      setRestaurants(sorted);

    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "An unexpected error occurred.";

      setError(message);
    }finally {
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
        restaurant.name
      );

      setMeals(result);
    } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : "Unable to load meals.";

        Alert.alert("Nutrition error", message);
      }finally {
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
  setOrderInstructions("");
  };


  const submitMeal = async () => {
    console.log("STEP 1: Submit button pressed");

    if (!selectedRestaurant) {
      console.log("ERROR: No restaurant selected");
      return;
    }

    if (!mealName.trim()) {
      console.log("ERROR: Meal name is empty");
      Alert.alert("Missing Information", "Enter a meal name.");
      return;
    }

    try {
      console.log("STEP 2: Preparing meal submission");

      const values = [
        Number(calories),
        Number(protein),
        Number(carbs),
        Number(fat),
      ];

      console.log("STEP 3: Calling addCommunityMeal");

      const result = await addCommunityMeal({
        osm_place_id: selectedRestaurant.placeId,
        restaurant_name: selectedRestaurant.name,
        meal_name: mealName.trim(),
        calories: values[0],
        protein_g: values[1],
        carbs_g: values[2],
        fat_g: values[3],
        order_instructions: orderInstructions.trim(),
      });

      console.log("STEP 4: Submission successful", result);

      Alert.alert(
        "Success",
        "Your meal was submitted for approval!"
      );

      setModalVisible(false);
      resetMealForm();

    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : String(err);

      console.log("SUBMISSION FAILED:", message);

      Alert.alert("Submission Failed", message);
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

    <View style={styles.rowBetween}>
      <Text style={styles.sectionTitle}>
        Nearby Restaurants
      </Text>

      <Pressable onPress={loadNearbyRestaurants}>
        <Text style={styles.link}>Refresh</Text>
      </Pressable>
    </View>

    {filteredRestaurants.map((restaurant) => (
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
                </Text>

                {!!meal.order_instructions && (
                  <View style={styles.instructionsBox}>
                    <Text style={styles.filterHeading}>
                      How to order
                    </Text>

                    <Text style={styles.instructionsText}>
                      {meal.order_instructions}
                    </Text>
                  </View>
                )}

                <View style={styles.ratingSection}>
                  <Text style={styles.filterHeading}>
                    Information Reliability
                  </Text>

                  <Text style={styles.ratingSummary}>
                    {meal.rating_count > 0
                      ? `${meal.average_rating.toFixed(1)} / 5 (${meal.rating_count} ratings)`
                      : "Not rated yet"}
                  </Text>

                  <View style={styles.starRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Pressable
                        key={star}
                        disabled={ratingInProgress === meal.id}
                        onPress={async () => {
                          try {
                            setRatingInProgress(meal.id);

                            await rateMeal(meal.id, star);

                            const updated = await getRestaurantMeals(
                              selectedRestaurant!.name
                            );

                            setMeals(updated);
                          } catch (err) {
                            const message =
                              err instanceof Error
                                ? err.message
                                : "Unable to submit rating.";

                            Alert.alert("Rating failed", message);
                          } finally {
                            setRatingInProgress(null);
                          }
                        }}
                      >
                        <Text style={styles.star}>
                          {star <= (meal.user_rating ?? 0) ? "★" : "☆"}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={styles.small}>
                    Tap a star to rate how reliable this information is.
                  </Text>
                </View>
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
              Meal Details
            </Text>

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
              Ordering Instructions
            </Text>

            <Text style={styles.small}>
              Tell other users how to order this meal and
              what modifications make it healthier.
            </Text>

            <TextInput
              style={[
                styles.input,
                styles.instructionsInput,
              ]}
              placeholder="Example: Order grilled chicken instead of fried and ask for dressing on the side."
              value={orderInstructions}
              onChangeText={setOrderInstructions}
              multiline
              numberOfLines={5}
              textAlignVertical="top"
            />

            <Text style={styles.small}>
              Community submissions require approval before
              they become visible to other users.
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
              <Text style={styles.cancelText}>
                Cancel
              </Text>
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
  instructionsInput: {
  minHeight: 110,
  textAlignVertical: "top",
  },
  instructionsBox: {
    backgroundColor: "#F4E7DF",
    padding: 12,
    borderRadius: 10,
    marginTop: 14,
  },

  instructionsText: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 20,
  },

  ratingSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },

  ratingSummary: {
    fontSize: 13,
    color: COLORS.text,
    fontWeight: "600",
  },

  starRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 8,
  },

  star: {
    fontSize: 30,
    color: COLORS.accent,
  },
});
