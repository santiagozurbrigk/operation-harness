import pg from "pg";

// Las fechas (date) se devuelven como texto AAAA-MM-DD, sin corrimiento de zona horaria.
pg.types.setTypeParser(1082, (v) => v);

const ROW_LIMIT = 200;
const TIMEOUT_MS = 15000;

type Pools = Map<string, pg.Pool>;
const g = globalThis as unknown as { __harnessPools?: Pools };
const pools: Pools = (g.__harnessPools ??= new Map());

export class NotConfiguredError extends Error {
  constructor(public envVar: string) {
    super(`Falta configurar ${envVar}: este proyecto todavía no está conectado al harness.`);
    this.name = "NotConfiguredError";
  }
}

export function isConfigured(envVar: string): boolean {
  return Boolean(process.env[envVar]);
}

export function getPool(envVar: string): pg.Pool {
  const url = process.env[envVar];
  if (!url) throw new NotConfiguredError(envVar);
  let pool = pools.get(envVar + url);
  if (!pool) {
    const local = /@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url) || url.includes("host=/");
    pool = new pg.Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 8000,
      // Supabase exige TLS; su certificado no está en la cadena por defecto de Node.
      ssl: local ? undefined : { rejectUnauthorized: false },
    });
    pool.on("error", () => {});
    pools.set(envVar + url, pool);
  }
  return pool;
}

/**
 * Corre consultas dentro de una transacción READ ONLY que siempre termina en ROLLBACK.
 * Aunque la conexión tuviera permisos de escritura, Postgres rechaza cualquier cambio.
 */
export async function readOnly<T>(envVar: string, fn: (q: Query) => Promise<T>): Promise<T> {
  const client = await getPool(envVar).connect();
  try {
    await client.query("begin transaction read only");
    await client.query(`set local statement_timeout = ${TIMEOUT_MS}`);
    const q: Query = async (sql, params = []) => (await client.query(sql, params as unknown[])).rows;
    return await fn(q);
  } finally {
    await client.query("rollback").catch(() => {});
    client.release();
  }
}

/** Transacción de escritura (fase 3). Solo la usa el gateway al ejecutar un pedido ya aprobado. */
export async function write<T>(envVar: string, fn: (q: Query) => Promise<T>): Promise<T> {
  const client = await getPool(envVar).connect();
  try {
    await client.query("begin");
    await client.query(`set local statement_timeout = ${TIMEOUT_MS}`);
    const q: Query = async (sql, params = []) => (await client.query(sql, params as unknown[])).rows;
    const out = await fn(q);
    await client.query("commit");
    return out;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export type Query = (sql: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

/** Una sola consulta de lectura. */
export function ro(envVar: string, sql: string, params: unknown[] = []) {
  return readOnly(envVar, (q) => q(sql, params));
}

/**
 * SQL libre escrito por el agente. Se abre como cursor: Postgres solo acepta SELECT/VALUES en un
 * cursor, así que no puede ser otra cosa, y se traen como mucho ROW_LIMIT filas.
 */
export async function freeSelect(envVar: string, sql: string) {
  const clean = sql.trim().replace(/;+\s*$/, "");
  if (!clean) throw new Error("La consulta está vacía.");
  if (clean.includes(";")) throw new Error("Una sola consulta por llamada (sin «;»).");
  if (!/^(select|with|values|table)\b/i.test(clean)) throw new Error("Solo se aceptan consultas SELECT.");
  return readOnly(envVar, async (q) => {
    await q(`declare harness_cur no scroll cursor for ${clean}`);
    const rows = await q(`fetch ${ROW_LIMIT + 1} from harness_cur`);
    const truncated = rows.length > ROW_LIMIT;
    return { rows: rows.slice(0, ROW_LIMIT), row_count: Math.min(rows.length, ROW_LIMIT), truncated };
  });
}

export async function schemaOf(envVar: string, table?: string) {
  if (table) {
    return ro(
      envVar,
      `select c.column_name as columna, c.udt_name as tipo, c.is_nullable = 'YES' as nullable,
              col_description(format('%I.%I', c.table_schema, c.table_name)::regclass, c.ordinal_position) as comentario
         from information_schema.columns c
        where c.table_schema = 'public' and c.table_name = $1
        order by c.ordinal_position`,
      [table],
    );
  }
  return ro(
    envVar,
    `select c.relname as tabla, c.reltuples::bigint as filas_aprox, obj_description(c.oid) as comentario,
            has_table_privilege(c.oid, 'select') as legible,
            (select string_agg(a.attname, ', ' order by a.attnum) from pg_attribute a
              where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columnas
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r','v','m')
      order by c.relname`,
  );
}

export async function ping(envVar: string): Promise<{ ok: boolean; ms: number; error?: string }> {
  const t = Date.now();
  try {
    await ro(envVar, "select 1");
    return { ok: true, ms: Date.now() - t };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, error: (e as Error).message };
  }
}
