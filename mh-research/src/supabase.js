import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://oioxmxskyqtymzlbrkyb.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9pb3hteHNreXF0eW16bGJya3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI2NTMyNTgsImV4cCI6MjA4ODIyOTI1OH0.9D8TwlIVF9sptWZAdYkpyGDyX0fayfCBy520KqFewL4'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
