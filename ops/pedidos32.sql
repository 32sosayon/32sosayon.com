CREATE TABLE IF NOT EXISTS pedidos32(
  folio TEXT PRIMARY KEY NOT NULL,
  servicio TEXT NOT NULL,
  idea TEXT NOT NULL,
  email TEXT NOT NULL,
  plazo TEXT NOT NULL,
  origen TEXT NOT NULL,
  creado INTEGER NOT NULL DEFAULT (unixepoch()),
  estado TEXT NOT NULL DEFAULT 'nuevo' CHECK(estado IN ('nuevo','cotizado','aceptado','cerrado'))
);
CREATE INDEX IF NOT EXISTS pedidos32_fecha ON pedidos32(creado);
CREATE INDEX IF NOT EXISTS pedidos32_cliente ON pedidos32(email COLLATE NOCASE,creado);
