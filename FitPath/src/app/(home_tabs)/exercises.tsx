import { useCallback, useEffect, useState } from "react";
import {
  Text,
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
} from "react-native";

import { router, useFocusEffect } from "expo-router";
import { supabase } from "../../lib/supabase";

type Exercise = {
  name: string;
  sets: number;
  reps: string;
  rest: number;
  instructions: string;
};
type WorkoutHistory = {
  id: string;
  fitness_goal: string | null;
  experience_level: string | null;
  exercises_completed: number;
  sets_completed: number;
  duration_seconds: number;
  completed_at: string;
};

type Profile = {
  fitness_goal: string | null;
  experience_level: string | null;
  gym_access: boolean | null;
  workout_days: string[] | null;
};

// Generate exercises based on user preferences
function generateExercises(profile: Profile): Exercise[] {
  const level = profile.experience_level || "Beginner";
  const goal = (profile.fitness_goal || "").toLowerCase();
  const gym = profile.gym_access === true;

  const sets =
    level === "Advanced" ? 4 :
    level === "Intermediate" ? 3 : 2;

  const reps =
    level === "Advanced" ? 15 :
    level === "Intermediate" ? 12 : 8;

  const strength =
    goal.includes("muscle") ||
    goal.includes("bulk") ||
    goal.includes("strength");

  const weightLoss =
    goal.includes("lose") ||
    goal.includes("loss");

  // Gym strength workout
  if (gym && strength) {
    return [
      {
        name: "Dumbbell squat",
        sets,
        reps: `${reps} reps`,
        rest: 60,
        instructions:
          "Hold dumbbells at your sides. Bend your knees, lower your hips, and return to standing.",
      },
      {
        name: "Dumbbell bench press",
        sets,
        reps: `${reps} reps`,
        rest: 60,
        instructions:
          "Lie on a bench and press the dumbbells upward with controlled movement.",
      },
      {
        name: "Seated cable row",
        sets,
        reps: `${reps} reps`,
        rest: 60,
        instructions:
          "Sit upright and pull the cable handle toward your torso.",
      },
      {
        name: "Dumbbell curls",
        sets,
        reps: `${reps} reps`,
        rest: 45,
        instructions:
          "Keep your elbows near your sides and slowly curl the dumbbells upward.",
      },
    ];
  }

  // Gym cardio workout
  if (gym && weightLoss) {
    return [
      {
        name: "Treadmill walking",
        sets: 1,
        reps: "10 min",
        rest: 60,
        instructions:
          "Walk at a comfortable pace and gradually increase your speed.",
      },
      {
        name: "Stationary cycling",
        sets: 1,
        reps: "8 min",
        rest: 60,
        instructions:
          "Adjust the seat and cycle at a comfortable resistance.",
      },
      {
        name: "Goblet squat",
        sets,
        reps: `${reps} reps`,
        rest: 45,
        instructions:
          "Hold a light dumbbell near your chest and perform controlled squats.",
      },
      {
        name: "Elliptical",
        sets: 1,
        reps: "5 min",
        rest: 30,
        instructions:
          "Maintain an upright posture and move at a steady pace.",
      },
    ];
  }

  // General gym workout
  if (gym) {
    return [
      {
        name: "Goblet squat",
        sets,
        reps: `${reps} reps`,
        rest: 60,
        instructions:
          "Hold a dumbbell near your chest, lower your hips, and stand back up.",
      },
      {
        name: "Incline push-up",
        sets,
        reps: `${reps} reps`,
        rest: 45,
        instructions:
          "Place your hands on a stable elevated surface and perform controlled push-ups.",
      },
      {
        name: "Seated cable row",
        sets,
        reps: `${reps} reps`,
        rest: 60,
        instructions:
          "Pull the cable toward your torso while keeping your back straight.",
      },
      {
        name: "Dead bug",
        sets,
        reps: `${reps} / side`,
        rest: 30,
        instructions:
          "Lie on your back and slowly extend opposite arms and legs.",
      },
    ];
  }

  // Home strength workout
  if (strength) {
    return [
      {
        name: "Bodyweight squat",
        sets,
        reps: `${reps} reps`,
        rest: 45,
        instructions:
          "Stand with your feet shoulder-width apart. Lower your hips and return to standing.",
      },
      {
        name: "Push-up",
        sets,
        reps: `${reps} reps`,
        rest: 45,
        instructions:
          "Keep your body straight and bend your elbows to lower your chest.",
      },
      {
        name: "Reverse lunge",
        sets,
        reps: `${reps} / side`,
        rest: 45,
        instructions:
          "Step backward, bend both knees, and return to standing.",
      },
      {
        name: "Glute bridge",
        sets,
        reps: `${reps} reps`,
        rest: 30,
        instructions:
          "Lie on your back with bent knees and lift your hips.",
      },
    ];
  }

  // Home weight-loss workout
  if (weightLoss) {
    return [
      {
        name: "March in place",
        sets,
        reps: "45 sec",
        rest: 30,
        instructions:
          "March in place while lifting your knees comfortably.",
      },
      {
        name: "Bodyweight squat",
        sets,
        reps: `${reps} reps`,
        rest: 45,
        instructions:
          "Lower your hips as if sitting in a chair, then stand upright.",
      },
      {
        name: "Standing knee raises",
        sets,
        reps: "30 sec",
        rest: 30,
        instructions:
          "Alternate lifting each knee toward your waist.",
      },
      {
        name: "Plank",
        sets,
        reps: "30 sec",
        rest: 30,
        instructions:
          "Support your body on your forearms and toes while keeping your back straight.",
      },
    ];
  }

  // General home workout
  return [
    {
      name: "Bodyweight squat",
      sets,
      reps: `${reps} reps`,
      rest: 45,
      instructions:
        "Stand with your feet shoulder-width apart. Bend your knees and lower your hips before standing.",
    },
    {
      name: "Reverse lunge",
      sets,
      reps: `${reps} / side`,
      rest: 45,
      instructions:
        "Step backward with one leg, lower your body, and return to standing.",
    },
    {
      name: level === "Beginner"
        ? "March in place"
        : "Jumping jacks",
      sets,
      reps: "30 sec",
      rest: 30,
      instructions:
        level === "Beginner"
          ? "March in place at a comfortable pace."
          : "Jump your feet apart while raising your arms overhead, then return to the starting position.",
    },
    {
      name: "Plank",
      sets,
      reps: level === "Advanced"
        ? "60 sec"
        : level === "Intermediate"
        ? "45 sec"
        : "20 sec",
      rest: 30,
      instructions:
        "Keep your body straight while supporting yourself on your forearms and toes.",
    },
  ];
}

