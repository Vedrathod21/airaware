/**
 * AIRAWARE Layer 09 Observability — In-Memory API Usage Telemetry
 */

const startedAt = new Date().toISOString();
const endpointStats = new Map();
let totalRequests = 0;
let totalErrors = 0;

function apiTelemetryMiddleware(req, res, next) {
  const start = Date.now();
  const routeKey = `${req.method} ${req.path}`;
  totalRequests++;

  res.on("finish", () => {
    const durationMs = Date.now() - start;
    const prev = endpointStats.get(routeKey) || {
      count: 0,
      errors: 0,
      avgLatencyMs: 0
    };
    const isErr = res.statusCode >= 400;
    if (isErr) totalErrors++;

    const nextCount = prev.count + 1;
    const nextAvg = Math.round(((prev.avgLatencyMs * prev.count) + durationMs) / nextCount);

    endpointStats.set(routeKey, {
      count: nextCount,
      errors: prev.errors + (isErr ? 1 : 0),
      avgLatencyMs: nextAvg,
      lastStatus: res.statusCode,
      lastCalledAt: new Date().toISOString()
    });
  });

  next();
}

function getTelemetrySnapshot() {
  const endpoints = {};
  for (const [k, v] of endpointStats.entries()) {
    endpoints[k] = v;
  }
  return {
    startedAt,
    totalRequests,
    totalErrors,
    endpoints
  };
}

module.exports = {
  apiTelemetryMiddleware,
  getTelemetrySnapshot
};
