// Guardá este archivo como: scripts/setAdmin.js
// Ejecutalo con: node scripts/setAdmin.js
// Borralo después de usarlo

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../src/models/user'); // ajustá el path si es distinto

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Conectado a MongoDB\n');

  // Muestra TODOS los usuarios y sus roles
  const usuarios = await User.find({}, 'name email role');
  console.log('=== USUARIOS EN LA BASE DE DATOS ===');
  usuarios.forEach(u => {
    console.log(`  ${u.email}  |  rol: ${u.role}  |  id: ${u._id}`);
  });

  // Cambia el rol del email que pongas acá
  const EMAIL_A_HACER_ADMIN = 'lehj09@gmail.com'; // ← cambiá esto

  const resultado = await User.findOneAndUpdate(
    { email: EMAIL_A_HACER_ADMIN },
    { role: 'admin' },
    { new: true }
  );

  if (resultado) {
    console.log(`\n✅ Listo! ${resultado.email} ahora tiene rol: ${resultado.role}`);
  } else {
    console.log(`\n❌ No se encontró ningún usuario con email: ${EMAIL_A_HACER_ADMIN}`);
    console.log('   Revisá los emails de arriba y corregí EMAIL_A_HACER_ADMIN');
  }

  await mongoose.disconnect();
  process.exit(0);
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});