function StatTile({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue}>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
  );
}

export default function Exercises() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [expandedExercise, setExpandedExercise] =
    useState<string | null>(null);

  const [workoutStarted, setWorkoutStarted] = useState(false);
  const [workoutFinished, setWorkoutFinished] = useState(false);

  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [completedSets, setCompletedSets] = useState(0);
  const [totalCompleted, setTotalCompleted] = useState(0);

  const [restTimer, setRestTimer] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [savingWorkout, setSavingWorkout] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [workoutHistory, setWorkoutHistory] =
  useState<WorkoutHistory[]>([]);

  // Retrieve user preferences from Supabase
  useFocusEffect(
    useCallback(() => {
      let active = true;

      const loadProfile = async () => {
        if (workoutStarted) return;

        setLoading(true);
        setError("");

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

          const { data, error: profileError } = await supabase
            .from("profiles")
            .select(
              "fitness_goal, experience_level, gym_access, workout_days"
            )
            .eq("id", user.id)
            .maybeSingle();

          if (profileError) throw profileError;
          const { data: history, error: historyError } =
  await supabase
    .from("workout_history")
    .select(
      "id, fitness_goal, experience_level, exercises_completed, sets_completed, duration_seconds, completed_at"
    )
    .eq("user_id", user.id)
    .order("completed_at", { ascending: false })
    .limit(10);

if (active) {
  if (historyError) {
    setHistoryError("Unable to load workout history.");
  } else {
    setHistoryError("");
    setWorkoutHistory(history || []);
  }
}

          if (!data) {
            throw new Error("Please complete your fitness profile.");
          }

          if (active) {
            setProfile(data);
            setExercises(generateExercises(data));
          }
        } catch (err: any) {
          if (active) {
            setError(
              err?.message || "Unable to load exercise recommendations."
            );
          }
        } finally {
          if (active) setLoading(false);
        }
      };

      loadProfile();

      return () => {
        active = false;
      };
    }, [workoutStarted])
  );

  // Rest countdown
  useEffect(() => {
    if (restTimer <= 0) return;

    const timer = setTimeout(() => {
      setRestTimer((current) => Math.max(0, current - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [restTimer]);

  const totalSets = exercises.reduce(
    (total, exercise) => total + exercise.sets,
    0
  );

  const progress =
    totalSets > 0
      ? Math.round((totalCompleted / totalSets) * 100)
      : 0;

  const currentExercise = exercises[exerciseIndex];

  const level = profile?.experience_level || "Beginner";

  const estimatedMinutes =
    level === "Advanced" ? 40 :
    level === "Intermediate" ? 30 : 20;

  // Start workout
  const startWorkout = () => {
    if (exercises.length === 0) return;

    setExerciseIndex(0);
    setCompletedSets(0);
    setTotalCompleted(0);
    setRestTimer(0);
    setWorkoutFinished(false);
    setDuration(0);
    setStartTime(Date.now());
    setWorkoutStarted(true);
  };

  // Complete current set
  const completeSet = () => {
    if (!currentExercise || restTimer > 0) return;
    if (totalCompleted >= totalSets) return;

    const nextSet = completedSets + 1;
    const nextTotal = totalCompleted + 1;

    setTotalCompleted(nextTotal);

    // All exercises completed
    if (nextTotal === totalSets) {
      setCompletedSets(nextSet);
      setRestTimer(0);
      return;
    }

    // Move to next exercise
    if (nextSet >= currentExercise.sets) {
      setExerciseIndex((current) => current + 1);
      setCompletedSets(0);
    } else {
      setCompletedSets(nextSet);
    }

    setRestTimer(currentExercise.rest);
  };

  // Finish workout
  const finishWorkout = async () => {
  if (
    totalCompleted !== totalSets ||
    savingWorkout ||
    !profile
  ) {
    return;
  }

  setSavingWorkout(true);
  setSaveError("");

  const elapsed = Math.round(
    (Date.now() - startTime) / 1000
  );

  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (!user) {
      throw new Error("Please sign in again.");
    }

    const { error: insertError } = await supabase
      .from("workout_history")
      .insert({
        user_id: user.id,
        fitness_goal: profile.fitness_goal,
        experience_level:
          profile.experience_level || "Beginner",
        gym_access: profile.gym_access,
        exercises_completed: exercises.length,
        sets_completed: totalCompleted,
        duration_seconds: elapsed,
        exercises: exercises,
      });

    if (insertError) throw insertError;

    setDuration(elapsed);
    setRestTimer(0);
    setWorkoutFinished(true);
    setWorkoutStarted(false);

  } catch (err: any) {
    console.error("Workout save error:", err);

    setSaveError(
      err?.message || "Unable to save workout. Please try again."
    );
  } finally {
    setSavingWorkout(false);
  }
};
  const cancelWorkout = () => {
    setWorkoutStarted(false);
    setWorkoutFinished(false);
    setExerciseIndex(0);
    setCompletedSets(0);
    setTotalCompleted(0);
    setRestTimer(0);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#292929" />

        <Text style={styles.subtitle}>
          Loading your workout plan...
        </Text>
      </View>
    );
  }

  if (error && !workoutFinished) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>

        <Pressable
          style={styles.darkButton}
          onPress={() => router.push("/(home_tabs)/account")}
        >
          <Text style={styles.darkButtonText}>
            Go to Account
          </Text>
        </Pressable>
      </View>
    );
  }

  // Workout completion screen
  if (workoutFinished) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>Workout Complete!</Text>

        <Text style={styles.subtitle}>
          Great job completing your workout.
        </Text>

        <View style={styles.summaryCard}>
          <Text style={styles.successIcon}>✓</Text>

          <Text style={styles.summaryTitle}>
            100% Completed
          </Text>

          <Text style={styles.summaryText}>
            Exercises: {exercises.length}
          </Text>

          <Text style={styles.summaryText}>
            Sets completed: {totalCompleted}
          </Text>

          <Text style={styles.summaryText}>
            Duration: {Math.floor(duration / 60)} min{" "}
            {duration % 60} sec
          </Text>

          <Text style={styles.summaryText}>
            Experience level: {level}
          </Text>

          <Text style={styles.subtitle}>
            Workout successfully saved to your history.
          </Text>
        </View>

        <Pressable
          style={styles.darkButton}
          onPress={() => setWorkoutFinished(false)}
        >
          <Text style={styles.darkButtonText}>
            Back to Exercises
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  // Active workout screen
  if (workoutStarted && currentExercise) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.container}
      >
        <Text style={styles.title}>Workout in Progress</Text>

        <Text style={styles.subtitle}>
          Exercise {exerciseIndex + 1} of {exercises.length}
        </Text>

        <View style={styles.progressBackground}>
          <View
            style={[
              styles.progressFill,
              { width: `${progress}%` },
            ]}
          />
        </View>

        <Text style={styles.progressText}>
          {progress}% completed
        </Text>

        <View style={styles.workoutCard}>
          <Text style={styles.exerciseTitle}>
            {currentExercise.name}
          </Text>

          <Text style={styles.workoutDetail}>
            Sets completed: {completedSets} / {currentExercise.sets}
          </Text>

          <Text style={styles.workoutDetail}>
            Target: {currentExercise.reps}
          </Text>

          <Text style={styles.instructions}>
            {currentExercise.instructions}
          </Text>
        </View>

        {restTimer > 0 && (
          <View style={styles.restCard}>
            <Text style={styles.restLabel}>Rest Time</Text>

            <Text style={styles.timer}>
              {restTimer}s
            </Text>

            <Pressable onPress={() => setRestTimer(0)}>
              <Text style={styles.skipText}>
                Skip Rest
              </Text>
            </Pressable>
          </View>
        )}

       {saveError !== "" && (
  <Text style={styles.error}>
    {saveError}
  </Text>
)}

