-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create users table (if not exists)
CREATE TABLE IF NOT EXISTS users (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    age INTEGER,
    fitness_goal TEXT CHECK (fitness_goal IN ('muscle_gain', 'fat_loss', 'endurance', 'strength', 'general_fitness')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create workout_logs table (if not exists)
CREATE TABLE IF NOT EXISTS workout_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    exercise_name TEXT NOT NULL,
    sets INTEGER NOT NULL,
    reps INTEGER NOT NULL,
    weight DECIMAL(10,2),
    workout_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create diet_logs table (if not exists)
CREATE TABLE IF NOT EXISTS diet_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    calories INTEGER,
    protein DECIMAL(10,2),
    carbs DECIMAL(10,2),
    fats DECIMAL(10,2),
    summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create sleep_logs table (if not exists)
CREATE TABLE IF NOT EXISTS sleep_logs (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    hours DECIMAL(4,2) NOT NULL,
    quality TEXT CHECK (quality IN ('poor', 'fair', 'good', 'excellent')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create ai_suggestions table (if not exists)
CREATE TABLE IF NOT EXISTS ai_suggestions (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workout_tips TEXT,
    diet_suggestions TEXT,
    rest_recovery_advice TEXT,
    injury_prevention TEXT,
    motivation TEXT,
    ai_model TEXT DEFAULT 'gemini-pro',
    analysis_period_days INTEGER NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance (if not exists)
CREATE INDEX IF NOT EXISTS idx_workout_logs_user_id ON workout_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_workout_logs_date ON workout_logs(workout_date);
CREATE INDEX IF NOT EXISTS idx_workout_logs_user_date ON workout_logs(user_id, workout_date);

CREATE INDEX IF NOT EXISTS idx_diet_logs_user_id ON diet_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_diet_logs_date ON diet_logs(date);
CREATE INDEX IF NOT EXISTS idx_diet_logs_user_date ON diet_logs(user_id, date);

CREATE INDEX IF NOT EXISTS idx_sleep_logs_user_id ON sleep_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_sleep_logs_date ON sleep_logs(date);
CREATE INDEX IF NOT EXISTS idx_sleep_logs_user_date ON sleep_logs(user_id, date);

CREATE INDEX IF NOT EXISTS idx_ai_suggestions_user_id ON ai_suggestions(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_suggestions_created_at ON ai_suggestions(created_at);

-- Enable Row Level Security (RLS) - these will be ignored if already enabled
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE diet_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sleep_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_suggestions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist and recreate them
DROP POLICY IF EXISTS "Users can view own profile" ON users;
DROP POLICY IF EXISTS "Users can update own profile" ON users;
DROP POLICY IF EXISTS "Users can insert own profile" ON users;

DROP POLICY IF EXISTS "Users can view own workout logs" ON workout_logs;
DROP POLICY IF EXISTS "Users can insert own workout logs" ON workout_logs;
DROP POLICY IF EXISTS "Users can update own workout logs" ON workout_logs;
DROP POLICY IF EXISTS "Users can delete own workout logs" ON workout_logs;

DROP POLICY IF EXISTS "Users can view own diet logs" ON diet_logs;
DROP POLICY IF EXISTS "Users can insert own diet logs" ON diet_logs;
DROP POLICY IF EXISTS "Users can update own diet logs" ON diet_logs;
DROP POLICY IF EXISTS "Users can delete own diet logs" ON diet_logs;

DROP POLICY IF EXISTS "Users can view own sleep logs" ON sleep_logs;
DROP POLICY IF EXISTS "Users can insert own sleep logs" ON sleep_logs;
DROP POLICY IF EXISTS "Users can update own sleep logs" ON sleep_logs;
DROP POLICY IF EXISTS "Users can delete own sleep logs" ON sleep_logs;

DROP POLICY IF EXISTS "Users can view own ai suggestions" ON ai_suggestions;
DROP POLICY IF EXISTS "Service role can insert ai suggestions" ON ai_suggestions;

-- Create RLS policies for users table
CREATE POLICY "Users can view own profile" ON users
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON users
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile" ON users
    FOR INSERT WITH CHECK (auth.uid() = id);

-- Create RLS policies for workout_logs table
CREATE POLICY "Users can view own workout logs" ON workout_logs
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own workout logs" ON workout_logs
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own workout logs" ON workout_logs
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own workout logs" ON workout_logs
    FOR DELETE USING (auth.uid() = user_id);

-- Create RLS policies for diet_logs table
CREATE POLICY "Users can view own diet logs" ON diet_logs
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own diet logs" ON diet_logs
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own diet logs" ON diet_logs
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own diet logs" ON diet_logs
    FOR DELETE USING (auth.uid() = user_id);

-- Create RLS policies for sleep_logs table
CREATE POLICY "Users can view own sleep logs" ON sleep_logs
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own sleep logs" ON sleep_logs
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own sleep logs" ON sleep_logs
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own sleep logs" ON sleep_logs
    FOR DELETE USING (auth.uid() = user_id);

-- Create RLS policies for ai_suggestions table
CREATE POLICY "Users can view own ai suggestions" ON ai_suggestions
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service role can insert ai suggestions" ON ai_suggestions
    FOR INSERT WITH CHECK (true);

-- Drop and recreate the function to ensure it's up to date
DROP FUNCTION IF EXISTS get_user_fitness_data(UUID, INTEGER);

-- Create a function to get user's recent fitness data for AI analysis
CREATE OR REPLACE FUNCTION get_user_fitness_data(
    p_user_id UUID,
    p_days INTEGER DEFAULT 7
)
RETURNS JSON AS $$
DECLARE
    result JSON;
    workout_data JSON;
    diet_data JSON;
    sleep_data JSON;
    user_info JSON;
BEGIN
    -- Get user information
    SELECT json_build_object(
        'id', id,
        'name', name,
        'age', age,
        'fitness_goal', fitness_goal
    ) INTO user_info
    FROM users
    WHERE id = p_user_id;

    -- Get workout data for the specified period
    SELECT json_agg(
        json_build_object(
            'exercise_name', exercise_name,
            'sets', sets,
            'reps', reps,
            'weight', weight,
            'workout_date', workout_date
        )
    ) INTO workout_data
    FROM workout_logs
    WHERE user_id = p_user_id
    AND workout_date >= CURRENT_DATE - INTERVAL '1 day' * p_days
    ORDER BY workout_date DESC, exercise_name;

    -- Get diet data for the specified period
    SELECT json_agg(
        json_build_object(
            'date', date,
            'calories', calories,
            'protein', protein,
            'carbs', carbs,
            'fats', fats,
            'summary', summary
        )
    ) INTO diet_data
    FROM diet_logs
    WHERE user_id = p_user_id
    AND date >= CURRENT_DATE - INTERVAL '1 day' * p_days
    ORDER BY date DESC;

    -- Get sleep data for the specified period
    SELECT json_agg(
        json_build_object(
            'date', date,
            'hours', hours,
            'quality', quality
        )
    ) INTO sleep_data
    FROM sleep_logs
    WHERE user_id = p_user_id
    AND date >= CURRENT_DATE - INTERVAL '1 day' * p_days
    ORDER BY date DESC;

    -- Build the final result
    result := json_build_object(
        'user', user_info,
        'workout_logs', COALESCE(workout_data, '[]'::json),
        'diet_logs', COALESCE(diet_data, '[]'::json),
        'sleep_logs', COALESCE(sleep_data, '[]'::json),
        'analysis_period_days', p_days
    );

    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission on the function
GRANT EXECUTE ON FUNCTION get_user_fitness_data(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_user_fitness_data(UUID, INTEGER) TO service_role;
