# Supabase Fitness Backend with AI Suggestions

A complete backend solution for fitness tracking applications using Supabase and Google Gemini AI for personalized fitness recommendations.

## Features

- **User Management**: Secure user profiles with fitness goals
- **Workout Tracking**: Log exercises, sets, reps, and weights
- **Diet Logging**: Track nutrition and dietary patterns
- **Sleep Monitoring**: Record sleep hours and quality
- **AI-Powered Suggestions**: Get personalized fitness advice using Google Gemini
- **Secure Data Access**: Row Level Security (RLS) ensures users only access their own data

## Tech Stack

- **Database**: Supabase (PostgreSQL)
- **API**: Supabase Edge Functions
- **AI**: Google Gemini Pro
- **Authentication**: Supabase Auth
- **Security**: Row Level Security (RLS)

## Project Structure

```
backk/
├── supabase/
│   ├── config.toml                 # Supabase configuration
│   └── migrations/
│       └── 001_initial_schema.sql  # Database schema and RLS policies
├── functions/
│   └── get-ai-suggestions/
│       ├── index.js                # Edge function for AI suggestions
│       └── package.json            # Function dependencies
├── .env.example                    # Environment variables template
├── package.json                    # Project dependencies
└── README.md                       # This file
```

## Setup Instructions

### 1. Prerequisites

- Node.js (v18 or higher)
- Supabase CLI
- Google Cloud account with Gemini API access

### 2. Install Dependencies

```bash
npm install
```

### 3. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com)
2. Install Supabase CLI:
   ```bash
   npm install -g supabase
   ```
3. Login to Supabase:
   ```bash
   supabase login
   ```
4. Link your project:
   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   ```

### 4. Environment Variables

1. Copy the example environment file:
   ```bash
   cp .env.example .env
   ```

2. Fill in your environment variables in `.env`:
   ```env
   # Supabase Configuration
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_ANON_KEY=your_anon_key
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key

   # Google Gemini API
   GEMINI_API_KEY=your_gemini_api_key
   ```

### 5. Database Setup

1. Run the database migration:
   ```bash
   supabase db push
   ```

2. Or reset the database (if starting fresh):
   ```bash
   supabase db reset
   ```

### 6. Deploy Edge Functions

```bash
supabase functions deploy get-ai-suggestions
```

### 7. Local Development

To run locally:

```bash
# Start Supabase locally
supabase start