{totalCompleted === totalSets ? (
  <Pressable
    disabled={savingWorkout}
    style={[
      styles.darkButton,
      savingWorkout && styles.disabledButton,
    ]}
    onPress={finishWorkout}
  >
    {savingWorkout ? (
      <ActivityIndicator color="#fff" />
    ) : (
      <Text style={styles.darkButtonText}>
        Finish Workout
      </Text>
    )}
  </Pressable>
) : (
  <Pressable
    disabled={restTimer > 0}
    style={[
      styles.darkButton,
      restTimer > 0 && styles.disabledButton,
    ]}
    onPress={completeSet}
  >
    <Text style={styles.darkButtonText}>
      {restTimer > 0
        ? "Resting..."
        : "Complete Set"}
    </Text>
  </Pressable>
)}

        <Pressable
          style={styles.cancelButton}
          onPress={cancelWorkout}
        >
          <Text style={styles.cancelText}>
            Cancel Workout
          </Text>
        </Pressable>
      </ScrollView>
    );
  }

  // Recommended exercises screen
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
    >
      <Text style={styles.title}>
        Recommended Exercises
      </Text>

      <Text style={styles.subtitle}>
        Personalized for your {level.toLowerCase()} level and{" "}
        {profile?.gym_access === true
          ? "gym access"
          : "home workout"}
      </Text>

      <View style={styles.preferenceCard}>
        <Text style={styles.preferenceText}>
          Goal: {profile?.fitness_goal || "Not set"}
        </Text>

        <Text style={styles.preferenceText}>
          Gym access:{" "}
          {profile?.gym_access == null
            ? "Not set"
            : profile.gym_access
            ? "Yes"
            : "No"}
        </Text>

        <Text style={styles.preferenceText}>
          Workout days:{" "}
          {profile?.workout_days?.length
            ? profile.workout_days.join(", ")
            : "Not set"}
        </Text>

        <Pressable
          onPress={() =>
            router.push({
              pathname: "/exercise-setup",
              params: { mode: "edit" },
            })
          }
        >
          <Text style={styles.editText}>
            Edit exercise preferences ›
          </Text>
        </Pressable>
      </View>

      <View style={styles.tileRow}>
        <StatTile
          value={`~${estimatedMinutes} min`}
          label="Duration"
        />

        <StatTile
          value={`${exercises.length}`}
          label="Exercises"
        />

        <StatTile
          value={level}
          label="Level"
        />
      </View>

      {exercises.map((exercise) => (
        <View key={exercise.name}>
          <Pressable
            style={({ pressed }) => [
              styles.card,
              pressed && styles.pressed,
            ]}
            onPress={() =>
              setExpandedExercise(
                expandedExercise === exercise.name
                  ? null
                  : exercise.name
              )
            }
          >
            <View style={styles.thumb}>
              <Text style={styles.thumbText}>
                {exercise.name.charAt(0)}
              </Text>
            </View>

            <View style={styles.cardBody}>
              <Text style={styles.cardName}>
                {exercise.name}
              </Text>

              <Text style={styles.cardMeta}>
                {exercise.sets} sets • {exercise.reps} • Rest{" "}
                {exercise.rest} sec
              </Text>
            </View>

            <Text style={styles.chevron}>
              {expandedExercise === exercise.name ? "⌄" : "›"}
            </Text>
          </Pressable>

          {expandedExercise === exercise.name && (
            <View style={styles.instructionCard}>
              <Text style={styles.instructionTitle}>
                How to perform
              </Text>

              <Text style={styles.instructions}>
                {exercise.instructions}
              </Text>
            </View>
          )}
        </View>
      ))}

      <Pressable
        style={({ pressed }) => [
          styles.darkButton,
          pressed && styles.pressed,
        ]}
        onPress={startWorkout}
      >
        <Text style={styles.darkButtonText}>
          Start Workout
        </Text>
      </Pressable>

      {/* Workout History */}
