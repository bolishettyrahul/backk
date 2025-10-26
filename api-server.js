const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Supabase client
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const geminiApiKey = process.env.GEMINI_API_KEY;

if (!supabaseUrl || !supabaseKey || !geminiApiKey) {
  console.error('Missing required environment variables');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const genAI = new GoogleGenerativeAI(geminiApiKey);
const model = genAI.getGenerativeModel({ model: "gemini-pro" });

// Health check endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Fitness AI API Server is running!',
    timestamp: new Date().toISOString()
  });
});

// Get AI suggestions endpoint
app.post('/api/get-ai-suggestions', async (req, res) => {
  try {
    const { user_id, period_days = 7 } = req.body;

    // Validate input
    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }

    if (period_days < 1 || period_days > 90) {
      return res.status(400).json({ error: 'period_days must be between 1 and 90' });
    }

    // Get user's fitness data
    const { data: fitnessData, error: dataError } = await supabase
      .rpc('get_user_fitness_data', {
        p_user_id: user_id,
        p_days: period_days
      });

    if (dataError) {
      console.error('Error fetching fitness data:', dataError);
      return res.status(500).json({ error: 'Failed to fetch user data' });
    }

    if (!fitnessData || !fitnessData.user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prepare data for AI analysis
    const analysisData = {
      user: fitnessData.user,
      workout_logs: fitnessData.workout_logs || [],
      diet_logs: fitnessData.diet_logs || [],
      sleep_logs: fitnessData.sleep_logs || [],
      analysis_period_days: period_days
    };

    // Create the prompt for Gemini
    const prompt = createFitnessCoachPrompt(analysisData);

    // Get AI suggestions from Gemini
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const aiResponse = response.text();

    // Parse the AI response
    let suggestions;
    try {
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        suggestions = JSON.parse(jsonMatch[0]);
      } else {
        suggestions = {
          workout_tips: aiResponse,
          diet_suggestions: "Please consult with a nutritionist for personalized diet advice.",
          rest_recovery_advice: "Ensure adequate rest between workouts for optimal recovery.",
          injury_prevention: "Focus on proper form and gradual progression to prevent injuries.",
          motivation: "Keep up the great work! Consistency is key to achieving your fitness goals."
        };
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      suggestions = {
        workout_tips: aiResponse,
        diet_suggestions: "Please consult with a nutritionist for personalized diet advice.",
        rest_recovery_advice: "Ensure adequate rest between workouts for optimal recovery.",
        injury_prevention: "Focus on proper form and gradual progression to prevent injuries.",
        motivation: "Keep up the great work! Consistency is key to achieving your fitness goals."
      };
    }

    // Store the AI suggestions in the database
    const { error: insertError } = await supabase
      .from('ai_suggestions')
      .insert({
        user_id: user_id,
        workout_tips: suggestions.workout_tips,
        diet_suggestions: suggestions.diet_suggestions,
        rest_recovery_advice: suggestions.rest_recovery_advice,
        injury_prevention: suggestions.injury_prevention,
        motivation: suggestions.motivation,
        ai_model: 'gemini-pro',
        analysis_period_days: period_days
      });

    if (insertError) {
      console.error('Error storing AI suggestions:', insertError);
    }

    // Return the AI suggestions
    res.json({
      success: true,
      data: {
        ...suggestions,
        created_at: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('Error in get-ai-suggestions:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
});

// Helper function to create fitness coach prompt
function createFitnessCoachPrompt(data) {
  const { user, workout_logs, diet_logs, sleep_logs, analysis_period_days } = data;

  return `You are a professional fitness coach and nutritionist with 10+ years of experience. Analyze the following user data and provide personalized fitness suggestions.

USER PROFILE:
- Name: ${user.name}
- Age: ${user.age || 'Not specified'}
- Fitness Goal: ${user.fitness_goal || 'Not specified'}

ANALYSIS PERIOD: Last ${analysis_period_days} days

WORKOUT DATA:
${workout_logs.length > 0 ? JSON.stringify(workout_logs, null, 2) : 'No workout data available'}

DIET DATA:
${diet_logs.length > 0 ? JSON.stringify(diet_logs, null, 2) : 'No diet data available'}

SLEEP DATA:
${sleep_logs.length > 0 ? JSON.stringify(sleep_logs, null, 2) : 'No sleep data available'}

Please provide a comprehensive analysis and return your response as a JSON object with the following structure:

{
  "workout_tips": "Specific, actionable workout advice based on their exercise patterns, including form tips, progression suggestions, and exercise recommendations. Be specific about what exercises to focus on or modify.",
  "diet_suggestions": "Personalized nutrition advice based on their fitness goal and any available diet data. Include specific recommendations for macronutrients, meal timing, or dietary adjustments.",
  "rest_recovery_advice": "Recovery recommendations based on their sleep patterns and workout frequency. Include advice on rest days, sleep optimization, and recovery techniques.",
  "injury_prevention": "Specific tips to prevent injuries based on their exercise patterns and any concerning trends. Include warm-up, cool-down, and form recommendations.",
  "motivation": "A short, personalized motivational message that acknowledges their progress and encourages continued effort toward their fitness goals."
}

Guidelines:
1. Be specific and actionable in your advice
2. Consider their fitness goal when making recommendations
3. If data is limited, provide general best practices while noting the limitations
4. Keep each section concise but informative (2-3 sentences each)
5. Use encouraging and supportive language
6. Focus on practical, implementable suggestions

Return only the JSON object, no additional text.`;
}

// Start server
app.listen(port, () => {
  console.log(`Fitness AI API Server running on port ${port}`);
  console.log(`Health check: http://localhost:${port}`);
  console.log(`AI Suggestions: http://localhost:${port}/api/get-ai-suggestions`);
});
