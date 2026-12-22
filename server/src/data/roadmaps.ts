import { TopicRecord } from '../types.js';

export const ROADMAP_TOPICS: TopicRecord[] = [
  // ================= LLD TRACK =================
  {
    id: 'topic-lld-oop',
    slug: 'oop-fundamentals',
    name: 'OOP Fundamentals',
    track: 'LLD',
    orderIndex: 1,
    description: 'Master encapsulation, abstraction, inheritance, polymorphism, and composition over inheritance.',
    modules: [
      {
        id: 'mod-oop-core',
        slug: 'four-pillars-oop',
        title: 'Four Pillars & Composition',
        track: 'LLD',
        difficulty: 'EASY',
        estimatedMins: 25,
        orderIndex: 1,
        summary: 'Learn how to model real-world domain invariants cleanly without fragile inheritance trees.',
        miniProject: {
          title: 'Bank Account Hierarchy',
          description: 'Model CheckingAccount and SavingsAccount with encapsulated balance invariants and pluggable interest rules.',
          deliverables: ['UML Class Diagram', 'Encapsulated deposit/withdraw methods', 'Zero public mutable balance field'],
        },
        lessons: [
          {
            id: 'les-encapsulation',
            slug: 'encapsulation-and-abstraction',
            title: 'Encapsulation & Abstraction',
            orderIndex: 1,
            xpReward: 50,
            contentMd: `### Encapsulation vs Abstraction
**Encapsulation** bundles data and the methods operating on it inside a class while hiding internal state behind access modifiers (\`private\`, \`protected\`).

**Abstraction** exposes *what* an object can do (via interfaces or abstract contracts) while hiding *how* it does it.

#### Golden Rule
Never expose raw mutable collections or balances directly. Always force mutations through validated domain methods like \`withdraw(amount)\` or \`reserveSpot(vehicle)\`.`,
            visualExample: {
              title: 'Safe Domain Encapsulation',
              caption: 'Callers interact with public behavior while invariants stay protected.',
              mermaid: `classDiagram
  class BankAccount {
    -balanceCents: number
    +deposit(amount)
    +withdraw(amount) boolean
    +getBalance() number
  }`,
            },
            exercise: {
              prompt: 'Design a ParkingSpot class where occupying/freeing a spot checks current state before mutating.',
              hint: 'Make `isOccupied` private and return boolean/throw on illegal double-park.',
            },
            quiz: [
              {
                question: 'Which practice best enforces encapsulation?',
                options: [
                  'Making all fields public for quick access',
                  'Keeping state private and exposing validated methods',
                  'Putting all business logic in static helpers',
                ],
                correctIndex: 1,
                explanation: 'Private fields guarded by validated methods guarantee domain invariants cannot be bypassed.',
              },
            ],
          },
          {
            id: 'les-composition',
            slug: 'composition-over-inheritance',
            title: 'Composition Over Inheritance',
            orderIndex: 2,
            xpReward: 60,
            contentMd: `### Why Prefer Composition?
Deep inheritance hierarchies (\`Animal -> FlyingAnimal -> Duck -> RubberDuck\`) break when behaviors mix unpredictably.

**Composition** injects small, focused interfaces (\`FlyBehavior\`, \`PricingStrategy\`, \`PaymentGateway\`) into a class so behavior can be combined and swapped at runtime without subclass explosion.`,
            visualExample: {
              title: 'Composition via Strategy Injection',
              caption: 'Swap pricing rules freely without creating subclass combinations.',
              mermaid: `classDiagram
  class Ride { -fareStrategy: FareStrategy +quote() }
  class FareStrategy { <<interface>> +calculate() }
  Ride o--> FareStrategy`,
            },
            quiz: [
              {
                question: 'When is composition strictly better than inheritance?',
                options: [
                  'When you need to swap or combine behaviors at runtime',
                  'When subclasses share identical immutable metadata',
                  'Never, inheritance is always faster to change',
                ],
                correctIndex: 0,
                explanation: 'Composition avoids combinatorial subclass explosion and keeps classes open for runtime extension.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'topic-lld-solid',
    slug: 'solid-principles',
    name: 'SOLID Principles',
    track: 'LLD',
    orderIndex: 2,
    description: 'Write maintainable, testable, extensible object-oriented code using SRP, OCP, LSP, ISP, and DIP.',
    modules: [
      {
        id: 'mod-solid-all',
        slug: 'solid-deep-dive',
        title: 'SOLID & Dependency Injection',
        track: 'LLD',
        difficulty: 'MEDIUM',
        estimatedMins: 35,
        orderIndex: 1,
        summary: 'Spot code smells quickly and refactor coupled classes using clean abstractions.',
        lessons: [
          {
            id: 'les-srp-ocp',
            slug: 'srp-and-ocp',
            title: 'SRP & Open/Closed Principle',
            orderIndex: 1,
            xpReward: 60,
            contentMd: `### Single Responsibility & Open/Closed
- **SRP**: A class should have **one reason to change**. Do not mix persistence, formatting, notification, and pricing in one \`OrderService\`.
- **OCP**: Classes should be **open for extension, closed for modification**. Use interfaces/strategies so adding a new discount or channel adds a new class rather than editing a giant \`switch\`.`,
            quiz: [
              {
                question: 'Adding a new Crypto payment method without editing CheckoutService demonstrates:',
                options: ['Open/Closed Principle', 'Singleton Pattern', 'Tight Coupling'],
                correctIndex: 0,
                explanation: 'Extending behavior by adding a new implementation instead of modifying existing tested code fulfills OCP.',
              },
            ],
          },
          {
            id: 'les-dip-isp',
            slug: 'lsp-isp-dip',
            title: 'LSP, ISP & Dependency Inversion',
            orderIndex: 2,
            xpReward: 60,
            contentMd: `### LSP, ISP & DIP
- **LSP**: Subtypes must be safely substitutable for their base types without surprising exceptions.
- **ISP**: Prefer small, client-specific interfaces over bloated "god interfaces".
- **DIP**: High-level modules depend on **abstractions**, not concrete implementations — inject dependencies via the constructor.`,
            quiz: [
              {
                question: 'What is the primary benefit of Dependency Injection (DIP)?',
                options: [
                  'Eliminates all memory usage',
                  'Decouples high-level policy from concrete tools, enabling easy mocking & swapping',
                  'Replaces databases with JSON files',
                ],
                correctIndex: 1,
                explanation: 'DIP lets you swap real gateways/repos with fakes or alternate providers seamlessly.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'topic-lld-uml',
    slug: 'uml-and-patterns',
    name: 'UML & Design Patterns',
    track: 'LLD',
    orderIndex: 3,
    description: 'Translate requirements into precise Class, Sequence, Activity, and State diagrams powered by GoF patterns.',
    modules: [
      {
        id: 'mod-uml-mastery',
        slug: 'uml-relationships',
        title: 'UML Diagrams & Cardinality',
        track: 'LLD',
        difficulty: 'EASY',
        estimatedMins: 25,
        orderIndex: 1,
        summary: 'Understand composition vs aggregation, dependency vs association, and when to draw sequence or state diagrams.',
        lessons: [
          {
            id: 'les-uml-arrows',
            slug: 'composition-aggregation-association',
            title: 'UML Relationships Explained',
            orderIndex: 1,
            xpReward: 60,
            contentMd: `### Mastering UML Arrows
- **Inheritance (\`--|>\`)**: "is-a" concrete base extension.
- **Implementation (\`..|>\`)**: fulfills an interface contract.
- **Composition (\`*-->\`)**: strong "owns-a" lifecycle (Floor owns Spots — deleting Lot deletes Floors).
- **Aggregation (\`o-->\`)**: weak "has-a" lifecycle (Department has Teachers — Teachers survive independently).
- **Dependency (\`..>\`)**: temporary "uses-a" parameter or factory creation.`,
            visualExample: {
              title: 'Lifecycle Ownership',
              caption: 'ParkingFloor cannot exist without ParkingLot (Composition).',
              mermaid: `classDiagram
  ParkingLot "1" *-- "*" ParkingFloor : composes
  ParkingLot "1" o-- "1" PricingStrategy : uses`,
            },
            quiz: [
              {
                question: 'If deleting a parent object should automatically destroy its children, use:',
                options: ['Aggregation', 'Composition', 'Dependency'],
                correctIndex: 1,
                explanation: 'Composition represents strong exclusive ownership where child lifecycle depends on parent.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'topic-lld-practice',
    slug: 'real-world-lld',
    name: 'Real-World LLD Systems',
    track: 'LLD',
    orderIndex: 4,
    description: 'Apply OOP, SOLID, UML, and Design Patterns to classic machine coding interviews.',
    modules: [
      {
        id: 'mod-lld-playbook',
        slug: 'machine-coding-playbook',
        title: 'LLD Interview Playbook',
        track: 'LLD',
        difficulty: 'HARD',
        estimatedMins: 30,
        orderIndex: 1,
        summary: 'Follow a repeatable 45-minute strategy from clarifying requirements to clean extensible code.',
        lessons: [
          {
            id: 'les-lld-steps',
            slug: 'step-by-step-lld',
            title: '45-Minute LLD Approach',
            orderIndex: 1,
            xpReward: 80,
            contentMd: `### The 45-Minute LLD Formula
1. **Minutes 0–5**: Clarify functional requirements, actors, and edge cases.
2. **Minutes 5–15**: Identify core nouns (entities), state enums, and relationships on the UML canvas.
3. **Minutes 15–20**: Spot changing axes (pricing, dispatch, channels) and attach Strategy/State/Observer interfaces.
4. **Minutes 20–40**: Implement clean modular code with validation & concurrency guards.
5. **Minutes 40–45**: Walk through unit tests & extensibility ("How would you add EV charging?").`,
            quiz: [
              {
                question: 'What is the best first step in an LLD interview?',
                options: [
                  'Start typing code immediately',
                  'Clarify scope, actors, and core functional requirements',
                  'Draw a Kubernetes cluster diagram',
                ],
                correctIndex: 1,
                explanation: 'Scoping requirements prevents over-engineering or missing critical invariants.',
              },
            ],
          },
        ],
      },
    ],
  },

  // ================= HLD TRACK =================
  {
    id: 'topic-hld-net',
    slug: 'networking-and-lb',
    name: 'Networking & Load Balancing',
    track: 'HLD',
    orderIndex: 1,
    description: 'DNS, CDN, HTTP/gRPC/WebSocket protocols, L4/L7 Load Balancers, and API Gateways.',
    modules: [
      {
        id: 'mod-net-core',
        slug: 'edge-and-routing',
        title: 'Edge, DNS, CDN & API Gateways',
        track: 'HLD',
        difficulty: 'EASY',
        estimatedMins: 25,
        orderIndex: 1,
        summary: 'Understand the exact hop-by-hop journey of a request from browser to backend fleet.',
        lessons: [
          {
            id: 'les-protocols',
            slug: 'rest-grpc-websocket',
            title: 'REST vs gRPC vs WebSocket',
            orderIndex: 1,
            xpReward: 50,
            contentMd: `### Choosing the Right Protocol
- **REST (HTTP/JSON)**: Great default for public APIs, caching, and browser compatibility.
- **gRPC (HTTP/2 + Protobuf)**: Low-overhead strongly typed RPC ideal for internal microservice-to-microservice communication.
- **WebSocket**: Persistent bi-directional TCP channel essential for chat, live maps, and collaborative editors.`,
            quiz: [
              {
                question: 'Which protocol best fits real-time two-way chat messaging?',
                options: ['REST polling every 10s', 'WebSocket', 'SMTP'],
                correctIndex: 1,
                explanation: 'WebSockets keep a full-duplex persistent channel open for instant push delivery.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'topic-hld-db',
    slug: 'databases-and-storage',
    name: 'Databases & Storage',
    track: 'HLD',
    orderIndex: 2,
    description: 'SQL vs NoSQL, indexing, replication, sharding, consistent hashing, and object storage.',
    modules: [
      {
        id: 'mod-db-scaling',
        slug: 'sql-nosql-sharding',
        title: 'SQL vs NoSQL & Partitioning',
        track: 'HLD',
        difficulty: 'MEDIUM',
        estimatedMins: 30,
        orderIndex: 1,
        summary: 'Make defensible storage choices backed by access patterns and consistency guarantees.',
        lessons: [
          {
            id: 'les-db-choice',
            slug: 'choosing-the-right-database',
            title: 'Choosing the Right Database',
            orderIndex: 1,
            xpReward: 60,
            contentMd: `### Match Engine to Access Pattern
- **PostgreSQL / MySQL**: Strong ACID transactions, joins, financial ledgers, ticket reservations.
- **Cassandra / DynamoDB**: Massive write scale, predictable key/partition lookups, multi-region availability.
- **Elasticsearch**: Full-text inverted-index search, facets, and fuzzy matching.
- **Object Storage (S3/GCS)**: Durable cheap blobs — videos, images, backups.`,
            quiz: [
              {
                question: 'Which database is typically strongest for double-entry financial payments?',
                options: ['Elasticsearch', 'PostgreSQL (ACID)', 'In-memory cache only'],
                correctIndex: 1,
                explanation: 'Financial systems require strict ACID guarantees and durable consistency.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'topic-hld-cache',
    slug: 'caching-and-messaging',
    name: 'Caching & Async Messaging',
    track: 'HLD',
    orderIndex: 3,
    description: 'Redis patterns, eviction policies, Kafka vs RabbitMQ, backpressure, and DLQs.',
    modules: [
      {
        id: 'mod-cache-msg',
        slug: 'redis-and-kafka',
        title: 'Caching Strategies & Event Streams',
        track: 'HLD',
        difficulty: 'MEDIUM',
        estimatedMins: 30,
        orderIndex: 1,
        summary: 'Cut tail latency and decouple heavy work using caches and durable queues.',
        lessons: [
          {
            id: 'les-caching-patterns',
            slug: 'cache-aside-stampede',
            title: 'Cache-Aside & Stampede Protection',
            orderIndex: 1,
            xpReward: 60,
            contentMd: `### Practical Caching Patterns
- **Cache-Aside**: App checks Redis first; on miss, reads DB and populates cache with TTL.
- **Write-Through**: App writes to cache & DB synchronously (higher write latency, fresher cache).
- **Stampede Protection**: Combine request coalescing, jittered TTLs, and circuit breakers so expiring hot keys do not crush the database.`,
            quiz: [
              {
                question: 'Adding random jitter to cache TTLs primarily prevents:',
                options: ['SQL injection', 'Mass simultaneous cache expiration (thundering herd)', 'DNS failure'],
                correctIndex: 1,
                explanation: 'Jitter spreads key expirations over time so the DB is not hit by all misses simultaneously.',
              },
            ],
          },
          {
            id: 'les-kafka-rabbit',
            slug: 'kafka-vs-rabbitmq',
            title: 'Kafka vs RabbitMQ',
            orderIndex: 2,
            xpReward: 60,
            contentMd: `### Streaming Log vs Message Broker
- **Kafka**: Append-only distributed commit log supporting high throughput, multiple independent consumer groups, and **event replay**.
- **RabbitMQ / SQS**: Smart broker routing individual task messages deleted after consumer ack; ideal for background job queues.`,
            quiz: [
              {
                question: 'Which broker excels when multiple services need to independently replay historical events?',
                options: ['Kafka', 'Simple in-memory array', 'DNS cache'],
                correctIndex: 0,
                explanation: 'Kafka retains immutable partitioned logs for configurable retention periods enabling replay.',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'topic-hld-dist',
    slug: 'distributed-systems-scale',
    name: 'Distributed Systems & Scalability',
    track: 'HLD',
    orderIndex: 4,
    description: 'CAP theorem, rate limiting, circuit breakers, observability, and trade-off analysis.',
    modules: [
      {
        id: 'mod-dist-resilience',
        slug: 'resilience-and-tradeoffs',
        title: 'Resilience, Fault Tolerance & Trade-offs',
        track: 'HLD',
        difficulty: 'HARD',
        estimatedMins: 35,
        orderIndex: 1,
        summary: 'Design systems that degrade gracefully instead of cascading into global outages.',
        lessons: [
          {
            id: 'les-cap-resilience',
            slug: 'cap-and-circuit-breakers',
            title: 'CAP Theorem & Circuit Breakers',
            orderIndex: 1,
            xpReward: 80,
            contentMd: `### Designing for Failure
In distributed networks, partitions happen. **CAP** tells us during a partition we choose between **Consistency (CP)** (e.g., ticket booking, payments) and **Availability (AP)** (e.g., social feeds, shopping cart reads).

Always pair remote dependencies with **timeouts, retries with jitter, rate limiters, circuit breakers, and monitoring/alerting**.`,
            quiz: [
              {
                question: 'Why are Circuit Breakers critical in microservice architectures?',
                options: [
                  'They encrypt database tables',
                  'They fail fast to prevent slow/broken dependencies from exhausting caller threads',
                  'They replace load balancers',
                ],
                correctIndex: 1,
                explanation: 'Failing fast protects upstream services from cascading timeouts and thread pool exhaustion.',
              },
            ],
          },
        ],
      },
    ],
  },
];