# Serve functions locally
supabase functions serve
```

## Database Schema

### Tables

#### Users
- `id` (UUID, Primary Key)
- `email` (Text, Unique)
- `name` (Text)
- `age` (Integer)
- `fitness_goal` (Text: 'muscle_gain', 'fat_loss', 'endurance', 'strength', 'general_fitness')
- `created_at` (Timestamp)

#### Workout Logs
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key)
- `exercise_name` (Text)
- `sets` (Integer)
- `reps` (Integer)
- `weight` (Decimal)
- `workout_date` (Date)
- `created_at` (Timestamp)

#### Diet Logs
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key)
- `date` (Date)
- `calories` (Integer, Optional)
- `protein` (Decimal, Optional)
- `carbs` (Decimal, Optional)
- `fats` (Decimal, Optional)
- `summary` (Text, Optional)
- `created_at` (Timestamp)

#### Sleep Logs
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key)
- `date` (Date)
- `hours` (Decimal)
- `quality` (Text: 'poor', 'fair', 'good', 'excellent')
- `created_at` (Timestamp)

#### AI Suggestions
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key)
- `workout_tips` (Text)
- `diet_suggestions` (Text)
- `rest_recovery_advice` (Text)
- `injury_prevention` (Text)
- `motivation` (Text)
- `ai_model` (Text, Default: 'gemini-pro')
- `analysis_period_days` (Integer)
- `created_at` (Timestamp)

### Security

All tables have Row Level Security (RLS) enabled with policies that ensure:
- Users can only access their own data
- Service role can insert AI suggestions
- Proper authentication is required for all operations

## API Documentation

### Get AI Suggestions

**Endpoint**: `POST /functions/v1/get-ai-suggestions`

**Description**: Analyzes user's fitness data and returns personalized AI suggestions using Google Gemini.

**Request Body**:
```json
{
  "user_id": "uuid",
  "period_days": 7
}
```

**Parameters**:
- `user_id` (required): UUID of the user
- `period_days` (optional): Number of days to analyze (1-90, default: 7)

**Response**:
```json
{
  "success": true,
  "data": {
    "workout_tips": "Specific workout advice based on exercise patterns...",
    "diet_suggestions": "Personalized nutrition recommendations...",
    "rest_recovery_advice": "Recovery and rest recommendations...",
    "injury_prevention": "Tips to prevent injuries...",
    "motivation": "Personalized motivational message...",
    "created_at": "2024-01-01T00:00:00.000Z"
  }
}
```

**Error Responses**:
```json
{
  "error": "Error message",
  "details": "Additional error details"
}
```

### Database Functions

#### get_user_fitness_data(user_id, days)

**Description**: Retrieves comprehensive fitness data for a user over a specified period.

**Parameters**:
- `p_user_id` (UUID): User ID
- `p_days` (INTEGER): Number of days to retrieve data for

**Returns**: JSON object containing user info, workout logs, diet logs, and sleep logs.

## Usage Examples

### JavaScript/TypeScript Client

```javascript
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  'https://your-project.supabase.co',
  'your-anon-key'
)

// Get AI suggestions
const { data, error } = await supabase.functions.invoke('get-ai-suggestions', {
  body: {
    user_id: 'user-uuid',
    period_days: 7
  }
})

if (error) {
  console.error('Error:', error)
} else {
  console.log('AI Suggestions:', data.data)
}
```

### Adding Workout Data

```javascript
const { data, error } = await supabase
  .from('workout_logs')
  .insert({
    user_id: 'user-uuid',
    exercise_name: 'Bench Press',
    sets: 3,
    reps: 10,
    weight: 135,
    workout_date: '2024-01-01'
  })
```

### Adding Diet Data

```javascript
const { data, error } = await supabase
  .from('diet_logs')
  .insert({
    user_id: 'user-uuid',
    date: '2024-01-01',
    calories: 2000,
    protein: 150,
    carbs: 200,
    fats: 80,
    summary: 'High protein, moderate carbs'
  })
```

## AI Integration

The system uses Google Gemini Pro to analyze fitness data and provide personalized suggestions. The AI acts as a professional fitness coach and provides:

1. **Workout Tips**: Exercise-specific advice, form tips, and progression suggestions
2. **Diet Suggestions**: Nutrition recommendations based on fitness goals
3. **Recovery Advice**: Rest and recovery recommendations based on sleep and workout data
4. **Injury Prevention**: Tips to prevent injuries based on exercise patterns
5. **Motivation**: Personalized motivational messages

## Security Considerations

- All API endpoints require proper authentication
- Row Level Security ensures data isolation between users
- Service role key is only used in secure server functions
- Input validation prevents injection attacks
- CORS headers are properly configured

## Development

### Running Tests

```bash
# Test database queries
supabase db test

# Test functions locally
supabase functions serve --env-file .env
```

### Adding New Features

1. Create new database tables in migration files
2. Add RLS policies for new tables
3. Create new edge functions as needed
4. Update API documentation

## Deployment

### Production Deployment

1. Set up production Supabase project
2. Configure environment variables
3. Deploy database migrations:
   ```bash
   supabase db push --linked
   ```
4. Deploy edge functions:
   ```bash
   supabase functions deploy --linked
   ```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details.

## Support

For support and questions:
- Create an issue in the repository
- Check Supabase documentation
- Review Google Gemini API documentation
