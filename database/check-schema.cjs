const fs = require("node:fs");
const assert = require("node:assert");

const sql001 = fs.readFileSync("database/migrations/001_marketplace_schema.sql", "utf8");
const sql002 = fs.readFileSync("database/migrations/002_complete_marketplace_and_rls.sql", "utf8");
const combined = sql001 + "\n" + sql002;

const tables = new Map();
for (const m of combined.matchAll(/CREATE TABLE(?:\s+IF NOT EXISTS)?\s+(\w+)\s*\(([\s\S]*?)\n\);/g)) {
  const cols = new Set(
    [...m[2].matchAll(/(?:^|,|\n)\s*(\w+)\s+(?:uuid|text|boolean|bigint|integer|numeric|timestamptz|jsonb)\b/g)].map(
      (x) => x[1]
    )
  );
  tables.set(m[1], cols);
}

assert(tables.size >= 25, `Expected >= 25 normalized tables, found ${tables.size}`);

for (const m of combined.matchAll(/REFERENCES\s+(\w+)\((\w+)\)/g)) {
  assert(tables.has(m[1]), "Missing referenced table " + m[1]);
  assert(tables.get(m[1]).has(m[2]), "Missing referenced column " + m[1] + "." + m[2]);
}

assert(/CHECK\s*\(price >= 50000000\)/.test(combined), "Price >= 50000000 constraint missing");
assert(/listings_rera_or_reason/.test(sql002), "RERA-or-reason constraint missing");
assert(/listings_private_requires_consent/.test(sql002), "Private consent constraint missing");
assert(/trg_audit_log_immutable/.test(sql002), "Audit log append-only trigger missing");

const rlsEnabled = new Set([...sql002.matchAll(/ALTER TABLE\s+(\w+)\s+ENABLE ROW LEVEL SECURITY;/g)].map((m) => m[1]));
for (const table of tables.keys()) {
  assert(rlsEnabled.has(table), `RLS not enabled on table ${table}`);
}

const policyCount = (sql002.match(/CREATE POLICY\s+/g) || []).length;
assert(policyCount >= 25, `Expected >= 25 RLS policies, found ${policyCount}`);

console.log(
  `Static schema checks passed: ${tables.size} tables, ${rlsEnabled.size} RLS-enabled tables, ${policyCount} policies, constraints & audit trigger verified.`
);
