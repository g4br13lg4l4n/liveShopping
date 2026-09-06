import * as argon2 from 'argon2';
import { AppDataSource } from '../data-source.js';
import { Usuario } from '../../usuarios/entities/usuario.entity.js';
import { Rol } from '../../common/enums/rol.enum.js';

/**
 * Crea el primer usuario administrador si todavia no existe ninguno.
 * Se ejecuta una sola vez, manualmente, despues de correr las
 * migraciones (ver README). No se ejecuta automaticamente al arrancar
 * la app para no crear cuentas por accidente en cada reinicio.
 */
async function seed() {
  const email = process.env.ADMIN_SEED_EMAIL;
  const password = process.env.ADMIN_SEED_PASSWORD;
  const nombre = process.env.ADMIN_SEED_NOMBRE ?? 'Administrador';

  if (!email || !password) {
    console.error(
      'Faltan ADMIN_SEED_EMAIL y/o ADMIN_SEED_PASSWORD en el entorno. Revisa tu .env.',
    );
    process.exit(1);
  }

  await AppDataSource.initialize();
  const repo = AppDataSource.getRepository(Usuario);

  const existente = await repo.findOne({ where: { email: email.toLowerCase() } });
  if (existente) {
    console.log(`Ya existe un usuario con el correo ${email}. No se creo nada.`);
    await AppDataSource.destroy();
    return;
  }

  const passwordHash = await argon2.hash(password);
  const admin = repo.create({
    nombre,
    email: email.toLowerCase(),
    passwordHash,
    rol: Rol.ADMIN,
    activo: true,
    refreshTokenHash: null,
  });
  await repo.save(admin);

  console.log(`Usuario administrador creado: ${email}`);
  console.log('IMPORTANTE: inicia sesion y cambia esta contrasena cuanto antes.');
  await AppDataSource.destroy();
}

seed().catch((err) => {
  console.error('Error al crear el usuario administrador:', err);
  process.exit(1);
});
