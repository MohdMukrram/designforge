import { DiagramNode, DiagramEdge, ValidationIssue } from '../types.js';

function getType(n: DiagramNode): string {
  return (n.data?.componentType || n.type || '').toLowerCase();
}

function getCat(n: DiagramNode): string {
  return (n.data?.category || '').toUpperCase();
}

function isReplicaLow(n: DiagramNode): boolean {
  const r = Number(n.data?.config?.replicas ?? 1);
  return Number.isFinite(r) && r <= 1;
}

export function validateArchitecture(nodes: DiagramNode[], edges: DiagramEdge[]): {
  issues: ValidationIssue[];
  summary: { errors: number; warnings: number; infos: number; healthScore: number };
  disclaimer: string;
} {
  const issues: ValidationIssue[] = [];
  const archNodes = nodes.filter((n) => n.data?.umlKind !== 'group');

  if (archNodes.length === 0) {
    issues.push({
      id: 'empty-canvas',
      severity: 'error',
      rule: 'EMPTY_DESIGN',
      title: 'Canvas has no components',
      explanation: 'Add client, network, application, and data components to form an architecture.',
      suggestion: 'Drag a Web Client, Load Balancer, Microservice, and Database from the left palette.',
      nodeIds: [],
    });
    return {
      issues,
      summary: { errors: 1, warnings: 0, infos: 0, healthScore: 0 },
      disclaimer: 'Heuristic validation highlights common architectural risks and opportunities; it does not guarantee correctness in production.',
    };
  }

  const connectedIds = new Set<string>();
  const outgoing = new Map<string, DiagramEdge[]>();
  const incoming = new Map<string, DiagramEdge[]>();
  for (const e of edges) {
    connectedIds.add(e.source);
    connectedIds.add(e.target);
    outgoing.set(e.source, [...(outgoing.get(e.source) || []), e]);
    incoming.set(e.target, [...(incoming.get(e.target) || []), e]);
  }

  const nodeById = new Map(archNodes.map((n) => [n.id, n]));
  const clients = archNodes.filter((n) => getCat(n) === 'CLIENTS' || getType(n).includes('client'));
  const lbs = archNodes.filter((n) => ['load-balancer', 'reverse-proxy'].includes(getType(n)));
  const gateways = archNodes.filter((n) => getType(n) === 'api-gateway');
  const services = archNodes.filter((n) => getCat(n) === 'APPLICATION');
  const dbs = archNodes.filter((n) => getCat(n) === 'DATABASE' && !['redis', 'elasticsearch'].includes(getType(n)));
  const caches = archNodes.filter((n) => getType(n) === 'redis' || getType(n).includes('cache'));
  const queues = archNodes.filter((n) => getCat(n) === 'MESSAGING');
  const auths = archNodes.filter((n) => getType(n) === 'auth-service' || getType(n) === 'api-gateway');
  const rateLimiters = archNodes.filter((n) => getType(n) === 'rate-limiter');
  const monitoring = archNodes.filter((n) => ['monitoring', 'logging'].includes(getType(n)));

  // 1. Orphaned components
  const orphans = archNodes.filter((n) => !connectedIds.has(n.id));
  if (orphans.length > 0 && archNodes.length > 1) {
    issues.push({
      id: 'orphans',
      severity: 'warning',
      rule: 'ORPHAN_COMPONENT',
      title: `${orphans.length} orphaned component${orphans.length > 1 ? 's' : ''}`,
      explanation: `Components without any incoming or outgoing connections: ${orphans.map((o) => o.data.label).join(', ')}.`,
      suggestion: 'Connect these components into your request/event flow or remove unused nodes.',
      nodeIds: orphans.map((o) => o.id),
    });
  }

  // 2. Missing connections overall
  if (archNodes.length >= 2 && edges.length === 0) {
    issues.push({
      id: 'no-edges',
      severity: 'error',
      rule: 'MISSING_CONNECTIONS',
      title: 'No connections defined',
      explanation: 'Your architecture has components on the canvas, but none are wired together.',
      suggestion: 'Drag from a node handle to another node to define HTTP, gRPC, WebSocket, Async, or DB links.',
      nodeIds: archNodes.map((n) => n.id),
    });
  }

  // 3. Direct Client -> Database path (incorrect communication path)
  for (const e of edges) {
    const src = nodeById.get(e.source);
    const tgt = nodeById.get(e.target);
    if (!src || !tgt) continue;
    if (getCat(src) === 'CLIENTS' && getCat(tgt) === 'DATABASE') {
      issues.push({
        id: `client-db-${e.id}`,
        severity: 'error',
        rule: 'INCORRECT_COMM_PATH',
        title: 'Direct Client-to-Database connection',
        explanation: `${src.data.label} connects directly to ${tgt.data.label}, exposing data stores to untrusted networks and bypassing validation.`,
        suggestion: 'Route client traffic through API Gateway / Load Balancer -> Application Service -> Database.',
        nodeIds: [src.id, tgt.id],
      });
    }
    if (getCat(src) === 'CLIENTS' && getCat(tgt) === 'MESSAGING') {
      issues.push({
        id: `client-q-${e.id}`,
        severity: 'warning',
        rule: 'INCORRECT_COMM_PATH',
        title: 'Client publishing directly to internal broker',
        explanation: `${src.data.label} talks directly to ${tgt.data.label}. Brokers usually sit behind an authenticated ingestion service or gateway.`,
        suggestion: 'Insert an API Gateway or Ingestion Service between clients and Kafka/RabbitMQ.',
        nodeIds: [src.id, tgt.id],
      });
    }
  }

  // 4. Missing Load Balancer when multiple services or clients exist
  if (clients.length > 0 && services.length >= 1 && lbs.length === 0 && gateways.length === 0) {
    issues.push({
      id: 'missing-lb',
      severity: 'warning',
      rule: 'MISSING_LOAD_BALANCER',
      title: 'Missing Load Balancer or API Gateway',
      explanation: 'Clients appear to hit application servers without a Load Balancer or API Gateway, creating a routing bottleneck and single point of failure.',
      suggestion: 'Place a Load Balancer (L4/L7) and/or API Gateway in front of your stateless application tier.',
      nodeIds: services.map((s) => s.id),
    });
  }

  // 5. Potential Single Point of Failure (replicas <= 1)
  const spofs = [...services, ...dbs].filter((n) => isReplicaLow(n) && n.data?.config?.replication === undefined);
  if (spofs.length > 0 && services.length + dbs.length > 0) {
    issues.push({
      id: 'spof-replicas',
      severity: 'warning',
      rule: 'SINGLE_POINT_OF_FAILURE',
      title: 'Potential Single Point of Failure (1 replica)',
      explanation: `These components are configured with 1 replica (or no failover noted): ${spofs.slice(0, 4).map((s) => s.data.label).join(', ')}.`,
      suggestion: 'Increase replicas to >= 2 across availability zones and configure automated health checks / failover.',
      nodeIds: spofs.map((s) => s.id),
    });
  }

  // 6. Missing Database Replication
  const unreplicatedDbs = dbs.filter((d) => {
    const rep = String(d.data?.config?.replication || '').toLowerCase();
    const replicas = Number(d.data?.config?.replicas ?? 1);
    return replicas < 2 && !rep.includes('replica') && !rep.includes('sync') && !rep.includes('multi');
  });
  if (unreplicatedDbs.length > 0) {
    issues.push({
      id: 'missing-db-replication',
      severity: 'warning',
      rule: 'MISSING_REPLICATION',
      title: 'Database replication not configured',
      explanation: `${unreplicatedDbs.map((d) => d.data.label).join(', ')} lacks read replicas or standby failover configuration.`,
      suggestion: 'Enable Primary-Standby replication (for HA) and Read Replicas (for read scaling).',
      nodeIds: unreplicatedDbs.map((d) => d.id),
    });
  }

  // 7. Missing caching opportunity
  if (dbs.length > 0 && caches.length === 0) {
    issues.push({
      id: 'missing-cache',
      severity: 'info',
      rule: 'MISSING_CACHE',
      title: 'Missing caching layer opportunity',
      explanation: 'Application services read directly from persistent databases with no in-memory cache (Redis) detected.',
      suggestion: 'Add Redis (cache-aside) for hot reads, session tokens, or computed feeds to cut DB load and tail latency.',
      nodeIds: dbs.map((d) => d.id),
    });
  }

  // 8. Possible DB bottleneck (high fan-in to single DB node)
  for (const db of dbs) {
    const callers = incoming.get(db.id) || [];
    if (callers.length >= 3) {
      issues.push({
        id: `db-bottleneck-${db.id}`,
        severity: 'warning',
        rule: 'DB_BOTTLENECK',
        title: `Possible database bottleneck on ${db.data.label}`,
        explanation: `${callers.length} distinct services connect directly to ${db.data.label}, which can saturate connections and create write contention.`,
        suggestion: 'Introduce Redis caching, read replicas, connection pooling (PgBouncer), or split bounded contexts into separate stores.',
        nodeIds: [db.id, ...callers.map((c) => c.source)],
      });
    }
  }

  // 9. Missing Authentication Boundary
  if (clients.length > 0 && services.length > 0 && auths.length === 0) {
    issues.push({
      id: 'missing-auth',
      severity: 'warning',
      rule: 'MISSING_AUTH_BOUNDARY',
      title: 'No explicit authentication boundary',
      explanation: 'Neither an Auth Service nor an API Gateway was found to verify JWT/OAuth2 credentials.',
      suggestion: 'Add an Auth Service and enforce token validation at the API Gateway edge.',
      nodeIds: clients.map((c) => c.id),
    });
  }

  // 10. Missing Rate Limiting
  if (clients.length > 0 && services.length > 0 && rateLimiters.length === 0 && gateways.length === 0) {
    issues.push({
      id: 'missing-rate-limit',
      severity: 'info',
      rule: 'MISSING_RATE_LIMITING',
      title: 'Rate limiting not explicitly modeled',
      explanation: 'Public-facing entry points without rate limiting are vulnerable to traffic bursts, scraping, or DoS.',
      suggestion: 'Add a Rate Limiter component (Token Bucket / Sliding Window backed by Redis) at your edge.',
      nodeIds: clients.map((c) => c.id),
    });
  }

  // 11. Async decoupling suggestion when many services talk synchronously
  if (services.length >= 3 && queues.length === 0) {
    issues.push({
      id: 'consider-queue',
      severity: 'info',
      rule: 'ASYNC_DECOUPLING',
      title: 'Consider async messaging for decoupling',
      explanation: `You have ${services.length} application services with no message queue or event bus.`,
      suggestion: 'Use Kafka or RabbitMQ/SQS for non-blocking notifications, analytics, or fan-out jobs.',
      nodeIds: services.map((s) => s.id),
    });
  }

  // 12. Observability suggestion
  if (archNodes.length >= 4 && monitoring.length === 0) {
    issues.push({
      id: 'missing-obs',
      severity: 'info',
      rule: 'MISSING_OBSERVABILITY',
      title: 'Observability stack not included',
      explanation: 'Distributed systems need metrics, structured logs, and traces to diagnose p99 regressions.',
      suggestion: 'Add Monitoring and Logging components for SLO alerts and distributed tracing.',
      nodeIds: [],
    });
  }

  // 13. Check workers connected to queues
  const workers = archNodes.filter((n) => getType(n) === 'worker');
  for (const w of workers) {
    const inc = incoming.get(w.id) || [];
    const hasQueueSrc = inc.some((e) => {
      const s = nodeById.get(e.source);
      return s && getCat(s) === 'MESSAGING';
    });
    if (inc.length > 0 && !hasQueueSrc) {
      issues.push({
        id: `worker-sync-${w.id}`,
        severity: 'info',
        rule: 'WORKER_INPUT',
        title: `${w.data.label} receives traffic without a queue`,
        explanation: 'Workers typically consume asynchronously from a Message Queue or Kafka topic for retryability.',
        suggestion: 'Insert a Kafka topic or Message Queue ahead of the background worker.',
        nodeIds: [w.id],
      });
    }
  }

  // Check if any DB has no incoming edges
  for (const db of dbs) {
    if ((incoming.get(db.id) || []).length === 0 && connectedIds.has(db.id)) {
      issues.push({
        id: `db-no-in-${db.id}`,
        severity: 'info',
        rule: 'DB_FLOW',
        title: `${db.data.label} has no incoming edges`,
        explanation: 'Services usually initiate connections toward the database.',
        suggestion: 'Verify arrow direction goes Service -> Database.',
        nodeIds: [db.id],
      });
    }
  }

  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const infos = issues.filter((i) => i.severity === 'info').length;
  const healthScore = Math.max(0, Math.min(100, 100 - errors * 22 - warnings * 10 - infos * 3));

  return {
    issues,
    summary: { errors, warnings, infos, healthScore },
    disclaimer: 'Educational estimate: Heuristic validation surfaces common distributed-systems risks and suggestions. It does not guarantee production architectural correctness.',
  };
}
