import { ProblemRecord, DiagramNode, DiagramEdge } from '../types.js';

function hNode(id: string, componentType: string, label: string, category: string, color: string, icon: string, x: number, y: number, subtitle?: string): DiagramNode {
  return {
    id,
    type: 'archNode',
    position: { x, y },
    data: { label, componentType, category, color, icon, subtitle, config: { replicas: category === 'APPLICATION' ? 3 : 2 } },
  };
}

function hEdge(id: string, source: string, target: string, protocol: string, animated = false, label?: string): DiagramEdge {
  return {
    id,
    source,
    target,
    type: 'archEdge',
    animated,
    label: label || protocol,
    data: { protocol, label: label || protocol, direction: 'uni', animated },
  };
}

const now = '2026-01-15T00:00:00.000Z';

interface HldSeedSpec {
  slug: string;
  title: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  tags: string[];
  estimatedMins: number;
  xpReward: number;
  isDailyChallenge?: boolean;
  statement: string;
  functionalReqs: string[];
  nonFunctionalReqs: string[];
  dau: string;
  rps: string;
  writeRps: string;
  storagePerDay: string;
  bandwidth: string;
  apis: { method: string; path: string; description: string }[];
  tables: { table: string; columns: string[]; indexes: string[] }[];
  coreServiceLabel: string;
  dbType: { type: string; label: string; icon: string };
  usesQueue?: boolean;
  queueType?: { type: string; label: string };
  usesObjectStorage?: boolean;
  usesSearch?: boolean;
  usesCdn?: boolean;
  usesWebSocket?: boolean;
  expectedCategories: string[];
  bottlenecks: string[];
  scaling: string[];
  keyDecisions: string[];
}

