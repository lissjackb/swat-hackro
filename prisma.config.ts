
// Load .env.local first (where `cp .env.example .env.local` puts DATABASE_URL),
// then .env. dotenv never overrides a var that is already set, so .env.local
// wins, matching Next's behavior.
import { config as dotenv } from "dotenv";
dotenv({ path: ".env.local" });
dotenv();
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  engine: "classic",
  datasource: {
    url: env("DATABASE_URL"),
  },
});
