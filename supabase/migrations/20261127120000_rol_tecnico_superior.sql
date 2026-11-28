-- Rol nuevo: técnico superior (ve todas las divisiones y mueve integrantes entre ellas).
--
-- Va en una migración aparte porque PostgreSQL no deja usar un valor de enum recién agregado dentro de la
-- misma transacción en la que se agregó. Las divisiones y sus permisos están en la migración siguiente.
alter type public.rol_usuario add value if not exists 'tecnico_superior';
