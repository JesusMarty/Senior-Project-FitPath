
import MapView, {
  Marker,
  UrlTile,
} from "react-native-maps";

import { StyleSheet, Text, View } from "react-native";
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
  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        mapType="none"
        initialRegion={{
          latitude,
          longitude,
          latitudeDelta: 0.035,
          longitudeDelta: 0.035,
        }}
        showsUserLocation
        showsMyLocationButton
      >
        <UrlTile
          urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maximumZ={19}
          tileSize={256}
        />

        {restaurants.map((restaurant) => (
          <Marker
            key={restaurant.placeId}
            coordinate={{
              latitude: restaurant.latitude,
              longitude: restaurant.longitude,
            }}
            title={restaurant.name}
            description={restaurant.address}
            pinColor={
              selectedPlaceId === restaurant.placeId
                ? "#16A34A"
                : "#D97706"
            }
            onPress={() => onSelectRestaurant(restaurant)}
          />
        ))}
      </MapView>

      <View style={styles.attribution}>
        <Text style={styles.attributionText}>
          © OpenStreetMap contributors
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 300,
    width: "100%",
    borderRadius: 14,
    overflow: "hidden",
  },
  map: {
    flex: 1,
  },
  attribution: {
    position: "absolute",
    right: 5,
    bottom: 5,
    backgroundColor: "rgba(255,255,255,0.9)",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
  },
  attributionText: {
    fontSize: 9,
    color: "#333",
  },
});
