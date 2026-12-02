import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";

import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type ExperienceLevel = "Beginner" | "Intermediate" | "Advanced";

export default function ExerciseSetup() {
  const { mode } = useLocalSearchParams<{
    mode?: string;
  }>();

  const isEditing = mode === "edit";

  const [experience, setExperience] =
    useState<ExperienceLevel>("Beginner");

  const [gymAccess, setGymAccess] = useState("Yes");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);

  // Load existing exercise preferences
  useEffect(() => {
    let active = true;

    const loadPreferences = async () => {
      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;

        if (!user) {
          router.replace("/login");
          return;
        }

        const { data, error } = await supabase
          .from("profiles")
          .select("gym_access, experience_level")
          .eq("id", user.id)
          .maybeSingle();

        if (error) throw error;

        if (active && data) {
          if (data.gym_access != null) {
            setGymAccess(data.gym_access ? "Yes" : "No");
          }

          if (
            data.experience_level === "Beginner" ||
            data.experience_level === "Intermediate" ||
            data.experience_level === "Advanced"
          ) {
            setExperience(data.experience_level);
          }
        }
      } catch (error) {
        console.error("Load exercise preferences error:", error);

        if (active) {
          setMessage("Unable to load exercise preferences. Please reopen this screen.");
          setLoadFailed(true);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPreferences();

    return () => {
      active = false;
    };
  }, []);

  // Save exercise preferences
  const handleSave = async () => {
    if (saving || loading || loadFailed) return;

    setSaving(true);
    setMessage("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        router.replace("/login");
        return;
      }

      const { error } = await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            gym_access: gymAccess === "Yes",
            experience_level: experience,
          },
          { onConflict: "id" }
        );

      if (error) throw error;

      if (isEditing) {
        router.replace("/(home_tabs)/account");
      } else {
        router.push("/recommended-plan");
      }
    } catch (error: any) {
      console.error("Save exercise preferences error:", error);

      setMessage(
        error?.message ?? "Unable to save exercise preferences."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
    >
      {/* Top section */}
      <View style={styles.topRow}>
        <Pressable
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backText}>← Back</Text>
        </Pressable>

        <Text style={styles.step}>Step 5 of 6</Text>
      </View>

      {/* Progress bar */}
      <View style={styles.progressContainer}>
        <View style={styles.progressActive} />
        <View style={styles.progressActive} />
        <View style={styles.progressActive} />
        <View style={styles.progressActive} />
        <View style={styles.progressActive} />
        <View style={styles.progressInactive} />
      </View>

      {/* Title */}
      <Text style={styles.title}>
        Set up your exercise plan
      </Text>

      <Text style={styles.subtitle}>
        Choose your current experience and available equipment.
      </Text>

      {/* Experience Level */}
      <Text style={styles.label}>Experience level</Text>

      <View style={styles.experienceRow}>
        {(
          ["Beginner", "Intermediate", "Advanced"] as ExperienceLevel[]
        ).map((level) => (
          <Pressable
            key={level}
            disabled={loading || saving || loadFailed}
            style={[
              styles.experienceOption,
              experience === level && styles.selectedExperience,
            ]}
            onPress={() => setExperience(level)}
          >
            <Text
              style={[
                styles.experienceText,
                experience === level && styles.selectedExperienceText,
              ]}
            >
              {level}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Gym Access */}
      <Text style={styles.label}>
        Do you have access to a gym?
      </Text>

      <View style={styles.gymRow}>
        {["Yes", "No"].map((option) => (
          <Pressable
            key={option}
            disabled={loading || saving || loadFailed}
            style={[
              styles.gymOption,
              gymAccess === option && styles.selectedGym,
            ]}
            onPress={() => setGymAccess(option)}
          >
            <Text style={styles.gymText}>
              {gymAccess === option ? "●" : "○"} {option}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Error message */}
      {message !== "" && (
        <Text style={styles.message}>{message}</Text>
      )}

      {/* Continue */}
      <Pressable
        style={[
          styles.button,
          (saving || loading || loadFailed) && styles.disabledButton,
        ]}
        onPress={handleSave}
        disabled={saving || loading || loadFailed}
      >
        {saving || loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>
            {isEditing ? "Save Changes" : "Build my plan"}
          </Text>
        )}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#fff",
  },

  container: {
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },

  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  backButton: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },

  backText: {
    fontSize: 14,
    fontWeight: "500",
  },

  step: {
    fontSize: 14,
    color: "#555",
  },

  progressContainer: {
    flexDirection: "row",
    gap: 6,
    marginTop: 20,
    marginBottom: 30,
  },

  progressActive: {
    flex: 1,
    height: 3,
    backgroundColor: "#292929",
  },

  progressInactive: {
    flex: 1,
    height: 3,
    backgroundColor: "#ddd",
  },

  title: {
    fontSize: 28,
    fontWeight: "700",
    marginBottom: 8,
  },

  subtitle: {
    fontSize: 16,
    color: "#666",
    lineHeight: 22,
    marginBottom: 30,
  },

  label: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 10,
  },

  experienceRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 30,
  },

  experienceOption: {
    flex: 1,
    height: 45,
    borderWidth: 1,
    borderColor: "#aaa",
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },

  selectedExperience: {
    backgroundColor: "#292929",
    borderColor: "#292929",
  },

  experienceText: {
    fontSize: 12,
    color: "#292929",
  },

  selectedExperienceText: {
    color: "#fff",
    fontWeight: "600",
  },

  gymRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },

  gymOption: {
    flex: 1,
    height: 50,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    justifyContent: "center",
    paddingHorizontal: 14,
  },

  selectedGym: {
    borderWidth: 2,
    borderColor: "#292929",
    backgroundColor: "#f5f5f5",
  },

  gymText: {
    fontSize: 14,
  },

  message: {
    fontSize: 14,
    color: "#d32f2f",
    marginBottom: 12,
  },

  button: {
    height: 50,
    backgroundColor: "#292929",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },

  disabledButton: {
    opacity: 0.6,
  },

  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});