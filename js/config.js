const SUPABASE_URL = 'https://jothoslozctflfrnysrx.supabase.co'
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpvdGhvc2xvemN0Zmxmcm55c3J4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgzODQ1MTMsImV4cCI6MjA5Mzk2MDUxM30.8perbSMHaE2K73aRU2NjfrUsWgbwmm2lL2dA-e2CG18'

// ── Interruptor del Coach IA ──────────────────────────────────────────────
// Apagado el 01/12/2026: Kris se quedó sin créditos y analiza sus días en los chats
// de Claude. NO se borró nada: `js/coach.js`, su markup y sus datos siguen ahí.
// En `false` desaparecen las pestañas Coach IA y Días anteriores de Sesión, la
// casilla «Coach» del paso a paso y el campo de la API Key en Ajustes; los análisis
// ya guardados se siguen viendo en el visor. Para reactivarlo: `true` y push.
const COACH_ACTIVO = false

// Claude API key — set this when available
const CLAUDE_API_KEY = '' // se lee de localStorage — ver Settings en el dashboard

// Cloudinary config — set when available
const CLOUDINARY_CLOUD_NAME = 'dq4n7bjta'
const CLOUDINARY_UPLOAD_PRESET = 'trading-journal'
