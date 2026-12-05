-- Avatares guardados con código + galería "Community of Tomorrow".
--
-- Cada PFP creado recibe un código privado (ej. "K7Q3-MX9P") que sirve para
-- volver a abrirlo y para decidir si se publica en la galería. El código es
-- la "llave": nunca se muestra en la galería pública (ahí se usa `id`).
--
-- Sin políticas públicas: todo el acceso pasa por /api/community con la
-- service-role key, así nadie puede listar códigos consultando la API directo.
--
-- NOTA: los avatares guardan los IDs de los assets que usan. En versiones
-- futuras NO se deben borrar assets (solo ocultarlos), o los avatares
-- anteriores que los usaban se reconstruirán con piezas faltantes.
CREATE TABLE IF NOT EXISTS community_avatars (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code          TEXT NOT NULL UNIQUE,
  collection_id UUID REFERENCES collections(id) ON DELETE SET NULL,
  state         TEXT NOT NULL,                 -- combinación codificada (mismo formato que ?s=)
  name          TEXT,
  image_url     TEXT,                          -- PNG del avatar en Storage
  published     BOOLEAN NOT NULL DEFAULT false,
  published_at  TIMESTAMPTZ,
  instagram     TEXT,
  x_handle      TEXT,
  discord       TEXT,
  hidden        BOOLEAN NOT NULL DEFAULT false, -- moderación: ocultar de la galería
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS community_avatars_gallery_idx
  ON community_avatars (published_at DESC) WHERE published AND NOT hidden;

ALTER TABLE community_avatars ENABLE ROW LEVEL SECURITY;
