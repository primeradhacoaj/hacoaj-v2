-- Se sacan los cobros con Mercado Pago (decidido por el usuario el 2026-12-08). Nunca se usaron con plata real:
-- solo quedaban los datos de las pruebas de noviembre (sandbox). Se borran las tablas y las funciones de la migración
-- 20261110120000_cobros_mercado_pago.sql. Lo que la app sigue usando de esa época (secreto del cron,
-- private.secretos_tareas, rpcConSecreto) no se toca.

drop function if exists public.cobros_conciliar;
drop function if exists public.cobros_cancelar_pedido;
drop function if exists public.cobros_guardar_preferencia;
drop function if exists public.cobros_crear_pedidos;
drop function if exists public.cobros_guardar_concepto;

drop table if exists public.cobros_eventos;
drop table if exists public.cobros_pedidos;
drop table if exists public.cobros_conceptos;
