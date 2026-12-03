
import React from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import type { Restaurant } from "@/services/localFoodService";

type Props = {
  latitude: number;
  longitude: number;
  restaurants: Restaurant[];
  selectedPlaceId?: string;
  onSelectRestaurant: (restaurant: Restaurant) => void;
};

export default function RestaurantMap({
  latitude,
  longitude,
  restaurants,
  selectedPlaceId,
  onSelectRestaurant,
}: Props) {
  const selectedRestaurant = restaurants.find(
    (restaurant) => restaurant.placeId === selectedPlaceId
  );

  const mapLatitude =
    selectedRestaurant?.latitude ?? latitude;

  const mapLongitude =
    selectedRestaurant?.longitude ?? longitude;

  const mapUrl =
    `https://www.openstreetmap.org/?mlat=${mapLatitude}` +
    `&mlon=${mapLongitude}#map=16/${mapLatitude}/${mapLongitude}`;

  const openMap = () => {
    Linking.openURL(mapUrl);
  };

  return (
    <View style={styles.container}>
      <View style={styles.mapPreview}>
        <Text style={styles.mapIcon}>📍</Text>

        <Text style={styles.title}>
          Nearby Restaurants
        </Text>

        <Text style={styles.description}>
          {restaurants.length} restaurants found near your location.
        </Text>

        <Pressable
          style={styles.mapButton}
          onPress={openMap}
        >
          <Text style={styles.mapButtonText}>
            Open OpenStreetMap
          </Text>
        </Pressable>

        <Text style={styles.attribution}>
          © OpenStreetMap contributors
        </Text>
      </View>

      <Text style={styles.sectionTitle}>
        Restaurant Locations
      </Text>

      <ScrollView style={styles.restaurantList}>
        {restaurants.map((restaurant) => {
          const selected =
            selectedPlaceId === restaurant.placeId;

          return (
            <Pressable
              key={restaurant.placeId}
              style={[
                styles.restaurantItem,
                selected && styles.selectedRestaurant,
              ]}
              onPress={() => onSelectRestaurant(restaurant)}
            >
              <View style={styles.restaurantInfo}>
                <Text style={styles.restaurantName}>
                  {restaurant.name}
                </Text>

                <Text style={styles.restaurantAddress}>
                  {restaurant.address || "Address unavailable"}
                </Text>
              </View>

              <Text style={styles.selectText}>
                {selected ? "Selected" : "View"}
              </Text>
            </Pressable>
          );
        })}

        {restaurants.length === 0 && (
          <Text style={styles.emptyText}>
            No nearby restaurants found.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    height: 420,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  mapPreview: {
    height: 170,
    backgroundColor: "#F3EDE6",
    alignItems: "center",
    justifyContent: "center",
    padding: 15,
  },
  mapIcon: {
    fontSize: 30,
    marginBottom: 5,
  },
  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#430C10",
  },
  description: {
    fontSize: 12,
    color: "#4D341D",
    marginTop: 5,
    textAlign: "center",
  },
  mapButton: {
    backgroundColor: "#CF7B56",
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 8,
    marginTop: 12,
  },
  mapButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  attribution: {
    position: "absolute",
    bottom: 5,
    right: 8,
    fontSize: 9,
    color: "#333333",
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#430C10",
    padding: 12,
  },
  restaurantList: {
    flex: 1,
  },
  restaurantItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: "#EEEEEE",
  },
  selectedRestaurant: {
    backgroundColor: "#F3EDE6",
  },
  restaurantInfo: {
    flex: 1,
    marginRight: 10,
  },
  restaurantName: {
    fontWeight: "bold",
    color: "#430C10",
    fontSize: 13,
  },
  restaurantAddress: {
    fontSize: 11,
    color: "#666666",
    marginTop: 3,
  },
  selectText: {
    color: "#CF7B56",
    fontWeight: "bold",
    fontSize: 12,
  },
  emptyText: {
    padding: 15,
    color: "#666666",
  },
});
