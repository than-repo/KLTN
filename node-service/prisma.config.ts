// prisma.config.ts
import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';
import path from 'path';

// Load to specific .development.env file
const envFilePath = path.resolve(process.cwd(), '.development.env');

if (process.env.NODE_ENV !== 'production') {
  config({ path: envFilePath });
}

export default defineConfig({
  // schema: 'prisma/schema.prisma',
  schema: 'prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
