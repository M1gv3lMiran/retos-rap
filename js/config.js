/* Configuración de la Arena.
   Con supabaseUrl y supabaseKey (la «anon public key», que es pública) la web usa
   Supabase: cuentas reales, amigos, jugadores conectados y peleas online.
   Si están vacías funciona en modo local con usuarios.txt (sin juego online). */
window.ARENA_CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
  // las cuentas se crean con usuario y contraseña; este dominio solo sirve para
  // fabricar el email interno que exige Supabase (no se envía ningún correo)
  dominioCuentas: 'arena-ctf.local',
};