function buildHldProblem(s: HldSeedSpec): ProblemRecord {
  // Starter diagram is intentionally minimal so learners build the solution themselves!
  const starterNodes: DiagramNode[] = [
    hNode('s-client', 'web-client', 'Web Client', 'CLIENTS', '#38BDF8', 'Globe', 80, 180, 'Browser / SPA'),
    hNode('s-svc', 'microservice', s.coreServiceLabel, 'APPLICATION', '#2563EB', 'Boxes', 420, 180, 'Core service'),
  ];
  const starterEdges: DiagramEdge[] = [];

  // Reference architecture (hidden until learner attempts the design!)
  const refNodes: DiagramNode[] = [
    hNode('r-web', 'web-client', 'Web / Mobile', 'CLIENTS', '#38BDF8', 'Globe', 40, 180, 'Clients'),
    hNode('r-lb', 'load-balancer', 'Load Balancer', 'NETWORK', '#8B5CF6', 'GitFork', 260, 180, 'L7 TLS'),
    hNode('r-gw', 'api-gateway', 'API Gateway', 'NETWORK', '#A78BFA', 'Network', 480, 180, 'Auth + Routing'),
    hNode('r-rl', 'rate-limiter', 'Rate Limiter', 'INFRASTRUCTURE', '#F43F5C', 'Gauge', 480, 30, 'Token Bucket'),
    hNode('r-svc', 'microservice', s.coreServiceLabel, 'APPLICATION', '#2563EB', 'Boxes', 720, 180, 'Stateless x3'),
    hNode('r-cache', 'redis', 'Redis Cache', 'DATABASE', '#EF4444', 'Flame', 980, 60, 'Hot reads'),
    hNode('r-db', s.dbType.type, s.dbType.label, 'DATABASE', '#10B981', s.dbType.icon, 980, 220, 'Primary + Replicas'),
    hNode('r-mon', 'monitoring', 'Monitoring', 'INFRASTRUCTURE', '#A855F7', 'Activity', 720, 360, 'Metrics + Alerts'),
  ];
  const refEdges: DiagramEdge[] = [
    hEdge('re1', 'r-web', 'r-lb', s.usesWebSocket ? 'WebSocket' : 'HTTPS'),
    hEdge('re2', 'r-lb', 'r-gw', 'HTTP/HTTPS'),
    hEdge('re3', 'r-gw', 'r-rl', 'gRPC', false, 'check quota'),
    hEdge('re4', 'r-gw', 'r-svc', s.usesWebSocket ? 'WebSocket' : 'REST'),
    hEdge('re5', 'r-svc', 'r-cache', 'Database', false, 'read-through'),
    hEdge('re6', 'r-svc', 'r-db', 'Database', false, 'SQL/NoSQL'),
    hEdge('re7', 'r-svc', 'r-mon', 'Async', true, 'telemetry'),
  ];

  if (s.usesCdn) {
    refNodes.push(hNode('r-cdn', 'cdn', 'CDN', 'NETWORK', '#6366F1', 'Zap', 260, 30, 'Edge cache'));
    refEdges.push(hEdge('re-cdn', 'r-web', 'r-cdn', 'HTTPS', false, 'static/media'));
  }
  if (s.usesQueue && s.queueType) {
    refNodes.push(hNode('r-q', s.queueType.type, s.queueType.label, 'MESSAGING', '#F59E0B', 'Workflow', 720, 30, 'Async stream'));
    refNodes.push(hNode('r-wk', 'worker', 'Async Worker', 'APPLICATION', '#60A5FA', 'Cpu', 980, -70, 'Fan-out / Jobs'));
    refEdges.push(hEdge('re-q1', 'r-svc', 'r-q', 'Async', true, 'publish'));
    refEdges.push(hEdge('re-q2', 'r-q', 'r-wk', 'Event-driven', true, 'consume'));
  }
  if (s.usesObjectStorage) {
    refNodes.push(hNode('r-obj', 'object-storage', 'Object Storage', 'STORAGE', '#EC4899', 'Archive', 980, 360, 'Blobs / Media'));
    refEdges.push(hEdge('re-obj', 'r-svc', 'r-obj', 'HTTPS', false, 'presigned URL'));
  }
  if (s.usesSearch) {
    refNodes.push(hNode('r-es', 'elasticsearch', 'Elasticsearch', 'DATABASE', '#14B8A6', 'FileSearch', 1200, 140, 'Full-text index'));
    refEdges.push(hEdge('re-es', 'r-svc', 'r-es', 'REST', false, 'search'));
  }

  return {
    id: `hld-${s.slug}`,
    slug: s.slug,
    title: s.title,
    category: 'HLD',
    difficulty: s.difficulty,
    tags: s.tags,
    estimatedMins: s.estimatedMins,
    xpReward: s.xpReward,
    isDailyChallenge: Boolean(s.isDailyChallenge),
    statement: s.statement,
    clarificationQs: [
      `What is our target Daily Active Users (expected: ${s.dau}) and read/write ratio?`,
      'Do we optimize for strong consistency (CP) or high availability & low latency (AP)?',
      'Are multi-region deployments or regional data residency constraints required?',
      'What SLA/availability target (99.9% vs 99.99%) and p99 latency budget apply?',
    ],
    functionalReqs: s.functionalReqs,
    nonFunctionalReqs: s.nonFunctionalReqs,
    constraints: [`Peak QPS roughly 3x average (${s.rps})`, 'Design should avoid single points of failure', 'Gracefully degrade on non-critical dependency failure'],
    entities: [
      { name: 'Primary Domain Model', responsibility: 'Core persisted entity backing user actions', keyFields: ['id', 'userId', 'createdAt', 'updatedAt'] },
      { name: 'Edge / Cache Entry', responsibility: 'Hot read projection stored with TTL', keyFields: ['key', 'payload', 'ttl'] },
    ],
    relationships: ['Clients connect via Load Balancer + API Gateway', 'Stateless services scale horizontally behind LB', 'Hot reads hit Redis before persistent database'],
    capacityEstimation: {
      dau: s.dau,
      rps: s.rps,
      writeRps: s.writeRps,
      storagePerDay: s.storagePerDay,
      bandwidth: s.bandwidth,
      assumptions: ['Peak-to-average multiplier ~3x', 'Cache hit target 80–90% for read-heavy paths', '5-year retention estimate before archival'],
    },
    apiDesign: s.apis,
    dbSchema: s.tables,
    starterDiagram: { nodes: starterNodes, edges: starterEdges },
    referenceSolution: {
      summary: `Reference architecture for ${s.title} using horizontally scaled stateless services behind Load Balancer + API Gateway, Redis caching, ${s.dbType.label}, rate limiting, and monitoring${s.usesQueue ? ' plus async messaging' : ''}. Multiple valid alternatives exist depending on consistency and budget priorities.`,
      diagram: { nodes: refNodes, edges: refEdges },
      keyDecisions: s.keyDecisions,
      complexityNotes: 'Design avoids hardcoupling writes to secondary indexes by updating search/feeds/analytics asynchronously.',
    },
    bottlenecks: s.bottlenecks,
    scalingStrategy: s.scaling,
    failureScenarios: [
      { scenario: 'Application server node crashes', impact: 'Temporary drop in capacity', mitigation: 'Health checks remove unhealthy pod; Load Balancer reroutes traffic across remaining replicas.' },
      { scenario: 'Cache cluster (Redis) unavailable', impact: 'Sudden read spike hits database (thundering herd)', mitigation: 'Apply circuit breaker, request coalescing (singleflight), and local short-TTL L1 cache.' },
      { scenario: 'Primary database failover', impact: 'Brief write pause (seconds)', mitigation: 'Multi-AZ synchronous standby promotes automatically; retries use exponential backoff + idempotency keys.' },
    ],
    tradeoffs: [
      { decision: 'Cache-aside vs Write-through', pros: 'Cache-aside caches only hot data and survives cache misses gracefully.', cons: 'First miss pays DB round-trip and requires careful invalidation.' },
      { decision: 'Async queue vs Synchronous fan-out', pros: 'Dramatically lowers write tail latency and absorbs traffic bursts.', cons: 'Introduces eventual consistency and requires DLQ monitoring.' },
    ],
    evaluationRubric: [
      { criterion: 'Requirement Coverage', weight: 10, description: 'Addresses core FRs and NFRs clearly.', keywords: ['requirement', 'latency', 'availability'] },
      { criterion: 'Capacity Estimation', weight: 10, description: 'Includes realistic QPS, storage, and bandwidth reasoning.', keywords: ['qps', 'rps', 'storage', 'gb', 'tb', 'cache', 'bandwidth'] },
      { criterion: 'API & Database Design', weight: 15, description: 'Selects suitable database engine(s) and clean API contracts.', keywords: ['sql', 'nosql', 'postgres', 'cassandra', 'redis', 'index', 'shard'] },
      { criterion: 'Architecture & Connectivity', weight: 25, description: 'Logical flow from clients through gateway/LB/services to data stores with zero orphans.', keywords: ['gateway', 'load balancer', 'microservice', 'queue'] },
      { criterion: 'Scalability & Performance', weight: 20, description: 'Caching, horizontal scaling, partitioning, or CDN where relevant.', keywords: ['cache', 'cdn', 'replica', 'shard', 'partition', 'autoscale'] },
      { criterion: 'Reliability, Fault Tolerance & Security', weight: 20, description: 'Avoids SPOFs, enforces auth/rate limiting, handles failures & trade-offs.', keywords: ['auth', 'rate limit', 'failover', 'circuit', 'retry', 'tradeoff', 'monitoring'] },
    ],
    expectedComponentCategories: s.expectedCategories,
    createdAt: now,
    updatedAt: now,
  };
}

