Deno.serve(async (req) => {
  return new Response(
    JSON.stringify({
      success: true,
      message: "Hello from Supabase Edge Function!",
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.url
    }),
    { 
      status: 200, 
      headers: { 
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization'
      } 
    }
  )
})
