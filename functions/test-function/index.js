Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { 
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS'
      }
    })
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
        headers: { 
          'Content-Type': 'application/json',
          'Access-Control-Allow-Origin': '*'
        } 
      }
    )
  }

  return new Response(
    JSON.stringify({
      success: true,
      message: "Test function is working!",
      timestamp: new Date().toISOString(),
      method: req.method,
      authenticated: true
    }),
    { 
      status: 200, 
      headers: { 
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      } 
    }
  )
})
