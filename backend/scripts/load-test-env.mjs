import { config } from 'dotenv'

// docker-compose.yml's env_file already sets DATABASE_URL (pointing at the dev
// database) before this process starts. override:true is required so the test
// database actually wins — Node's own --env-file flag does NOT override
// already-set variables, which is why this uses dotenv instead.
config({ path: '.env.test', override: true, quiet: true })
