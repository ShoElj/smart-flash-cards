import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.7.1"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // 1. Handle CORS preflight request immediately
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // 2. Get the request body
    const { deck_id, text_content } = await req.json()

    // 3. Check API Key FIRST
    const GEMINI_API_KEY = Deno.env.get('GEMINI_API_KEY')
    if (!GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY is missing in Supabase Secrets')
    }

    // 4. Create Supabase Client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    )

    // 5. Call Gemini API
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `Create 10 flashcards from this text. Return ONLY a JSON array with "front" and "back" keys. Text: ${text_content.substring(0, 30000)}`
            }]
          }]
        })
      }
    )

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Gemini API Error: ${errorText}`)
    }

    const data = await response.json()
    
    // Parse the AI response
    let rawText = data.candidates[0].content.parts[0].text
    // Clean up markdown code blocks if AI adds them
    rawText = rawText.replace(/```json/g, '').replace(/```/g, '').trim()
    
    const flashcards = JSON.parse(rawText)

    // 6. Insert into Database
    const cardsToInsert = flashcards.map((card: any) => ({
      front: card.front,
      back: card.back,
      deck_id: deck_id,
      user_id: (await supabaseClient.auth.getUser()).data.user?.id,
      repetition: 0,
      easinessFactor: 2.5,
      interval: 1,
      next_review_date: new Date().toISOString(),
    }))

    const { data: insertedCards, error: dbError } = await supabaseClient
      .from('cards')
      .insert(cardsToInsert)
      .select()

    if (dbError) throw dbError

    return new Response(JSON.stringify({ message: "Success!", cards: insertedCards }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })

  } catch (error) {
    // This catches the crash and sends it as a readable error instead of a CORS error
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    })
  }
})