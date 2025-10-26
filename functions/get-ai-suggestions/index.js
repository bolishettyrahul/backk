import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { GoogleGenerativeAI } from 'https://esm.sh/@google/generative-ai@0.2.1'

// Initialize Supabase client with service role key for server-side operations
const supabaseUrl = Deno.env.get('SUPABASE_URL')
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
const geminiApiKey = Deno.env.get('GEMINI_API_KEY')

if (!supabaseUrl || !supabaseServiceKey || !geminiApiKey) {
  throw new Error('Missing required environment variables')
}

const supabase = createClient(supabaseUrl, supabaseServiceKey)
const genAI = new GoogleGenerativeAI(geminiApiKey)
const model = genAI.getGenerativeModel({ model: "gemini-pro" })

// CORS headers for cross-origin requests
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  // Check for authentication
  const authHeader = req.headers.get('authorization')
  const apikeyHeader = req.headers.get('apikey')
  
  if (!authHeader && !apikeyHeader) {
    return new Response(
      JSON.stringify({
        error: 'Authentication required',
        message: 'Please provide Authorization header or apikey header'
      }),
      { 
        status: 401, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }

  try {
    // Parse request body
    const { user_id, period_days = 7 } = await req.json()

    // Validate input
    if (!user_id) {
      return new Response(
        JSON.stringify({ error: 'user_id is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    if (period_days < 1 || period_days > 90) {
      return new Response(
        JSON.stringify({ error: 'period_days must be between 1 and 90' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Get user's fitness data using the database function
    const { data: fitnessData, error: dataError } = await supabase
      .rpc('get_user_fitness_data', {
        p_user_id: user_id,
        p_days: period_days
      })

    if (dataError) {
      console.error('Error fetching fitness data:', dataError)
      return new Response(
        JSON.stringify({ error: 'Failed to fetch user data' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    if (!fitnessData || !fitnessData.user) {
      return new Response(
        JSON.stringify({ error: 'User not found' }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    // Prepare data for AI analysis
    const analysisData = {
      user: fitnessData.user,
      workout_logs: fitnessData.workout_logs || [],
      diet_logs: fitnessData.diet_logs || [],
      sleep_logs: fitnessData.sleep_logs || [],
      analysis_period_days: period_days
    }

    // Create the prompt for Gemini
    const prompt = createFitnessCoachPrompt(analysisData)

    // Get AI suggestions from Gemini
    const result = await model.generateContent(prompt)
    const response = await result.response
    const aiResponse = response.text()

    // Parse the AI response (assuming it returns JSON)
    let suggestions
    try {
      // Try to extract JSON from the response
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        suggestions = JSON.parse(jsonMatch[0])
      } else {
        // Fallback: create structured response from text
        suggestions = {
          workout_tips: aiResponse,
          diet_suggestions: "Please consult with a nutritionist for personalized diet advice.",
          rest_recovery_advice: "Ensure adequate rest between workouts for optimal recovery.",
          injury_prevention: "Focus on proper form and gradual progression to prevent injuries.",
          motivation: "Keep up the great work! Consistency is key to achieving your fitness goals."
        }
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError)
      // Fallback response
      suggestions = {
        workout_tips: aiResponse,
        diet_suggestions: "Please consult with a nutritionist for personalized diet advice.",
        rest_recovery_advice: "Ensure adequate rest between workouts for optimal recovery.",
        injury_prevention: "Focus on proper form and gradual progression to prevent injuries.",
        motivation: "Keep up the great work! Consistency is key to achieving your fitness goals."
      }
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
      })

    if (insertError) {
      console.error('Error storing AI suggestions:', insertError)
      // Continue anyway - we still want to return the suggestions
    }

    // Return the AI suggestions
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          ...suggestions,
          created_at: new Date().toISOString()
        }
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error) {
    console.error('Error in get-ai-suggestions function:', error)
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        details: error.message 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})

function createFitnessCoachPrompt(data) {
  const { user, workout_logs, diet_logs, sleep_logs, analysis_period_days } = data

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

Return only the JSON object, no additional text.`
}
