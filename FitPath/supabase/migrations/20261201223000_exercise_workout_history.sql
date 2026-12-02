-- FitPath Exercise Module Database Migration
-- Adds exercise preferences and workout history.
-- Includes user-specific security policies.

BEGIN;

-- 1. Add experience level to user profiles

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS experience_level TEXT
CHECK (
    experience_level IN (
        'Beginner',
        'Intermediate',
        'Advanced'
    )
);

-- 2. Create workout history table

CREATE TABLE IF NOT EXISTS public.workout_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id UUID NOT NULL
        REFERENCES auth.users(id) ON DELETE CASCADE,

    fitness_goal TEXT,

    experience_level TEXT
        CHECK (
            experience_level IN (
                'Beginner',
                'Intermediate',
                'Advanced'
            )
        ),

    gym_access BOOLEAN,

    exercises_completed INTEGER NOT NULL
        CHECK (exercises_completed > 0),

    sets_completed INTEGER NOT NULL
        CHECK (sets_completed > 0),

    duration_seconds INTEGER NOT NULL
        CHECK (duration_seconds >= 0),

    exercises JSONB NOT NULL,

    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Enable Row Level Security

ALTER TABLE public.workout_history
ENABLE ROW LEVEL SECURITY;

-- 4. Configure database permissions

REVOKE ALL ON public.workout_history
FROM anon, authenticated;

GRANT SELECT, INSERT
ON public.workout_history
TO authenticated;

-- 5. Configure user-specific security policies

DROP POLICY IF EXISTS "Users can view own workouts"
ON public.workout_history;

CREATE POLICY "Users can view own workouts"
ON public.workout_history
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own workouts"
ON public.workout_history;

CREATE POLICY "Users can insert own workouts"
ON public.workout_history
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 6. Improve workout history retrieval

CREATE INDEX IF NOT EXISTS workout_history_user_date_idx
ON public.workout_history (user_id, completed_at DESC);

COMMIT;