const HLD_SPECS: HldSeedSpec[] = [
  {
    slug: 'url-shortener',
    title: 'URL Shortener',
    difficulty: 'EASY',
    tags: ['Hashing', 'Caching', 'Read-Heavy', 'NoSQL'],
    estimatedMins: 35,
    xpReward: 150,
    isDailyChallenge: true,
    statement: 'Design a globally scalable URL Shortener (TinyURL / bit.ly) supporting fast short-code generation, low-latency 301/302 redirects, custom aliases, expiration, and click analytics.',
    functionalReqs: ['Shorten a long URL into a unique 6-8 char alias.', 'Redirect short URL to original URL with <50ms p99 latency.', 'Support optional custom alias and expiry TTL.', 'Track aggregate click counts asynchronously.'],
    nonFunctionalReqs: ['Read-heavy (100:1 read/write ratio).', '99.99% availability for redirects.', 'Short codes must never collide.'],
    dau: '100M', rps: '12,000 read/s', writeRps: '120 write/s', storagePerDay: '2 GB/day', bandwidth: '120 MB/s',
    apis: [{ method: 'POST', path: '/api/v1/urls', description: 'Create short URL' }, { method: 'GET', path: '/{shortCode}', description: 'Redirect (302/301)' }],
    tables: [{ table: 'urls', columns: ['short_code PK', 'long_url', 'user_id', 'expires_at'], indexes: ['PK(short_code)', 'idx(user_id)'] }],
    coreServiceLabel: 'URL Service', dbType: { type: 'dynamodb', label: 'DynamoDB / KV Store', icon: 'HardDrive' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Analytics' },
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE'],
    bottlenecks: ['Hot viral URLs hammering a single DB shard', 'ID collision retries under concurrent writes'],
    scaling: ['Cache hot short codes in Redis + CDN edge', 'Use pre-allocated Base62 key ranges (KGS/Snowflake ID)'],
    keyDecisions: ['Choose 302 redirect if accurate click tracking is needed, 301 for maximum browser caching.', 'Decouple analytics click increments via Kafka so redirect stays ultra-fast.'],
  },
  {
    slug: 'whatsapp',
    title: 'WhatsApp',
    difficulty: 'HARD',
    tags: ['WebSocket', 'Messaging', 'E2EE', 'Cassandra'],
    estimatedMins: 55,
    xpReward: 250,
    statement: 'Design a real-time messaging platform (WhatsApp) supporting 1:1 chats, group messaging, delivery/read receipts, online presence, offline message queuing, and media attachments.',
    functionalReqs: ['Send/receive real-time 1:1 and group messages.', 'Show Sent / Delivered / Read ticks and online/last-seen presence.', 'Store undelivered messages until offline recipient reconnects.', 'Upload & share images/videos securely.'],
    nonFunctionalReqs: ['Sub-200ms message delivery latency.', 'Strong per-conversation message ordering.', 'Support billions of persistent WebSocket connections.'],
    dau: '500M', rps: '500K msg/s', writeRps: '500K write/s', storagePerDay: '25 TB/day', bandwidth: '1.5 GB/s',
    apis: [{ method: 'WS', path: '/ws/chat', description: 'Bi-directional message & ack stream' }, { method: 'POST', path: '/api/v1/media', description: 'Generate presigned media upload URL' }],
    tables: [{ table: 'messages', columns: ['conversation_id PK', 'message_id CK', 'sender_id', 'ciphertext', 'status'], indexes: ['PARTITION(conversation_id)', 'CLUSTERING(message_id DESC)'] }],
    coreServiceLabel: 'Chat Gateway Service', dbType: { type: 'cassandra', label: 'Cassandra', icon: 'Table2' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Delivery' }, usesObjectStorage: true, usesWebSocket: true, usesCdn: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING', 'STORAGE'],
    bottlenecks: ['Stateful WebSocket server connection fan-out', 'Presence heartbeat write amplification'],
    scaling: ['Maintain userId -> chatServer mapping in Redis', 'Store messages partitioned by conversation_id in Cassandra'],
    keyDecisions: ['Keep WebSocket session router decoupled from durable message storage.', 'Use presigned Object Storage URLs so large media never traverses chat gateways.'],
  },
  {
    slug: 'youtube',
    title: 'YouTube',
    difficulty: 'HARD',
    tags: ['Video Streaming', 'CDN', 'Transcoding', 'DAG'],
    estimatedMins: 55,
    xpReward: 250,
    statement: 'Design a video sharing & streaming platform (YouTube) handling large video uploads, multi-resolution transcoding (HLS/DASH), adaptive bitrate streaming, thumbnails, comments, and view counters.',
    functionalReqs: ['Upload raw videos reliably with resumable chunked uploads.', 'Transcode videos into 360p/720p/1080p/4K adaptive segments.', 'Stream globally with minimal buffering.', 'Search videos and display metadata, likes, comments.'],
    nonFunctionalReqs: ['High read throughput via global CDN.', 'Durable zero-loss storage of uploaded originals.', 'Fast time-to-first-frame (<1s).'],
    dau: '1B', rps: '300K stream/s', writeRps: '500 upload/s', storagePerDay: '200 TB/day', bandwidth: '40 GB/s',
    apis: [{ method: 'POST', path: '/api/v1/videos/init', description: 'Initialize resumable upload' }, { method: 'GET', path: '/api/v1/videos/{id}/manifest.m3u8', description: 'Fetch HLS streaming manifest' }],
    tables: [{ table: 'videos', columns: ['video_id PK', 'channel_id', 'title', 'status', 'manifest_url'], indexes: ['PK(video_id)', 'idx(channel_id)'] }],
    coreServiceLabel: 'Video Service', dbType: { type: 'mysql', label: 'MySQL Metadata', icon: 'Database' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Transcode Queue' }, usesObjectStorage: true, usesCdn: true, usesSearch: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING', 'STORAGE'],
    bottlenecks: ['CPU-heavy transcoding pipelines', 'Origin egress bandwidth saturation without CDN'],
    scaling: ['Push popular video segments to CDN edge PoPs', 'Shard transcoding jobs across autoscaled GPU/CPU worker pools'],
    keyDecisions: ['Split upload path directly to Object Storage via chunked presigned URLs.', 'Pre-segment video into small HLS chunks for seamless adaptive bitrate switching.'],
  },
  {
    slug: 'instagram',
    title: 'Instagram',
    difficulty: 'MEDIUM',
    tags: ['Feed', 'Media', 'CDN', 'Fan-out'],
    estimatedMins: 45,
    xpReward: 200,
    statement: 'Design Instagram enabling users to upload photos/reels, follow accounts, view a ranked home feed, like/comment, and explore trending content.',
    functionalReqs: ['Upload images/short videos with captions.', 'Follow/unfollow users.', 'Generate low-latency personalized home timeline.', 'Support likes, comments, and hashtag search.'],
    nonFunctionalReqs: ['Feed load latency <300ms p99.', 'Handle celebrity accounts with 100M+ followers without fan-out storms.'],
    dau: '500M', rps: '100K read/s', writeRps: '10K post/s', storagePerDay: '50 TB/day', bandwidth: '10 GB/s',
    apis: [{ method: 'POST', path: '/api/v1/posts', description: 'Create media post' }, { method: 'GET', path: '/api/v1/feed', description: 'Fetch cursor-paginated feed' }],
    tables: [{ table: 'posts', columns: ['post_id PK', 'author_id', 'media_url', 'created_at'], indexes: ['idx(author_id, created_at DESC)'] }],
    coreServiceLabel: 'Feed & Post Service', dbType: { type: 'postgresql', label: 'PostgreSQL Sharded', icon: 'Database' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Fanout' }, usesObjectStorage: true, usesCdn: true, usesSearch: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING', 'STORAGE'],
    bottlenecks: ['Celebrity fan-out-on-write causing millions of timeline writes'],
    scaling: ['Hybrid fan-out: push for normal users, pull-on-read for celebrities', 'Cursor-based pagination on precomputed Redis feeds'],
    keyDecisions: ['Serve compressed multi-size images from CDN rather than app servers.', 'Hybrid push/pull feed eliminates hot celebrity fan-out latency.'],
  },
  {
    slug: 'netflix',
    title: 'Netflix',
    difficulty: 'HARD',
    tags: ['Streaming', 'CDN', 'Microservices', 'Resilience'],
    estimatedMins: 55,
    xpReward: 250,
    statement: 'Design Netflix supporting catalog browsing, personalized recommendations, DRM-protected adaptive streaming, resume-watching state, and extreme fault tolerance across regions.',
    functionalReqs: ['Browse movies/shows with personalized rows.', 'Stream adaptive bitrate video with resume playback.', 'Handle subscription/entitlement checks.', 'Gracefully degrade recommendations without blocking playback.'],
    nonFunctionalReqs: ['99.99% streaming availability.', 'Zero single-region dependency.', 'Bulkhead isolation across microservices.'],
    dau: '250M', rps: '150K api/s', writeRps: '30K bookmark/s', storagePerDay: '120 TB/day', bandwidth: '60 GB/s',
    apis: [{ method: 'GET', path: '/api/v1/catalog/home', description: 'Personalized home shelves' }, { method: 'POST', path: '/api/v1/playback/license', description: 'Request streaming URL & DRM token' }],
    tables: [{ table: 'watch_history', columns: ['profile_id PK', 'title_id CK', 'position_sec', 'updated_at'], indexes: ['PARTITION(profile_id)'] }],
    coreServiceLabel: 'Playback Service', dbType: { type: 'cassandra', label: 'Cassandra Multi-Region', icon: 'Table2' }, usesObjectStorage: true, usesCdn: true, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Events' },
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'STORAGE'],
    bottlenecks: ['Cascading microservice failures during peak evening launches'],
    scaling: ['Deploy ISP-embedded CDN edge caches (Open Connect style)', 'Circuit breakers + fallback precomputed trending shelves'],
    keyDecisions: ['Separate control plane (AWS microservices) from data plane (CDN video delivery).'],
  },
  {
    slug: 'uber',
    title: 'Uber',
    difficulty: 'HARD',
    tags: ['Geospatial', 'WebSocket', 'Matching', 'Consistency'],
    estimatedMins: 55,
    xpReward: 250,
    statement: 'Design Uber matching riders with nearby drivers in real time, ingesting millions of GPS pings per second, computing ETAs, handling surge pricing, and guaranteeing single-driver assignment.',
    functionalReqs: ['Ingest driver GPS updates every 3-5 seconds.', 'Find nearest available drivers using spatial index (H3/QuadTree).', 'Offer & lock trip atomically to one driver.', 'Stream live trip coordinates to rider.'],
    nonFunctionalReqs: ['Sub-500ms driver match latency.', 'Zero double-booked drivers.', 'High write throughput for location pings.'],
    dau: '50M', rps: '100K read/s', writeRps: '1M gps/s', storagePerDay: '30 TB/day', bandwidth: '500 MB/s',
    apis: [{ method: 'POST', path: '/api/v1/rides/request', description: 'Request a ride' }, { method: 'POST', path: '/api/v1/drivers/location', description: 'Update GPS coordinate' }],
    tables: [{ table: 'trips', columns: ['trip_id PK', 'rider_id', 'driver_id', 'status', 'fare_cents'], indexes: ['PK(trip_id)', 'idx(rider_id)', 'idx(driver_id)'] }],
    coreServiceLabel: 'Dispatch & Geo Service', dbType: { type: 'postgresql', label: 'PostgreSQL + PostGIS', icon: 'Database' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka GPS Stream' }, usesWebSocket: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Hot city cell contention during rush hour', 'DB write saturation from ephemeral GPS pings'],
    scaling: ['Keep ephemeral live driver locations in Redis Geo / H3 in-memory ring', 'Shard dispatch service geographically by city/cell'],
    keyDecisions: ['Do not write every raw GPS tick to RDBMS; store latest state in memory and batch-archive trips asynchronously.'],
  },
  {
    slug: 'twitter-x',
    title: 'Twitter/X',
    difficulty: 'HARD',
    tags: ['Timeline', 'Fan-out', 'Search', 'Trending'],
    estimatedMins: 50,
    xpReward: 230,
    statement: 'Design Twitter/X enabling users to post tweets, follow accounts, read home timelines, search posts, and compute real-time trending hashtags.',
    functionalReqs: ['Post tweets (text + media) up to 280+ chars.', 'Follow/unfollow accounts.', 'Read ranked home timeline.', 'Full-text search and real-time trending topics.'],
    nonFunctionalReqs: ['Read-heavy (50:1) with <200ms timeline p99.', 'Handle massive burst events (sports/news).'],
    dau: '300M', rps: '300K read/s', writeRps: '15K tweet/s', storagePerDay: '15 TB/day', bandwidth: '4 GB/s',
    apis: [{ method: 'POST', path: '/api/v1/tweets', description: 'Publish tweet' }, { method: 'GET', path: '/api/v1/timeline/home', description: 'Get home timeline' }],
    tables: [{ table: 'tweets', columns: ['tweet_id PK', 'author_id', 'content', 'created_at'], indexes: ['PK(tweet_id)', 'idx(author_id, created_at)'] }],
    coreServiceLabel: 'Timeline Service', dbType: { type: 'cassandra', label: 'Cassandra', icon: 'Table2' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Fanout' }, usesSearch: true, usesCdn: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Celebrity tweet fan-out lag', 'Hot hashtag counter contention'],
    scaling: ['Hybrid push/pull timeline assembly', 'Windowed streaming aggregation in Kafka for trending'],
    keyDecisions: ['Materialize home timeline IDs in Redis sorted sets capped at ~800 recent items per active user.'],
  },
  {
    slug: 'amazon',
    title: 'Amazon',
    difficulty: 'HARD',
    tags: ['E-Commerce', 'Inventory', 'Saga', 'Search'],
    estimatedMins: 55,
    xpReward: 250,
    statement: 'Design an e-commerce platform (Amazon) covering product catalog, search & filtering, persistent shopping cart, flash-sale inventory reservation, order saga orchestration, and payments.',
    functionalReqs: ['Browse & search millions of SKUs with facets.', 'Add/update shopping cart across devices.', 'Checkout atomically without overselling inventory.', 'Process payments, invoices, and shipment tracking.'],
    nonFunctionalReqs: ['Strong consistency on inventory deduction & payments.', 'Eventual consistency acceptable for reviews & search index.'],
    dau: '200M', rps: '150K read/s', writeRps: '5K order/s', storagePerDay: '10 TB/day', bandwidth: '5 GB/s',
    apis: [{ method: 'GET', path: '/api/v1/search', description: 'Search catalog with filters' }, { method: 'POST', path: '/api/v1/orders', description: 'Place idempotent order' }],
    tables: [{ table: 'orders', columns: ['order_id PK', 'user_id', 'status', 'total_cents'], indexes: ['idx(user_id, created_at)'] }],
    coreServiceLabel: 'Order Service', dbType: { type: 'postgresql', label: 'PostgreSQL Orders', icon: 'Database' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Order Saga' }, usesSearch: true, usesObjectStorage: true, usesCdn: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Flash-sale single-SKU row lock contention'],
    scaling: ['Use optimistic locking or atomic conditional SQL updates', 'Serve read-heavy catalog pages from Redis + CDN + Elasticsearch'],
    keyDecisions: ['Use Saga pattern with compensating release actions across Order, Inventory, and Payment services.'],
  },
  {
    slug: 'google-drive',
    title: 'Google Drive',
    difficulty: 'HARD',
    tags: ['Chunking', 'Sync', 'Deduplication', 'Storage'],
    estimatedMins: 55,
    xpReward: 240,
    statement: 'Design Google Drive supporting multi-device file upload/download, block-level chunking & deduplication, delta sync, version history, and ACL sharing permissions.',
    functionalReqs: ['Upload/download large files via resumable chunks.', 'Sync edits across devices in near real-time.', 'Support folder hierarchy and version history.', 'Share files with viewer/editor permissions.'],
    nonFunctionalReqs: ['Zero data corruption / strong metadata consistency.', 'Minimize network transfer via delta block hashing.'],
    dau: '200M', rps: '80K meta/s', writeRps: '20K chunk/s', storagePerDay: '100 TB/day', bandwidth: '12 GB/s',
    apis: [{ method: 'POST', path: '/api/v1/files/chunks', description: 'Check/upload hashed chunk' }, { method: 'GET', path: '/api/v1/changes', description: 'Long-poll/sync metadata deltas' }],
    tables: [{ table: 'file_metadata', columns: ['file_id PK', 'parent_id', 'name', 'latest_version', 'checksum'], indexes: ['idx(parent_id)', 'idx(owner_id)'] }],
    coreServiceLabel: 'Block & Sync Service', dbType: { type: 'postgresql', label: 'PostgreSQL Metadata', icon: 'Database' }, usesQueue: true, queueType: { type: 'rabbitmq', label: 'RabbitMQ Sync Notify' }, usesObjectStorage: true, usesCdn: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'STORAGE'],
    bottlenecks: ['Repeated upload of large slightly modified files'],
    scaling: ['Content-addressed 4MB chunk deduplication in Object Storage', 'Separate Metadata DB from Block Storage pipeline'],
    keyDecisions: ['Store SHA-256 hashed blocks independently so unchanged chunks are never re-uploaded.'],
  },
  {
    slug: 'dropbox',
    title: 'Dropbox',
    difficulty: 'MEDIUM',
    tags: ['Sync', 'Delta', 'Object Storage', 'Metadata'],
    estimatedMins: 45,
    xpReward: 200,
    statement: 'Design Dropbox focusing on reliable desktop/mobile folder synchronization, offline conflict resolution, chunk compression, and notification fan-out to linked devices.',
    functionalReqs: ['Detect local file changes and sync only modified blocks.', 'Resolve concurrent offline edits into conflicted copies.', 'Notify all active user devices on metadata change.'],
    nonFunctionalReqs: ['High durability (11 nines for chunks).', 'Efficient bandwidth via delta sync + compression.'],
    dau: '100M', rps: '60K meta/s', writeRps: '15K sync/s', storagePerDay: '60 TB/day', bandwidth: '8 GB/s',
    apis: [{ method: 'POST', path: '/api/v1/sync/commit', description: 'Commit new block manifest' }, { method: 'GET', path: '/api/v1/sync/poll', description: 'Receive remote change cursor' }],
    tables: [{ table: 'blocks', columns: ['block_hash PK', 'storage_key', 'size_bytes'], indexes: ['PK(block_hash)'] }],
    coreServiceLabel: 'Sync Engine Service', dbType: { type: 'mysql', label: 'MySQL Sharded', icon: 'Database' }, usesQueue: true, queueType: { type: 'message-queue', label: 'Notification Queue' }, usesObjectStorage: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'STORAGE'],
    bottlenecks: ['Long-polling notification fan-out memory overhead'],
    scaling: ['Dedicated notification gateway fleet decoupled from metadata DB', 'Chunk-level dedupe + cold storage tiering'],
    keyDecisions: ['Preserve deterministic conflict copies rather than silently overwriting user edits.'],
  },
  {
    slug: 'ticket-booking-system',
    title: 'Ticket Booking System',
    difficulty: 'HARD',
    tags: ['Concurrency', 'Locks', 'Flash Sale', 'ACID'],
    estimatedMins: 50,
    xpReward: 240,
    statement: 'Design a high-concurrency Ticket Booking System (Ticketmaster / BookMyShow) supporting viral concert drops, virtual waiting room queuing, atomic TTL seat holds, and idempotent payment confirmation.',
    functionalReqs: ['Browse events, venues, and live seat maps.', 'Hold selected seats for 10 minutes during checkout.', 'Confirm booking atomically after payment callback.', 'Absorb massive ticket-drop bursts via virtual waiting room.'],
    nonFunctionalReqs: ['Strict zero double-booking guarantee.', 'Event browsing remains fast under flash-sale load.'],
    dau: '50M', rps: '200K peak/s', writeRps: '10K booking/s', storagePerDay: '3 TB/day', bandwidth: '2 GB/s',
    apis: [{ method: 'POST', path: '/api/v1/holds', description: 'Acquire temporary TTL seat lock' }, { method: 'POST', path: '/api/v1/bookings/confirm', description: 'Confirm paid reservation' }],
    tables: [{ table: 'show_seats', columns: ['show_id PK', 'seat_id PK', 'status', 'hold_expires_at', 'version'], indexes: ['PK(show_id, seat_id)'] }],
    coreServiceLabel: 'Booking Service', dbType: { type: 'postgresql', label: 'PostgreSQL ACID', icon: 'Database' }, usesQueue: true, queueType: { type: 'kafka', label: 'Waiting Room Queue' }, usesCdn: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Thundering herd on exact concert release timestamp'],
    scaling: ['Place Redis-backed virtual waiting room in front of hold API', 'Use optimistic version column or Redis Lua distributed locks for seat holds'],
    keyDecisions: ['Never rely on client-side timers alone; server-side expiry timestamp & cleanup worker are authoritative.'],
  },
  {
    slug: 'notification-system-hld',
    title: 'Notification System',
    difficulty: 'MEDIUM',
    tags: ['Queues', 'Fan-out', 'Retries', 'Multi-Channel'],
    estimatedMins: 40,
    xpReward: 180,
    statement: 'Design a distributed Notification System capable of sending millions of Push, Email, SMS, and In-App notifications with deduplication, priority queues, rate limiting, and DLQ handling.',
    functionalReqs: ['Ingest transactional & promotional notification events.', 'Respect user preferences, opt-outs, and frequency caps.', 'Route priority alerts separately from bulk campaigns.', 'Retry failed provider deliveries with exponential backoff.'],
    nonFunctionalReqs: ['At-least-once delivery with idempotent deduplication.', 'No single slow SMS provider blocks Email or Push.'],
    dau: '300M', rps: '50K event/s', writeRps: '50K event/s', storagePerDay: '8 TB/day', bandwidth: '300 MB/s',
    apis: [{ method: 'POST', path: '/api/v1/notifications', description: 'Enqueue notification event' }, { method: 'PUT', path: '/api/v1/preferences', description: 'Update user channel opt-ins' }],
    tables: [{ table: 'delivery_logs', columns: ['event_id PK', 'user_id', 'channel', 'status', 'attempt'], indexes: ['PK(event_id)', 'idx(user_id)'] }],
    coreServiceLabel: 'Notification Router', dbType: { type: 'cassandra', label: 'Cassandra Logs', icon: 'Table2' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Priority Topics' },
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Bulk marketing jobs starving OTP/security alerts'],
    scaling: ['Isolate separate queues and worker pools per channel and priority', 'Apply per-user rate limiters in Redis'],
    keyDecisions: ['Use Dead Letter Queues (DLQ) + provider circuit breakers for poison messages and third-party outages.'],
  },
  {
    slug: 'chat-application',
    title: 'Chat Application',
    difficulty: 'MEDIUM',
    tags: ['WebSocket', 'PubSub', 'Presence', 'Realtime'],
    estimatedMins: 45,
    xpReward: 190,
    statement: 'Design a team collaboration Chat Application (Slack / Discord) with workspaces, channels, threaded messages, typing indicators, online presence, and full-text message search.',
    functionalReqs: ['Create workspaces/channels and invite members.', 'Send persistent channel messages & replies in real time.', 'Broadcast typing indicators and presence updates.', 'Search historical channel messages fast.'],
    nonFunctionalReqs: ['Low-latency bi-directional delivery.', 'Graceful reconnect with gap backfill using cursor/sequence ID.'],
    dau: '50M', rps: '80K msg/s', writeRps: '25K write/s', storagePerDay: '6 TB/day', bandwidth: '600 MB/s',
    apis: [{ method: 'WS', path: '/ws/events', description: 'Realtime channel stream' }, { method: 'GET', path: '/api/v1/channels/{id}/messages', description: 'Paginated history' }],
    tables: [{ table: 'channel_messages', columns: ['channel_id PK', 'msg_id CK', 'author_id', 'body'], indexes: ['PARTITION(channel_id)', 'CLUSTERING(msg_id DESC)'] }],
    coreServiceLabel: 'Realtime Chat Service', dbType: { type: 'cassandra', label: 'Cassandra', icon: 'Table2' }, usesQueue: true, queueType: { type: 'event-bus', label: 'Redis/Kafka PubSub' }, usesSearch: true, usesWebSocket: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Massive public channels causing broadcast fan-out spikes'],
    scaling: ['Route large channels through Redis Pub/Sub fan-out clusters', 'Index messages asynchronously into Elasticsearch'],
    keyDecisions: ['Never persist ephemeral typing indicators to disk; route purely in memory with short TTL.'],
  },
  {
    slug: 'rate-limiter',
    title: 'Rate Limiter',
    difficulty: 'EASY',
    tags: ['Redis', 'Token Bucket', 'Gateway', 'Security'],
    estimatedMins: 35,
    xpReward: 160,
    statement: 'Design a distributed API Rate Limiter protecting downstream services using Token Bucket, Leaky Bucket, or Sliding Window algorithms with low latency and clear 429 headers.',
    functionalReqs: ['Limit requests per user, IP, API key, or route rule.', 'Return HTTP 429 with Retry-After / X-RateLimit headers.', 'Support hot-reloading limit rules without restart.', 'Allow burst tolerance while enforcing steady quotas.'],
    nonFunctionalReqs: ['Sub-5ms added latency overhead.', 'Fail-open or fail-closed policy configurable per endpoint.'],
    dau: '100M', rps: '250K check/s', writeRps: '250K incr/s', storagePerDay: '500 MB/day', bandwidth: '100 MB/s',
    apis: [{ method: 'POST', path: '/internal/ratelimit/check', description: 'Evaluate quota allowance' }],
    tables: [{ table: 'rules', columns: ['rule_id PK', 'scope', 'max_req', 'window_sec'], indexes: ['PK(rule_id)'] }],
    coreServiceLabel: 'Rate Limiter Middleware', dbType: { type: 'redis', label: 'Redis Cluster (Lua)', icon: 'Flame' },
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE'],
    bottlenecks: ['Race conditions on read-then-increment across nodes', 'Redis cluster network hop latency'],
    scaling: ['Use atomic Redis Lua scripts for check-and-decrement', 'Add local token batching at gateway nodes for ultra-hot keys'],
    keyDecisions: ['Choose Sliding Window Counter for balanced accuracy vs memory; fail-open for non-security routes if Redis blinks.'],
  },
  {
    slug: 'search-engine',
    title: 'Search Engine',
    difficulty: 'HARD',
    tags: ['Inverted Index', 'Crawler', 'Ranking', 'Distributed'],
    estimatedMins: 55,
    xpReward: 250,
    statement: 'Design a web-scale Search Engine covering distributed crawling, content deduplication, inverted index sharding, query parsing, ranking, and typo-tolerant autocomplete.',
    functionalReqs: ['Crawl and parse documents respecting robots.txt & politeness.', 'Build and update sharded inverted indexes.', 'Return top-K ranked results with snippets in <200ms.', 'Provide prefix autocomplete suggestions.'],
    nonFunctionalReqs: ['High read throughput across billions of indexed documents.', 'Resilient to crawler traps and duplicate content.'],
    dau: '500M', rps: '120K query/s', writeRps: '10K doc/s', storagePerDay: '80 TB/day', bandwidth: '6 GB/s',
    apis: [{ method: 'GET', path: '/api/v1/search?q=...', description: 'Execute ranked full-text query' }, { method: 'GET', path: '/api/v1/suggest?q=...', description: 'Prefix autocomplete' }],
    tables: [{ table: 'documents', columns: ['doc_id PK', 'url_hash', 'title', 'pagerank'], indexes: ['UNIQUE(url_hash)'] }],
    coreServiceLabel: 'Query Aggregator', dbType: { type: 'elasticsearch', label: 'Inverted Index Cluster', icon: 'FileSearch' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Crawl Frontier' }, usesObjectStorage: true, usesSearch: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Scatter-gather tail latency across hundreds of index shards'],
    scaling: ['Document-partitioned shards with parallel scatter-gather + aggressive query result caching', 'Pre-built Trie snapshot for autocomplete'],
    keyDecisions: ['Cache top 20% popular queries (Zipf distribution) to absorb the majority of search load.'],
  },
  {
    slug: 'food-delivery-platform',
    title: 'Food Delivery Platform',
    difficulty: 'MEDIUM',
    tags: ['Geo', 'Dispatch', 'Orders', 'Realtime'],
    estimatedMins: 45,
    xpReward: 200,
    statement: 'Design a large-scale Food Delivery Platform (DoorDash / Swiggy) supporting restaurant discovery, cart/checkout, kitchen acceptance, courier matching, live map tracking, and ETA estimation.',
    functionalReqs: ['Search open restaurants nearby with prep-time ETA.', 'Place orders with atomic payment + restaurant confirmation.', 'Match available delivery partners optimizing route & freshness.', 'Stream courier GPS location to customer app.'],
    nonFunctionalReqs: ['Fast discovery queries by geo-location.', 'Fault-tolerant order lifecycle tracking.'],
    dau: '60M', rps: '80K read/s', writeRps: '15K order+gps/s', storagePerDay: '8 TB/day', bandwidth: '900 MB/s',
    apis: [{ method: 'GET', path: '/api/v1/restaurants?lat=&lng=', description: 'Nearby restaurant search' }, { method: 'POST', path: '/api/v1/orders', description: 'Submit food order' }],
    tables: [{ table: 'orders', columns: ['order_id PK', 'user_id', 'restaurant_id', 'courier_id', 'status'], indexes: ['idx(user_id)', 'idx(status)'] }],
    coreServiceLabel: 'Order & Dispatch Service', dbType: { type: 'postgresql', label: 'PostgreSQL', icon: 'Database' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Order Events' }, usesSearch: true, usesWebSocket: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Lunch/dinner peak traffic spikes multiplying dispatch load 5x'],
    scaling: ['Cache static restaurant menus aggressively in Redis/CDN', 'Partition dispatch matching by delivery zone'],
    keyDecisions: ['Separate transactional Order DB from ephemeral courier GPS tracking stream.'],
  },
  {
    slug: 'payment-gateway',
    title: 'Payment Gateway',
    difficulty: 'HARD',
    tags: ['ACID', 'Idempotency', 'Ledger', 'Security'],
    estimatedMins: 50,
    xpReward: 250,
    statement: 'Design a secure, reliable Payment Gateway (Stripe style) handling checkout sessions, idempotency, double-entry ledger accounting, PSP routing, webhook retries, and reconciliation.',
    functionalReqs: ['Accept tokenized payment requests with mandatory idempotency key.', 'Route transactions to healthy PSPs with failover.', 'Record immutable double-entry debit/credit ledger entries.', 'Deliver signed webhooks with retry backoff.'],
    nonFunctionalReqs: ['Zero lost or duplicated financial transactions.', 'Strict PCI-scoped isolation & encryption in transit/at rest.'],
    dau: '80M', rps: '20K tx/s', writeRps: '8K tx/s', storagePerDay: '4 TB/day', bandwidth: '400 MB/s',
    apis: [{ method: 'POST', path: '/api/v1/charges', description: 'Execute idempotent charge' }, { method: 'POST', path: '/api/v1/refunds', description: 'Initiate refund' }],
    tables: [{ table: 'ledger_entries', columns: ['entry_id PK', 'tx_id', 'account_id', 'debit_cents', 'credit_cents'], indexes: ['idx(tx_id)', 'UNIQUE(idempotency_key)'] }],
    coreServiceLabel: 'Payment Orchestrator', dbType: { type: 'postgresql', label: 'PostgreSQL ACID', icon: 'Database' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Webhooks & Recon' },
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Upstream PSP timeout ambiguity (charged or not?)'],
    scaling: ['Shard ledgers by merchant/account with strict ACID per shard', 'Daily automated reconciliation job comparing ledger vs PSP settlement'],
    keyDecisions: ['Always persist PENDING intent + idempotency key BEFORE calling external PSP networks.'],
  },
  {
    slug: 'distributed-cache',
    title: 'Distributed Cache',
    difficulty: 'HARD',
    tags: ['Consistent Hashing', 'LRU', 'Replication', 'Low Latency'],
    estimatedMins: 50,
    xpReward: 240,
    statement: 'Design a Distributed In-Memory Cache (Redis / Memcached inspired) supporting consistent hashing, shard rebalancing, LRU/LFU eviction, TTL expiration, replication, and hot-key mitigation.',
    functionalReqs: ['Support GET/SET/DELETE with optional TTL.', 'Partition keys evenly using consistent hashing with virtual nodes.', 'Evict cold keys automatically under memory pressure (LRU/LFU).', 'Replicate shards for failover availability.'],
    nonFunctionalReqs: ['Sub-millisecond p99 read latency.', 'Minimal key remapping when nodes join or leave.'],
    dau: 'Internal', rps: '1M ops/s', writeRps: '150K set/s', storagePerDay: '5 TB RAM', bandwidth: '20 GB/s',
    apis: [{ method: 'TCP', path: 'GET key', description: 'Fetch cached value' }, { method: 'TCP', path: 'SET key val EX ttl', description: 'Store value with expiry' }],
    tables: [{ table: 'hash_ring', columns: ['node_id', 'vnode_hash', 'role', 'status'], indexes: ['SORTED(vnode_hash)'] }],
    coreServiceLabel: 'Cache Router / Node', dbType: { type: 'redis', label: 'In-Memory Shards', icon: 'Flame' },
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE'],
    bottlenecks: ['Hot-key skew saturating a single shard CPU', 'Cache stampede on popular key expiration'],
    scaling: ['Consistent hashing with 150+ virtual nodes per physical node', 'Use read replicas + probabilistic early expiration for hot keys'],
    keyDecisions: ['Combine passive TTL check on read with active sampled background sweep to avoid stop-the-world stalls.'],
  },
  {
    slug: 'news-feed',
    title: 'News Feed',
    difficulty: 'MEDIUM',
    tags: ['Fan-out', 'Ranking', 'Cache', 'Pagination'],
    estimatedMins: 45,
    xpReward: 190,
    statement: 'Design a personalized News Feed system (LinkedIn / Facebook) combining social graph follows, hybrid fan-out generation, ML ranking integration, cursor pagination, and media hydration.',
    functionalReqs: ['Publish posts and follow connections.', 'Assemble personalized ranked feed with low latency.', 'Paginate seamlessly without duplicates as new posts arrive.', 'Hydrate author profiles, media, and reaction counts.'],
    nonFunctionalReqs: ['<250ms p99 feed read.', 'Graceful fallback to chronological feed if ranker times out.'],
    dau: '400M', rps: '180K read/s', writeRps: '12K post/s', storagePerDay: '12 TB/day', bandwidth: '3 GB/s',
    apis: [{ method: 'GET', path: '/api/v1/feed?cursor=...', description: 'Fetch ranked feed page' }, { method: 'POST', path: '/api/v1/posts', description: 'Create feed post' }],
    tables: [{ table: 'follows', columns: ['follower_id PK', 'followee_id CK', 'created_at'], indexes: ['PK(follower_id, followee_id)'] }],
    coreServiceLabel: 'Feed Aggregator', dbType: { type: 'cassandra', label: 'Cassandra Feed Store', icon: 'Table2' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Post Fanout' }, usesCdn: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Hydrating 50 post records + counts causing N+1 RPC explosions'],
    scaling: ['Batch multi-get hydration from Redis', 'Store compact post IDs in per-user feed cache lists'],
    keyDecisions: ['Use hybrid fan-out so influencers with millions of followers do not choke the Kafka write pipeline.'],
  },
  {
    slug: 'ride-sharing-platform',
    title: 'Ride Sharing Platform',
    difficulty: 'HARD',
    tags: ['Geo', 'Surge Pricing', 'Matching', 'Multi-Region'],
    estimatedMins: 55,
    xpReward: 250,
    statement: 'Design an end-to-end global Ride Sharing Platform covering rider/driver apps, dynamic geo-sharded matching, ETA routing, surge pricing zones, real-time safety tracking, and trip billing.',
    functionalReqs: ['Track live fleet availability across metro zones.', 'Match riders minimizing ETA and cancellations.', 'Compute transparent surge pricing per geospatial hexagon.', 'Process completed trip fares and driver payouts.'],
    nonFunctionalReqs: ['High regional fault isolation (one city outage never breaks another).', 'Consistent trip state machine preventing stuck rides.'],
    dau: '75M', rps: '130K read/s', writeRps: '1.2M ping/s', storagePerDay: '35 TB/day', bandwidth: '700 MB/s',
    apis: [{ method: 'POST', path: '/api/v1/estimates', description: 'Get fare & ETA quote' }, { method: 'POST', path: '/api/v1/trips', description: 'Start matched ride' }],
    tables: [{ table: 'rides', columns: ['ride_id PK', 'city_id', 'rider_id', 'driver_id', 'status'], indexes: ['idx(city_id, status)'] }],
    coreServiceLabel: 'Matching & Pricing Service', dbType: { type: 'postgresql', label: 'PostgreSQL Regional', icon: 'Database' }, usesQueue: true, queueType: { type: 'kafka', label: 'Kafka Telemetry' }, usesWebSocket: true,
    expectedCategories: ['CLIENTS', 'NETWORK', 'APPLICATION', 'DATABASE', 'MESSAGING'],
    bottlenecks: ['Cross-region latency on live dispatch', 'Unbounded growth of historical GPS trails'],
    scaling: ['Cell-based city architecture keeping matching state local', 'Compact finished trip routes into Object Storage'],
    keyDecisions: ['Compute surge multipliers on sliding 2-minute supply/demand windows per H3 cell in memory.'],
  },
];

export const HLD_PROBLEMS: ProblemRecord[] = HLD_SPECS.map(buildHldProblem);
