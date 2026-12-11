-- Esquema de la liga semanal (Neon Postgres, proyecto "humaia"). Ya aplicado en producción.
CREATE SEQUENCE legajo_seq START 10000;

CREATE TABLE jugadores (
  id uuid PRIMARY KEY,                       -- uuid generado en el dispositivo
  token_hash text NOT NULL UNIQUE,           -- SHA-256 del token Bearer (el token no se guarda)
  legajo integer NOT NULL UNIQUE,            -- el sugerido por el cliente si está libre, si no legajo_seq
  nombre text NOT NULL DEFAULT 'Empleado',
  avatar text NOT NULL DEFAULT 'maia',
  marco text NOT NULL DEFAULT 'ninguno',
  division smallint NOT NULL DEFAULT 0,      -- 0 Pasante … 6 Directorio
  division_max smallint NOT NULL DEFAULT 0,
  proveedor text,                            -- gancho Apple/Google (DISENO.md §13)
  proveedor_sub text,
  creado timestamptz NOT NULL DEFAULT now(),
  actualizado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (proveedor, proveedor_sub)
);

CREATE TABLE grupos (
  id serial PRIMARY KEY,
  semana text NOT NULL,                      -- '2026-W49' (semana ISO, Montevideo)
  division smallint NOT NULL,
  numero integer NOT NULL,
  miembros integer NOT NULL DEFAULT 0,       -- jugadores reales (máx. 30)
  cerrado boolean NOT NULL DEFAULT false,
  UNIQUE (semana, division, numero)
);
CREATE INDEX grupos_abiertos ON grupos (semana) WHERE NOT cerrado;

CREATE TABLE inscripciones (
  jugador_id uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  semana text NOT NULL,
  grupo_id integer NOT NULL REFERENCES grupos(id),
  puntos integer NOT NULL DEFAULT 0,         -- suma de los mejores puntajes por agenda de la semana
  orden bigserial,                           -- desempate: llegó antes
  PRIMARY KEY (jugador_id, semana)
);
CREATE INDEX inscripciones_grupo ON inscripciones (grupo_id);

CREATE TABLE partidas (
  jugador_id uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  semana text NOT NULL,
  nivel_id text NOT NULL,
  puntos integer NOT NULL,                   -- el mejor de la semana para esa agenda
  desglose jsonb NOT NULL,
  creado timestamptz NOT NULL DEFAULT now(),
  actualizado timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (jugador_id, semana, nivel_id)
);

CREATE TABLE resultados (
  jugador_id uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  semana text NOT NULL,
  puesto integer NOT NULL,
  tipo text NOT NULL,                        -- ascenso | descenso | permanece
  de smallint NOT NULL,
  a smallint NOT NULL,
  visto boolean NOT NULL DEFAULT false,
  creado timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (jugador_id, semana)
);
CREATE INDEX resultados_pendientes ON resultados (jugador_id) WHERE NOT visto;

CREATE TABLE limites (                       -- límite de pedidos por minuto
  clave text PRIMARY KEY,
  ventana timestamptz NOT NULL,
  cuenta integer NOT NULL
);

-- Guardado de progreso con cuenta de Google (aplicado 2026-12-06)
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS progreso jsonb, ADD COLUMN IF NOT EXISTS progreso_act timestamptz;
CREATE TABLE IF NOT EXISTS sesiones (          -- tokens extra: un dispositivo que recupera la cuenta en otro teléfono
  token_hash text PRIMARY KEY,
  jugador_id uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  creado timestamptz NOT NULL DEFAULT now()
);

-- Mi oficina: equipos de amigos por referido, con meta semanal y niveles (aplicado 2026-12-06)
CREATE TABLE IF NOT EXISTS oficinas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nivel smallint NOT NULL DEFAULT 0,          -- 0 Sótano … 6 Penthouse (ranking.js NIVELES_OFICINA)
  creada timestamptz NOT NULL DEFAULT now(),
  ultima_eval text,                           -- última semana evaluada ('2026-W49')
  ultimo_resultado jsonb                      -- { semana, tipo: ascenso|sin-cambio|sin-meta, de, a, total, meta }
);
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS oficina_id uuid REFERENCES oficinas(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS oficina_visto text,  -- semana del último resultado de oficina que ya vio
  ADD COLUMN IF NOT EXISTS referido_por uuid;   -- quién lo recomendó (solo estadística)
CREATE INDEX IF NOT EXISTS jugadores_oficina ON jugadores (oficina_id) WHERE oficina_id IS NOT NULL;

-- Moderación de nombres: denuncias entre jugadores (App Store 1.2) (aplicado en Neon 2026-12-06)
CREATE TABLE IF NOT EXISTS denuncias (         -- una por par; con 3 denunciantes distintos el nombre vuelve a 'Empleado'
  denunciante uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  denunciado uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  fecha timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (denunciante, denunciado)
);
CREATE INDEX IF NOT EXISTS denuncias_denunciado ON denuncias (denunciado);
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS nombre_vetado text;  -- último nombre sacado por denuncias (no se puede volver a usar)

-- Oficina: gerente, puestos, cafés, asistencia diaria y ficha de jugador (aplicado en Neon 2026-12-07)
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS ficha jsonb,   -- resumen del legajo que ven los demás (api/_lib/ficha.js)
  ADD COLUMN IF NOT EXISTS puesto text;                       -- puesto en broma en su oficina (ranking.js PUESTOS)
ALTER TABLE oficinas ADD COLUMN IF NOT EXISTS gerente uuid REFERENCES jugadores(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS completa integer NOT NULL DEFAULT 0, -- días seguidos con todos fichados (hasta completa_dia)
  ADD COLUMN IF NOT EXISTS completa_dia text,                   -- último día evaluado ('YYYY-MM-DD', Montevideo)
  ADD COLUMN IF NOT EXISTS corto jsonb;                         -- { nombre, fecha } de quien cortó la racha
CREATE TABLE IF NOT EXISTS asistencia (        -- un día por jugador con al menos una agenda aprobada (Montevideo)
  jugador_id uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  dia date NOT NULL,
  PRIMARY KEY (jugador_id, dia)
);
CREATE TABLE IF NOT EXISTS cafes (             -- café entre compañeros: sin texto, uno por día y por par
  id bigserial PRIMARY KEY,
  de uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  a uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  dia date NOT NULL,
  visto boolean NOT NULL DEFAULT false,
  creado timestamptz NOT NULL DEFAULT now(),
  UNIQUE (de, a, dia)
);
CREATE INDEX IF NOT EXISTS cafes_sin_ver ON cafes (a) WHERE NOT visto;

-- Notificaciones push (aviso de café). Un token por teléfono; se borra si el servicio lo da por muerto. (aplicado en Neon 2026-12-08)
CREATE TABLE IF NOT EXISTS push_tokens (
  token text PRIMARY KEY,
  jugador_id uuid NOT NULL REFERENCES jugadores(id) ON DELETE CASCADE,
  plataforma text NOT NULL,                    -- ios | android
  idioma text NOT NULL DEFAULT 'es',
  zona text,                                    -- zona horaria del teléfono (no se avisa de noche)
  creado timestamptz NOT NULL DEFAULT now(),
  actualizado timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_tokens_jugador ON push_tokens (jugador_id);

-- Títulos (dic 2026): el elegido para la Liga y el historial de cargos que tuviste en tu oficina
ALTER TABLE jugadores ADD COLUMN IF NOT EXISTS titulo text, ADD COLUMN IF NOT EXISTS cargos text[] NOT NULL DEFAULT '{}';
