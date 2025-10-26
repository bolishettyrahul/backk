const express = require('express');
const cors = require('cors');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize Gemini AI
const geminiApiKey = process.env.GEMINI_API_KEY;

if (!geminiApiKey) {
  console.error('Missing GEMINI_API_KEY environment variable');
  process.exit(1);
}

const genAI = new GoogleGenerativeAI(geminiApiKey);
const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

// Mock database data
const mockUsers = {
  'test-user-1': {
    id: 'test-user-1',
    name: 'John Doe',
    age: 28,
    fitness_goal: 'muscle_gain'
  },
  'test-user-2': {
    id: 'test-user-2',
    name: 'Jane Smith',
    age: 25,
    fitness_goal: 'fat_loss'
  }
};

const mockWorkoutLogs = {
  'test-user-1': [
    {
      exercise_name: 'Bench Press',
      sets: 3,
      reps: 10,
      weight: 135,
      workout_date: '2024-10-20'
    },
    {
      exercise_name: 'Squats',
      sets: 4,
      reps: 12,
      weight: 185,
      workout_date: '2024-10-20'
    },
    {
      exercise_name: 'Deadlifts',
      sets: 3,
      reps: 8,
      weight: 225,
      workout_date: '2024-10-22'
    },
    {
      exercise_name: 'Bench Press',
      sets: 3,
      reps: 12,
      weight: 140,
      workout_date: '2024-10-22'
    },
    {
      exercise_name: 'Pull-ups',
      sets: 3,
      reps: 8,
      weight: 0,
      workout_date: '2024-10-24'
    }
  ],
  'test-user-2': [
    {
      exercise_name: 'Running',
      sets: 1,
      reps: 30,
      weight: 0,
      workout_date: '2024-10-21'
    },
    {
      exercise_name: 'Burpees',
      sets: 3,
      reps: 15,
      weight: 0,
      workout_date: '2024-10-21'
    },
    {
      exercise_name: 'Plank',
      sets: 3,
      reps: 60,
      weight: 0,
      workout_date: '2024-10-23'
    }
  ]
};

const mockDietLogs = {
  'test-user-1': [
    {
      date: '2024-10-20',
      calories: 2500,
      protein: 180,
      carbs: 200,
      fats: 90,
      summary: 'High protein, moderate carbs for muscle building'
    },
    {
      date: '2024-10-21',
      calories: 2400,
      protein: 175,
      carbs: 180,
      fats: 85,
      summary: 'High protein, moderate carbs'
    },
    {
      date: '2024-10-22',
      calories: 2600,
      protein: 190,
      carbs: 220,
      fats: 95,
      summary: 'High protein, higher carbs on workout day'
    }
  ],
  'test-user-2': [
    {
      date: '2024-10-21',
      calories: 1800,
      protein: 120,
      carbs: 150,
      fats: 60,
      summary: 'Low calorie, high protein for fat loss'
    },
    {
      date: '2024-10-22',
      calories: 1750,
      protein: 115,
      carbs: 140,
      fats: 55,
      summary: 'Calorie deficit for weight loss'
    }
  ]
};

const mockSleepLogs = {
  'test-user-1': [
    {
      date: '2024-10-20',
      hours: 7.5,
      quality: 'good'
    },
    {
      date: '2024-10-21',
      hours: 8.0,
      quality: 'excellent'
    },
    {
      date: '2024-10-22',
      hours: 6.5,
      quality: 'fair'
    },
    {
      date: '2024-10-23',
      hours: 7.0,
      quality: 'good'
    }
  ],
  'test-user-2': [
    {
      date: '2024-10-21',
      hours: 8.5,
      quality: 'excellent'
    },
    {
      date: '2024-10-22',
      hours: 7.0,
      quality: 'good'
    },
    {
      date: '2024-10-23',
      hours: 8.0,
      quality: 'excellent'
    }
  ]
};

// Health check endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Fitness AI API Server (Mock Database) is running!',
    timestamp: new Date().toISOString(),
    available_test_users: Object.keys(mockUsers)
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

    // Check if user exists in mock data
    if (!mockUsers[user_id]) {
      return res.status(404).json({ 
        error: 'User not found',
        available_test_users: Object.keys(mockUsers)
      });
    }

    // Get user's fitness data from mock database
    const user = mockUsers[user_id];
    const workoutLogs = mockWorkoutLogs[user_id] || [];
    const dietLogs = mockDietLogs[user_id] || [];
    const sleepLogs = mockSleepLogs[user_id] || [];

    // Prepare data for AI analysis
    const analysisData = {
      user: user,
      workout_logs: workoutLogs,
      diet_logs: dietLogs,
      sleep_logs: sleepLogs,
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

    // Return the AI suggestions
    res.json({
      success: true,
      data: {
        ...suggestions,
        created_at: new Date().toISOString(),
        user_info: user,
        data_summary: {
          workout_entries: workoutLogs.length,
          diet_entries: dietLogs.length,
          sleep_entries: sleepLogs.length
        }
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
  console.log(`Fitness AI API Server (Mock Database) running on port ${port}`);
  console.log(`Health check: http://localhost:${port}`);
  console.log(`AI Suggestions: http://localhost:${port}/api/get-ai-suggestions`);
  console.log(`Available test users: ${Object.keys(mockUsers).join(', ')}`);
});
