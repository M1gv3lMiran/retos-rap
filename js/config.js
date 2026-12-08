/* Configuración de la Arena.
   Con supabaseUrl y supabaseKey (la «anon public key», que es pública) la web usa
   Supabase: cuentas reales, amigos, jugadores conectados y peleas online.
   Si están vacías funciona en modo local con usuarios.txt (sin juego online). */
window.ARENA_CONFIG = {
  supabaseUrl: 'https://kymrspihuutvcptadsci.supabase.co',
  supabaseKey: 'sb_publishable_VusbdJQtQFfRwLtBCm7XZw_3IcX6-gz',
  // las cuentas se crean con usuario y contraseña; este dominio solo sirve para
  // fabricar el email interno que exige Supabase (no se envía ningún correo)
  dominioCuentas: 'arena-ctf.local',
};
