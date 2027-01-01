export const DEFAULT_DATABASE_SCHEMA = "sixty_restored";
export function databaseSchema() {
  const schema = process.env.DATABASE_SCHEMA?.trim() || DEFAULT_DATABASE_SCHEMA;
  if (!/^[a-z][a-z0-9_]*$/.test(schema))
    throw new Error("Invalid DATABASE_SCHEMA.");
  return schema;
}