<View style={{ marginTop: 24 }}>
  <Text style={styles.title}>
    Workout History
  </Text>

  <Text style={styles.subtitle}>
    Your recently completed workouts
  </Text>

  {historyError !== "" ? (
    <Text style={styles.error}>
      {historyError}
    </Text>
  ) : workoutHistory.length === 0 ? (
    <View style={styles.summaryCard}>
      <Text style={styles.subtitle}>
        No completed workouts yet.
      </Text>
    </View>
  ) : (
    workoutHistory.map((workout) => (
      <View
        key={workout.id}
        style={[
          styles.workoutCard,
          { marginTop: 12 },
        ]}
      >
        <Text style={styles.cardName}>
          Completed Workout ✓
        </Text>

        <Text style={styles.cardMeta}>
          {new Date(workout.completed_at).toLocaleString()}
        </Text>

        <Text style={styles.workoutDetail}>
          Goal: {workout.fitness_goal || "Not set"}
        </Text>

        <Text style={styles.workoutDetail}>
          Level: {workout.experience_level || "Not set"}
        </Text>

        <Text style={styles.workoutDetail}>
          Exercises: {workout.exercises_completed}
        </Text>

        <Text style={styles.workoutDetail}>
          Sets completed: {workout.sets_completed}
        </Text>

        <Text style={styles.workoutDetail}>
          Duration: {Math.floor(workout.duration_seconds / 60)} min{" "}
          {workout.duration_seconds % 60} sec
        </Text>
      </View>
    ))
  )}
