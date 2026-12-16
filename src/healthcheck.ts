// needed only for app's healthcheck in docker-compose.yml
const port = process.env.PORT ?? 3000;

try {
  const res = await fetch(`http://localhost:${port}/health`);
  process.exit(res.ok ? 0 : 1);
} catch {
  process.exit(1);
}
