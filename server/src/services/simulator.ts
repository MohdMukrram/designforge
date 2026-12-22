export interface SimulationInput {
  dailyActiveUsers: number;
  requestsPerSecond: number;
  readWriteRatio: number; // e.g., 90 means 90% reads, 10% writes
  avgPayloadSizeKb: number;
  databaseSizeGb: number;
  trafficGrowthPct: number; // annual %
  cacheHitRatio: number; // 0..99
  numServers: number;
  serverCapacityRps: number;
  networkBandwidthMbps: number;
  scenario?: 'normal' | 'traffic_10x' | 'server_failure' | 'db_unavailable' | 'cache_disabled' | 'queue_overloaded';
}

export function runSimulation(input: SimulationInput) {
  const scenario = input.scenario || 'normal';
  let rps = Math.max(1, input.requestsPerSecond);
  let numServers = Math.max(1, input.numServers);
  let cacheHitRatio = Math.max(0, Math.min(99, input.cacheHitRatio));
  let dbAvailable = true;
  let queueBacklogFactor = 1;
  const scenarioAlerts: string[] = [];

  switch (scenario) {
    case 'traffic_10x':
      rps = rps * 10;
      scenarioAlerts.push('10x traffic spike active: RPS multiplied by 10x to test autoscaling and saturation thresholds.');
      break;
    case 'server_failure':
      numServers = Math.max(1, input.numServers - 1);
      scenarioAlerts.push(`Server failure simulated: 1 application instance removed (${numServers} remaining healthy).`);
      break;
    case 'db_unavailable':
      dbAvailable = false;
      scenarioAlerts.push('Primary database outage simulated: Cache misses and writes fail/degrade unless read replicas or circuit breakers handle traffic.');
      break;
    case 'cache_disabled':
      cacheHitRatio = 0;
      scenarioAlerts.push('Cache disabled (0% hit ratio): 100% of read requests fall through directly to the database tier.');
      break;
    case 'queue_overloaded':
      queueBacklogFactor = 8;
      scenarioAlerts.push('Message queue overload simulated: Consumer lag grows sharply, increasing async processing delay and tail latency.');
      break;
    default:
      break;
  }

  const readRatio = Math.max(0, Math.min(100, input.readWriteRatio)) / 100;
  const writeRatio = 1 - readRatio;
  const readRps = rps * readRatio;
  const writeRps = rps * writeRatio;
  const dbReadRps = readRps * (1 - cacheHitRatio / 100);
  const effectiveDbRps = dbReadRps + writeRps;
  const dailyRequests = Math.round(rps * 86400);

  // Storage growth estimate
  const dailyWriteStorageGb = (writeRps * 86400 * input.avgPayloadSizeKb) / (1024 * 1024);
  const bandwidthMbps = (rps * input.avgPayloadSizeKb * 8) / 1024;
  const bandwidthUtilPct = Math.round((bandwidthMbps / Math.max(1, input.networkBandwidthMbps)) * 100);

  // Capacity & utilization
  const totalServerCapRps = numServers * Math.max(1, input.serverCapacityRps);
  const serverUtilPct = Math.round((rps / totalServerCapRps) * 100);
  const recommendedServers = Math.max(2, Math.ceil(rps / (Math.max(1, input.serverCapacityRps) * 0.7)));
  const approxCacheGb = Math.max(1, Math.round(input.databaseSizeGb * 0.2 * (Math.max(10, cacheHitRatio) / 100)));

  // Latency model (educational queuing curve)
  const loadFactor = rps / totalServerCapRps;
  let baseLatencyMs = 18 + (1 - cacheHitRatio / 100) * 42 + (queueBacklogFactor - 1) * 35;
  if (loadFactor > 0.75) baseLatencyMs += Math.pow(loadFactor - 0.7, 2) * 420;
  if (loadFactor > 1.0) baseLatencyMs += 280 * (loadFactor - 0.9);
  if (!dbAvailable) baseLatencyMs = 1200 + (1 - cacheHitRatio / 100) * 1800;

  const p50LatencyMs = Math.round(baseLatencyMs);
  const p99LatencyMs = Math.round(baseLatencyMs * (loadFactor > 0.85 ? 3.8 : 2.3));
  const throughputRps = Math.round(
    !dbAvailable ? readRps * (cacheHitRatio / 100) : Math.min(rps, totalServerCapRps * 1.02)
  );
  const errorRatePct = !dbAvailable
    ? Math.round((1 - (readRatio * (cacheHitRatio / 100))) * 100)
    : loadFactor > 1.0
    ? Math.min(65, Math.round((loadFactor - 1.0) * 80))
    : queueBacklogFactor > 1
    ? 8
    : 0.1;

  // Bottleneck detection
  const bottlenecks: { area: string; severity: 'critical' | 'warning' | 'ok'; detail: string }[] = [];
  if (!dbAvailable) {
    bottlenecks.push({ area: 'Database Tier', severity: 'critical', detail: 'Primary DB unreachable. Writes fail and uncached reads return 503 unless standby failover triggers.' });
  }
  if (serverUtilPct >= 95) {
    bottlenecks.push({ area: 'Application Fleet', severity: 'critical', detail: `Server utilization at ${serverUtilPct}% (>95%). Scale to at least ${recommendedServers} instances to hold 70% headroom.` });
  } else if (serverUtilPct >= 75) {
    bottlenecks.push({ area: 'Application Fleet', severity: 'warning', detail: `Server utilization at ${serverUtilPct}%. Approaching autoscaling threshold.` });
  }
  if (bandwidthUtilPct >= 85) {
    bottlenecks.push({ area: 'Network Bandwidth', severity: 'critical', detail: `Estimated egress (${bandwidthMbps.toFixed(1)} Mbps) is ${bandwidthUtilPct}% of provisioned bandwidth.` });
  }
  if (cacheHitRatio < 50 && readRatio > 0.7) {
    bottlenecks.push({ area: 'Cache Efficiency', severity: 'warning', detail: `Low cache hit ratio (${cacheHitRatio}%) sends ${Math.round(dbReadRps)} read RPS straight to the DB.` });
  }
  if (queueBacklogFactor > 1) {
    bottlenecks.push({ area: 'Message Queue', severity: 'critical', detail: 'Consumer lag spiking — scale worker concurrency and monitor DLQ growth.' });
  }
  if (bottlenecks.length === 0) {
    bottlenecks.push({ area: 'System Health', severity: 'ok', detail: 'All tiers operate within healthy educational headroom limits.' });
  }

  // Time-series curves (12 intervals representing 24h traffic cycle)
  const hours = ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'];
  const diurnal = [0.42, 0.35, 0.32, 0.55, 0.85, 1.05, 1.15, 1.08, 1.0, 1.28, 1.35, 0.78];

  const timeSeries = hours.map((time, idx) => {
    const mult = diurnal[idx];
    const pointRps = Math.round(rps * mult);
    const pointCap = totalServerCapRps;
    const util = Math.min(180, Math.round((pointRps / pointCap) * 100));
    const lat = !dbAvailable
      ? Math.round(1100 + mult * 700)
      : Math.round(16 + (1 - cacheHitRatio / 100) * 35 + Math.pow(Math.max(0, util - 60) / 35, 2) * 90 + (queueBacklogFactor - 1) * 30);
    const tput = !dbAvailable ? Math.round(pointRps * (cacheHitRatio / 100) * 0.8) : Math.min(pointRps, pointCap);
    const hit = Math.max(0, Math.min(99, cacheHitRatio - (util > 100 ? 6 : 0) + (idx % 2 === 0 ? 1 : -1)));
    return { time, trafficRps: pointRps, throughputRps: tput, latencyMs: lat, utilizationPct: util, cacheHitPct: hit };
  });

  // 12-month storage growth chart
  const storageGrowth = Array.from({ length: 12 }, (_, m) => {
    const growthFactor = Math.pow(1 + input.trafficGrowthPct / 100, m / 12);
    const projectedGb = Math.round(input.databaseSizeGb + dailyWriteStorageGb * 30 * (m + 1) * growthFactor);
    return { month: `M${m + 1}`, storageGb: projectedGb, cacheGb: Math.round(projectedGb * 0.18) };
  });

  return {
    scenario,
    metrics: {
      requestsPerSecond: Math.round(rps),
      dailyRequestVolume: dailyRequests,
      readRps: Math.round(readRps),
      writeRps: Math.round(writeRps),
      effectiveDbRps: Math.round(effectiveDbRps),
      dailyWriteStorageGb: Number(dailyWriteStorageGb.toFixed(2)),
      bandwidthMbps: Number(bandwidthMbps.toFixed(2)),
      bandwidthUtilPct,
      serverUtilPct,
      recommendedServers,
      approxCacheGb,
      p50LatencyMs,
      p99LatencyMs,
      throughputRps,
      errorRatePct,
      cacheHitRatio,
      healthyServers: numServers,
    },
    bottlenecks,
    scenarioAlerts,
    timeSeries,
    storageGrowth,
    disclaimer: 'Educational estimate: Simulation outputs use simplified queuing and capacity math for learning purposes, not production performance guarantees.',
  };
}
