import { describe, expect, it } from "vitest";
import { freeSelect, NotConfiguredError, ro } from "@/harness/db";

// Necesita un Postgres cualquiera: TEST_DATABASE_URL=postgresql://... npm test
const url = process.env.TEST_DATABASE_URL;
process.env.T_DB = url ?? "";

describe.skipIf(!url)("lectura segura", () => {
  it("corre un SELECT y corta en 200 filas", async () => {
    const out = await freeSelect("T_DB", "select g from generate_series(1, 500) g;");
    expect(out.rows.length).toBe(200);
    expect(out.truncated).toBe(true);
  });

  it("rechaza todo lo que no sea una sola consulta de lectura", async () => {
    await expect(freeSelect("T_DB", "create table harness_x (a int)")).rejects.toThrow("Solo se aceptan consultas SELECT");
    await expect(freeSelect("T_DB", "select 1; select 2")).rejects.toThrow("Una sola consulta");
    await expect(freeSelect("T_DB", "with x as (delete from pg_class returning 1) select * from x")).rejects.toThrow();
    await expect(freeSelect("T_DB", "select set_config('transaction_read_only', 'off', true)")).rejects.toThrow();
  });

  it("la transacción es de solo lectura aunque el usuario pueda escribir", async () => {
    await expect(ro("T_DB", "create temp table harness_t (a int)")).rejects.toThrow(/read-only/);
  });
});

describe("sin configurar", () => {
  it("avisa qué variable falta", async () => {
    await expect(ro("NO_EXISTE_DATABASE_URL", "select 1")).rejects.toBeInstanceOf(NotConfiguredError);
  });
});