</View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#fafafa",
  },

  container: {
    padding: 16,
    paddingTop: 24,
    paddingBottom: 32,
  },

  center: {
    flex: 1,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111",
  },

  subtitle: {
    fontSize: 13,
    color: "#6b6b6b",
    marginTop: 6,
  },

  pressed: {
    opacity: 0.6,
  },

  preferenceCard: {
    backgroundColor: "#efefef",
    borderRadius: 8,
    padding: 14,
    marginTop: 16,
    gap: 6,
  },

  preferenceText: {
    fontSize: 13,
    color: "#333",
  },

  editText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111",
    marginTop: 8,
  },

  tileRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 16,
    marginBottom: 16,
  },

  tile: {
    flex: 1,
    backgroundColor: "#efefef",
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },

  tileValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#111",
  },

  tileLabel: {
    fontSize: 11,
    color: "#6b6b6b",
    marginTop: 2,
  },

  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#cfcfcf",
    borderRadius: 10,
    backgroundColor: "#fff",
  },

  thumb: {
    width: 44,
    height: 44,
    borderRadius: 4,
    backgroundColor: "#efefef",
    marginRight: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  thumbText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#555",
  },

  cardBody: {
    flex: 1,
  },

  cardName: {
    fontSize: 13,
    fontWeight: "700",
    color: "#111",
  },

  cardMeta: {
    fontSize: 11,
    color: "#6b6b6b",
    marginTop: 3,
  },

  chevron: {
    fontSize: 18,
    color: "#111",
    marginLeft: 8,
  },

  instructionCard: {
    padding: 14,
    backgroundColor: "#efefef",
    borderRadius: 8,
    marginBottom: 12,
  },

  instructionTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 8,
  },

  instructions: {
    fontSize: 14,
    color: "#555",
    lineHeight: 22,
    marginTop: 8,
  },

  darkButton: {
    marginTop: 8,
    minHeight: 46,
    paddingHorizontal: 20,
    borderRadius: 8,
    backgroundColor: "#2a2a2a",
    alignItems: "center",
    justifyContent: "center",
  },

  darkButtonText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#fff",
  },

  disabledButton: {
    opacity: 0.5,
  },

  progressBackground: {
    height: 12,
    backgroundColor: "#ddd",
    borderRadius: 6,
    overflow: "hidden",
    marginTop: 20,
  },

  progressFill: {
    height: 12,
    backgroundColor: "#292929",
    borderRadius: 6,
  },

  progressText: {
    fontSize: 13,
    color: "#555",
    marginTop: 8,
    marginBottom: 20,
  },

  workoutCard: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
  },

  exerciseTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 12,
  },

  workoutDetail: {
    fontSize: 15,
    marginBottom: 8,
    color: "#333",
  },

  restCard: {
    backgroundColor: "#efefef",
    padding: 20,
    borderRadius: 10,
    alignItems: "center",
    marginBottom: 16,
  },

  restLabel: {
    fontSize: 16,
    fontWeight: "600",
  },

  timer: {
    fontSize: 42,
    fontWeight: "700",
    marginVertical: 10,
  },

  skipText: {
    fontSize: 14,
    fontWeight: "600",
    textDecorationLine: "underline",
  },

  cancelButton: {
    padding: 15,
    alignItems: "center",
    marginTop: 8,
  },

  cancelText: {
    color: "#b42318",
    fontWeight: "600",
  },

  summaryCard: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 24,
    alignItems: "center",
    marginVertical: 24,
  },

  successIcon: {
    fontSize: 60,
    color: "#27864a",
    fontWeight: "700",
  },

  summaryTitle: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 16,
  },

  summaryText: {
    fontSize: 15,
    color: "#333",
    marginBottom: 10,
  },

  error: {
    color: "#b42318",
    fontSize: 14,
    marginBottom: 16,
  },
});