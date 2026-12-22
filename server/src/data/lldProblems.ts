import { ProblemRecord, DiagramNode, DiagramEdge } from '../types.js';

function clsNode(
  id: string,
  label: string,
  x: number,
  y: number,
  umlKind: 'class' | 'interface' | 'abstract' | 'enum',
  attributes: string[],
  methods: string[],
  constructors: string[] = []
): DiagramNode {
  return {
    id,
    type: 'umlNode',
    position: { x, y },
    data: {
      label,
      umlKind,
      stereotype: umlKind === 'interface' ? '<<interface>>' : umlKind === 'abstract' ? '<<abstract>>' : umlKind === 'enum' ? '<<enum>>' : undefined,
      attributes,
      methods,
      constructors,
      color: umlKind === 'interface' ? '#8B5CF6' : umlKind === 'abstract' ? '#0EA5E9' : umlKind === 'enum' ? '#F59E0B' : '#3B82F6',
    },
  };
}

function umlEdge(
  id: string,
  source: string,
  target: string,
  relation: 'inheritance' | 'implementation' | 'composition' | 'aggregation' | 'association' | 'dependency',
  label?: string,
  sourceCardinality?: string,
  targetCardinality?: string
): DiagramEdge {
  return {
    id,
    source,
    target,
    type: 'umlEdge',
    label: label || relation,
    data: { relation, label: label || relation, sourceCardinality, targetCardinality, direction: 'uni' },
  };
}

const now = '2026-01-15T00:00:00.000Z';

interface LldSeedSpec {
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
  constraints: string[];
  entities: { name: string; responsibility: string; keyFields: string[] }[];
  relationships: string[];
  recommendedPatterns: string[];
  starterClassName: string;
  starterMethod: string;
  coreInterface: string;
  secondaryClass: string;
  strategyClass: string;
  enumName: string;
  starterEnumValues: string[];
  starterAttrs: string[];
  extraMethods: string[];
  testHints: string[];
}

function buildLldProblem(s: LldSeedSpec, idx: number): ProblemRecord {
  const nodes: DiagramNode[] = [
    clsNode('n1', s.starterClassName, 260, 20, 'class', s.starterAttrs, [s.starterMethod + '()', ...s.extraMethods.map((m) => m + '()')], [`${s.starterClassName}()`]),
    clsNode('n2', s.coreInterface, 680, 20, 'interface', [], [`execute(): boolean`, `validate(): boolean`]),
    clsNode('n3', s.strategyClass, 680, 280, 'class', ['- config: Map'], [`execute(): boolean`, `validate(): boolean`]),
    clsNode('n4', s.secondaryClass, 0, 280, 'class', ['- id: string', '- createdAt: Date'], ['getId(): string', 'getStatus(): ' + s.enumName]),
    clsNode('n5', s.enumName, 340, 320, 'enum', s.starterEnumValues, []),
  ];
  const edges: DiagramEdge[] = [
    umlEdge('e1', 'n1', 'n2', 'association', 'uses', '1', '1'),
    umlEdge('e2', 'n3', 'n2', 'implementation', 'implements'),
    umlEdge('e3', 'n1', 'n4', 'composition', 'manages', '1', '*'),
    umlEdge('e4', 'n4', 'n5', 'dependency', 'typed by'),
  ];

  const refNodes: DiagramNode[] = [
    ...nodes,
    clsNode('n6', `${s.starterClassName}Factory`, 260, -140, 'class', [], [`create(type: string): ${s.coreInterface}`]),
    clsNode('n7', `Observer`, 900, 120, 'interface', [], ['update(event: Event): void']),
  ];
  const refEdges: DiagramEdge[] = [
    ...edges,
    umlEdge('e5', 'n6', 'n2', 'dependency', 'creates'),
    umlEdge('e6', 'n1', 'n7', 'aggregation', 'notifies', '1', '*'),
  ];

  const starterCode = {
    typescript: `// ${s.title} — Low Level Design (TypeScript)
export enum ${s.enumName} {
${s.starterEnumValues.map((v) => `  ${v} = '${v}',`).join('\n')}
}

export interface ${s.coreInterface} {
  execute(context: Record<string, unknown>): boolean;
  validate(): boolean;
}

export class ${s.strategyClass} implements ${s.coreInterface} {
  execute(context: Record<string, unknown>): boolean {
    // TODO: Implement core strategy logic
    return Boolean(context);
  }

  validate(): boolean {
    return true;
  }
}

export class ${s.secondaryClass} {
  private readonly id: string;
  private status: ${s.enumName};

  constructor(id: string, status: ${s.enumName} = ${s.enumName}.${s.starterEnumValues[0]}) {
    this.id = id;
    this.status = status;
  }

  public getId(): string { return this.id; }
  public getStatus(): ${s.enumName} { return this.status; }
  public setStatus(status: ${s.enumName}): void { this.status = status; }
}

export class ${s.starterClassName} {
  private items: Map<string, ${s.secondaryClass}> = new Map();
  private strategy: ${s.coreInterface};

  constructor(strategy: ${s.coreInterface} = new ${s.strategyClass}()) {
    this.strategy = strategy;
  }

  public ${s.starterMethod}(item: ${s.secondaryClass}): boolean {
    // TODO: Enforce concurrency safety, validation & domain invariants
    if (!this.strategy.validate()) return false;
    this.items.set(item.getId(), item);
    return this.strategy.execute({ id: item.getId() });
  }
${s.extraMethods
  .map(
    (m) => `
  public ${m}(id: string): ${s.secondaryClass} | undefined {
    return this.items.get(id);
  }`
  )
  .join('\n')}
}
`,
    python: `# ${s.title} — Low Level Design (Python)
from abc import ABC, abstractmethod
from enum import Enum
from typing import Dict, Optional

class ${s.enumName}(Enum):
${s.starterEnumValues.map((v) => `    ${v} = "${v}"`).join('\n')}

class ${s.coreInterface}(ABC):
    @abstractmethod
    def execute(self, context: dict) -> bool:
        pass

    @abstractmethod
    def validate(self) -> bool:
        pass

class ${s.strategyClass}(${s.coreInterface}):
    def execute(self, context: dict) -> bool:
        # TODO: Implement core strategy logic
        return bool(context)

    def validate(self) -> bool:
        return True

class ${s.secondaryClass}:
    def __init__(self, entity_id: str, status: ${s.enumName} = ${s.enumName}.${s.starterEnumValues[0]}):
        self._id = entity_id
        self._status = status

    def get_id(self) -> str:
        return self._id

    def get_status(self) -> ${s.enumName}:
        return self._status

class ${s.starterClassName}:
    def __init__(self, strategy: Optional[${s.coreInterface}] = None):
        self._items: Dict[str, ${s.secondaryClass}] = {}
        self._strategy = strategy or ${s.strategyClass}()

    def ${s.starterMethod}(self, item: ${s.secondaryClass}) -> bool:
        if not self._strategy.validate():
            return False
        self._items[item.get_id()] = item
        return self._strategy.execute({"id": item.get_id()})
${s.extraMethods
  .map(
    (m) => `
    def ${m}(self, entity_id: str) -> Optional[${s.secondaryClass}]:
        return self._items.get(entity_id)`
  )
  .join('\n')}
`,
    java: `// ${s.title} — Low Level Design (Java)
import java.util.*;

enum ${s.enumName} {
    ${s.starterEnumValues.join(', ')}
}

interface ${s.coreInterface} {
    boolean execute(Map<String, Object> context);
    boolean validate();
}

class ${s.strategyClass} implements ${s.coreInterface} {
    @Override
    public boolean execute(Map<String, Object> context) {
        // TODO: Implement core strategy logic
        return context != null && !context.isEmpty();
    }

    @Override
    public boolean validate() {
        return true;
    }
}

class ${s.secondaryClass} {
    private final String id;
    private ${s.enumName} status;

    public ${s.secondaryClass}(String id, ${s.enumName} status) {
        this.id = id;
        this.status = status;
    }

    public String getId() { return id; }
    public ${s.enumName} getStatus() { return status; }
}

public class ${s.starterClassName} {
    private final Map<String, ${s.secondaryClass}> items = new HashMap<>();
    private final ${s.coreInterface} strategy;

    public ${s.starterClassName}(${s.coreInterface} strategy) {
        this.strategy = strategy;
    }

    public boolean ${s.starterMethod}(${s.secondaryClass} item) {
        if (!strategy.validate()) return false;
        items.put(item.getId(), item);
        return strategy.execute(Map.of("id", item.getId()));
    }
}
`,
    cpp: `// ${s.title} — Low Level Design (C++17)
#include <iostream>
#include <memory>
#include <string>
#include <unordered_map>

enum class ${s.enumName} {
    ${s.starterEnumValues.join(', ')}
};

class ${s.coreInterface} {
public:
    virtual ~${s.coreInterface}() = default;
    virtual bool execute(const std::string& contextId) = 0;
    virtual bool validate() const = 0;
};

class ${s.strategyClass} : public ${s.coreInterface} {
public:
    bool execute(const std::string& contextId) override {
        // TODO: Implement core strategy logic
        return !contextId.empty();
    }
    bool validate() const override { return true; }
};

class ${s.secondaryClass} {
private:
    std::string id_;
    ${s.enumName} status_;
public:
    ${s.secondaryClass}(std::string id, ${s.enumName} status)
        : id_(std::move(id)), status_(status) {}
    const std::string& getId() const { return id_; }
    ${s.enumName} getStatus() const { return status_; }
};

class ${s.starterClassName} {
private:
    std::unordered_map<std::string, std::shared_ptr<${s.secondaryClass}>> items_;
    std::shared_ptr<${s.coreInterface}> strategy_;
public:
    explicit ${s.starterClassName}(std::shared_ptr<${s.coreInterface}> strategy)
        : strategy_(std::move(strategy)) {}

    bool ${s.starterMethod}(const std::shared_ptr<${s.secondaryClass}>& item) {
        if (!strategy_->validate()) return false;
        items_[item->getId()] = item;
        return strategy_->execute(item->getId());
    }
};
`,
  };

  return {
    id: `lld-${s.slug}`,
    slug: s.slug,
    title: s.title,
    category: 'LLD',
    difficulty: s.difficulty,
    tags: s.tags,
    estimatedMins: s.estimatedMins,
    xpReward: s.xpReward,
    isDailyChallenge: Boolean(s.isDailyChallenge),
    statement: s.statement,
    clarificationQs: [
      'What concurrency guarantees are needed when multiple actors update the same resource simultaneously?',
      'Should rules (pricing, assignment, notifications, limits) be easily swappable at runtime without modifying core classes?',
      'What audit/history records must be retained after state transitions?',
      'Do we need to support multiple entity types or future extensions cleanly (Open/Closed Principle)?',
    ],
    functionalReqs: s.functionalReqs,
    nonFunctionalReqs: s.nonFunctionalReqs,
    constraints: s.constraints,
    entities: s.entities,
    relationships: s.relationships,
    starterDiagram: { nodes, edges },
    starterCode,
    testCases: [
      {
        id: `tc-${idx}-1`,
        name: 'Core orchestrator class defined',
        description: `Defines ${s.starterClassName} with encapsulated state.`,
        expectedSymbols: [s.starterClassName, s.starterMethod],
        inputSummary: `Instantiate ${s.starterClassName} and invoke ${s.starterMethod}`,
        expectedOutput: 'Core entity registered and operation returns true',
        points: 25,
      },
      {
        id: `tc-${idx}-2`,
        name: 'Abstraction / Interface segregation',
        description: `Extracts ${s.coreInterface} interface implemented by ${s.strategyClass}.`,
        expectedSymbols: [s.coreInterface, s.strategyClass],
        expectedPatterns: ['interface|ABC|virtual', 'implements|public\\s+' + s.coreInterface + '|\\(' + s.coreInterface + '\\)'],
        inputSummary: 'Inject strategy implementation via constructor (DIP)',
        expectedOutput: 'Strategy decoupled from orchestrator',
        points: 25,
      },
      {
        id: `tc-${idx}-3`,
        name: 'Domain entity & enum state modeling',
        description: `Models ${s.secondaryClass} with strongly typed ${s.enumName}.`,
        expectedSymbols: [s.secondaryClass, s.enumName],
        inputSummary: `Create ${s.secondaryClass} with initial ${s.enumName}`,
        expectedOutput: 'Valid state transitions enforced',
        points: 25,
      },
      {
        id: `tc-${idx}-4`,
        name: 'Validation & extensibility checks',
        description: s.testHints[0] || 'Handles invalid inputs and edge cases gracefully.',
        expectedSymbols: ['validate', 'private'],
        expectedPatterns: ['return\\s+(false|False)|throw|raise'],
        inputSummary: 'Pass invalid state or boundary input',
        expectedOutput: 'Safely rejected without corrupting state',
        points: 25,
      },
    ],
    referenceSolution: {
      summary: `Model ${s.title} around cohesive domain entities, explicit state enums, and pluggable interfaces (${s.recommendedPatterns.join(', ')}) injected into ${s.starterClassName}. Keep orchestration decoupled from concrete implementations for easy unit testing and future extension.`,
      diagram: { nodes: refNodes, edges: refEdges },
      keyDecisions: [
        `Use ${s.recommendedPatterns.join(' + ')} to avoid brittle conditionals and support OCP.`,
        `Encapsulate mutable collections as private fields inside ${s.starterClassName}.`,
        `Validate invariants before mutating state to preserve consistency under concurrent calls.`,
      ],
      complexityNotes: 'Core lookups and state transitions run in O(1) average time via hash maps; pluggable allocation/selection strategies may run in O(log N) with heaps or indexed sets.',
    },
    bottlenecks: [
      'Lock contention on a single global mutex when handling high-concurrency mutations.',
      'Tight coupling between pricing/dispatch logic and entity classes forcing edits on every new rule.',
    ],
    scalingStrategy: [
      'Partition locks per entity/floor/segment rather than locking the entire system.',
      'Persist state transitions as immutable events for auditability and easy recovery.',
    ],
    failureScenarios: [
      {
        scenario: 'Concurrent duplicate request for the same resource',
        impact: 'Double allocation, inconsistent state, or race condition.',
        mitigation: 'Use optimistic versioning / per-entity locks and idempotent request IDs.',
      },
      {
        scenario: 'External notification or payment callback fails',
        impact: 'User sees stale status or missing confirmation.',
        mitigation: 'Decouple side effects via Observer pattern and retry queue with DLQ.',
      },
    ],
    tradeoffs: [
      {
        decision: 'Strategy pattern vs simple switch-case',
        pros: 'Open for extension, independently testable policies.',
        cons: 'Slightly more classes and indirection for trivial rules.',
      },
      {
        decision: 'Fine-grained locks vs global lock',
        pros: 'Higher concurrent throughput across independent entities.',
        cons: 'Must enforce deterministic lock ordering to prevent deadlocks.',
      },
    ],
    evaluationRubric: [
      { criterion: 'Requirement Coverage', weight: 15, description: 'Addresses core functional requirements and edge cases.', keywords: ['validate', 'status', 'error'] },
      { criterion: 'Object Modelling & Relationships', weight: 20, description: 'Clean cohesive classes with accurate UML relationships and cardinality.', keywords: ['class', 'enum', 'id'] },
      { criterion: 'SOLID Principles & Encapsulation', weight: 20, description: 'Private fields, narrow interfaces, constructor injection, SRP/OCP.', keywords: ['private', 'interface', 'abstract', 'constructor'] },
      { criterion: 'Design Patterns', weight: 15, description: `Applies appropriate patterns (${s.recommendedPatterns.join(', ')}).`, keywords: ['strategy', 'factory', 'observer', 'state', 'command', 'builder'] },
      { criterion: 'Extensibility & Maintainability', weight: 15, description: 'Easy to add new types/policies without rewriting core orchestrator.', keywords: ['implements', 'extends', 'override', 'virtual'] },
      { criterion: 'Code Quality & Unit Tests', weight: 15, description: 'Readable code, boundary handling, and passing structural/unit checks.', keywords: ['return', 'test', 'map'] },
    ],
    recommendedPatterns: s.recommendedPatterns,
    createdAt: now,
    updatedAt: now,
  };
}

const LLD_SPECS: LldSeedSpec[] = [
  {
    slug: 'parking-lot',
    title: 'Parking Lot',
    difficulty: 'EASY',
    tags: ['OOP', 'Strategy', 'Factory', 'Concurrency'],
    estimatedMins: 40,
    xpReward: 150,
    isDailyChallenge: true,
    statement: 'Design an automated multi-floor Parking Lot system supporting multiple vehicle types (Motorcycle, Car, Truck), dynamic spot allocation, entry/exit gates, ticket issuance, and pluggable fee calculation.',
    functionalReqs: [
      'Support multiple parking floors and spot sizes (Compact, Regular, Large, EV).',
      'Assign the nearest available compatible spot when a vehicle enters.',
      'Issue a ParkingTicket at EntryGate and calculate fee at ExitGate.',
      'Support multiple payment modes (Card, Cash, UPI) and pricing strategies (Hourly, Flat, Surge).',
      'Track real-time availability per floor on DisplayBoard.',
    ],
    nonFunctionalReqs: [
      'Thread-safe spot assignment preventing double booking at simultaneous gates.',
      'O(1) or O(log N) spot lookup and release.',
      'Extensible to new vehicle types and pricing models without modifying core logic.',
    ],
    constraints: ['Up to 10 floors, 500 spots per floor', 'Multiple entry & exit panels operating concurrently'],
    entities: [
      { name: 'ParkingLot', responsibility: 'Top-level singleton coordinator owning floors and gates', keyFields: ['floors', 'gates', 'strategy'] },
      { name: 'ParkingSpot', responsibility: 'Represents a single typed spot and occupancy state', keyFields: ['id', 'spotType', 'isFree', 'vehicle'] },
      { name: 'Ticket', responsibility: 'Captures entry time, assigned spot, and payment status', keyFields: ['ticketId', 'entryTime', 'spotId'] },
      { name: 'PricingStrategy', responsibility: 'Pluggable fee calculation interface', keyFields: ['calculateFee(ticket)'] },
    ],
    relationships: ['ParkingLot composes ParkingFloor (1..*)', 'ParkingFloor composes ParkingSpot (1..*)', 'Ticket references ParkingSpot and Vehicle', 'PricingStrategy implemented by Hourly/Weekend strategies'],
    recommendedPatterns: ['Strategy', 'Factory', 'Singleton', 'Observer'],
    starterClassName: 'ParkingLot',
    starterMethod: 'parkVehicle',
    coreInterface: 'PricingStrategy',
    secondaryClass: 'ParkingTicket',
    strategyClass: 'HourlyPricingStrategy',
    enumName: 'VehicleType',
    starterEnumValues: ['MOTORCYCLE', 'CAR', 'TRUCK', 'EV'],
    starterAttrs: ['- floors: ParkingFloor[]', '- activeTickets: Map<string, ParkingTicket>', '- pricing: PricingStrategy'],
    extraMethods: ['unparkVehicle', 'getAvailableSpots'],
    testHints: ['Reject parking when lot has no compatible free spots.'],
  },
  {
    slug: 'elevator-system',
    title: 'Elevator System',
    difficulty: 'MEDIUM',
    tags: ['State', 'Strategy', 'Scheduling', 'Concurrency'],
    estimatedMins: 45,
    xpReward: 180,
    statement: 'Design a multi-elevator controller system for a commercial building that dispatches elevators efficiently, handles internal & external floor requests, tracks direction/state transitions, and supports maintenance/emergency modes.',
    functionalReqs: [
      'Support N elevators serving M floors with internal and external call panels.',
      'Accept UP/DOWN external requests and destination floor internal requests.',
      'Implement pluggable dispatch scheduling (LOOK, SCAN, NearestCar).',
      'Track elevator states: IDLE, MOVING_UP, MOVING_DOWN, DOOR_OPEN, MAINTENANCE.',
    ],
    nonFunctionalReqs: [
      'Minimize average passenger wait time and avoid starvation.',
      'Thread-safe request queue ingestion from multiple floor panels.',
      'Graceful fault handling for overloaded or maintenance-locked elevators.',
    ],
    constraints: ['Up to 50 floors, 12 elevators', 'Max cabin weight limit check'],
    entities: [
      { name: 'ElevatorController', responsibility: 'Dispatches incoming hall requests to optimal elevator', keyFields: ['elevators', 'strategy'] },
      { name: 'ElevatorCar', responsibility: 'Maintains floor, direction, door state, and stop queue', keyFields: ['id', 'currentFloor', 'state'] },
      { name: 'DispatchStrategy', responsibility: 'Selects best elevator for a given Request', keyFields: ['selectElevator()'] },
    ],
    relationships: ['ElevatorController aggregates ElevatorCar (1..*)', 'ElevatorController uses DispatchStrategy', 'ElevatorCar manages Request queue'],
    recommendedPatterns: ['State', 'Strategy', 'Command', 'Observer'],
    starterClassName: 'ElevatorController',
    starterMethod: 'dispatchRequest',
    coreInterface: 'DispatchStrategy',
    secondaryClass: 'ElevatorRequest',
    strategyClass: 'LookDispatchStrategy',
    enumName: 'ElevatorState',
    starterEnumValues: ['IDLE', 'MOVING_UP', 'MOVING_DOWN', 'MAINTENANCE'],
    starterAttrs: ['- elevators: ElevatorCar[]', '- pendingRequests: Queue', '- strategy: DispatchStrategy'],
    extraMethods: ['stepSimulation', 'getElevatorStatus'],
    testHints: ['Ignore or reassign requests away from MAINTENANCE elevators.'],
  },
  {
    slug: 'splitwise',
    title: 'Splitwise',
    difficulty: 'MEDIUM',
    tags: ['Strategy', 'Graph', 'Financial', 'OOP'],
    estimatedMins: 45,
    xpReward: 180,
    statement: 'Design an expense-sharing application (Splitwise) allowing users to form groups, add shared expenses split equally/exact/by percentage, track pairwise balances, and simplify debts to minimize total settlement transactions.',
    functionalReqs: [
      'Create users and groups with membership management.',
      'Record expenses with Equal, Exact, or Percentage split types.',
      'Maintain running net balance ledger between users.',
      'Provide a debt simplification algorithm minimizing cash transfers.',
    ],
    nonFunctionalReqs: [
      'Zero floating-point rounding drift (store integer minor units / cents).',
      'Validate that split sums always equal total expense amount.',
      'Extensible to new split rules (e.g., Shares).',
    ],
    constraints: ['Precision to 2 decimal places', 'Expenses may involve a subset of group members'],
    entities: [
      { name: 'ExpenseManager', responsibility: 'Orchestrates expense creation, validation, and balance sheet updates', keyFields: ['users', 'groups', 'balances'] },
      { name: 'SplitStrategy', responsibility: 'Validates and computes share per participant', keyFields: ['validate()', 'computeShares()'] },
      { name: 'Expense', responsibility: 'Immutable financial record of payer, participants, and splits', keyFields: ['id', 'amountCents', 'payerId'] },
    ],
    relationships: ['Group aggregates Users (*)', 'Expense composes Split (1..*)', 'ExpenseManager uses SplitStrategy'],
    recommendedPatterns: ['Strategy', 'Factory', 'Command'],
    starterClassName: 'ExpenseManager',
    starterMethod: 'addExpense',
    coreInterface: 'SplitStrategy',
    secondaryClass: 'Expense',
    strategyClass: 'EqualSplitStrategy',
    enumName: 'SplitType',
    starterEnumValues: ['EQUAL', 'EXACT', 'PERCENTAGE'],
    starterAttrs: ['- users: Map<string, User>', '- balances: BalanceSheet', '- strategy: SplitStrategy'],
    extraMethods: ['getBalance', 'simplifyDebts'],
    testHints: ['Reject percentage splits that do not sum to 100%.'],
  },
  {
    slug: 'bookmyshow',
    title: 'BookMyShow',
    difficulty: 'HARD',
    tags: ['Concurrency', 'State', 'Locking', 'OOP'],
    estimatedMins: 50,
    xpReward: 220,
    statement: 'Design an online movie ticket booking system handling cities, theatres, screens, showtimes, seat locking with TTL expiry, concurrent bookings, dynamic seat pricing, and payment confirmation.',
    functionalReqs: [
      'Browse movies by city, theatre, and showtime.',
      'Display real-time seat availability (Available, Temporarily Locked, Booked).',
      'Atomically lock selected seats during checkout with automatic TTL timeout.',
      'Confirm booking on payment success and release seats on failure/timeout.',
    ],
    nonFunctionalReqs: [
      'Strictly prevent double booking under high concurrency.',
      'Fast seat map reads while maintaining strong consistency on booking.',
      'Clean separation of locking, pricing, and payment providers.',
    ],
    constraints: ['Lock TTL defaults to 5-10 minutes', 'Block booking mixes of unavailable seats atomically'],
    entities: [
      { name: 'BookingService', responsibility: 'Coordinates seat locking, booking lifecycle, and confirmation', keyFields: ['seatLockProvider', 'bookings'] },
      { name: 'SeatLockProvider', responsibility: 'Manages TTL-bound atomic seat locks', keyFields: ['lockSeats()', 'unlockSeats()'] },
      { name: 'Booking', responsibility: 'Tracks user, show, seats, amount, and booking state', keyFields: ['id', 'showId', 'seatIds', 'status'] },
    ],
    relationships: ['Theatre composes Screen (1..*)', 'Screen composes Seat (1..*)', 'Show maps Seat to ShowSeat state'],
    recommendedPatterns: ['State', 'Strategy', 'Proxy', 'Observer'],
    starterClassName: 'BookingService',
    starterMethod: 'createBooking',
    coreInterface: 'SeatLockProvider',
    secondaryClass: 'Booking',
    strategyClass: 'InMemorySeatLockProvider',
    enumName: 'BookingStatus',
    starterEnumValues: ['CREATED', 'LOCKED', 'CONFIRMED', 'EXPIRED', 'CANCELLED'],
    starterAttrs: ['- bookings: Map<string, Booking>', '- lockProvider: SeatLockProvider'],
    extraMethods: ['confirmBooking', 'releaseExpiredLocks'],
    testHints: ['Fail atomically if any requested seat is already locked or booked.'],
  },
  {
    slug: 'food-delivery',
    title: 'Food Delivery',
    difficulty: 'MEDIUM',
    tags: ['Strategy', 'Observer', 'State', 'OOP'],
    estimatedMins: 45,
    xpReward: 180,
    statement: 'Design an online food delivery system (Swiggy/UberEats style) managing restaurants, menus, carts, orders, delivery partner matching, order status notifications, and dynamic delivery fees.',
    functionalReqs: [
      'Search restaurants, browse menus, and manage user cart items.',
      'Place orders and enforce valid order lifecycle transitions.',
      'Assign nearby available delivery partners via pluggable matching strategy.',
      'Notify customer and restaurant on every order state change.',
    ],
    nonFunctionalReqs: [
      'Decouple delivery assignment, pricing, and notification channels.',
      'Handle partner cancellation and reassignment gracefully.',
    ],
    constraints: ['One restaurant per active order cart', 'Supports surge & distance-based delivery pricing'],
    entities: [
      { name: 'OrderService', responsibility: 'Manages cart-to-order lifecycle and dispatches observers', keyFields: ['orders', 'deliveryMatcher'] },
      { name: 'DeliveryMatcher', responsibility: 'Assigns optimal courier based on proximity and rating', keyFields: ['assignPartner()'] },
      { name: 'Order', responsibility: 'Captures line items, restaurant, courier, and status', keyFields: ['id', 'items', 'status'] },
    ],
    relationships: ['Restaurant composes MenuItem (1..*)', 'Order aggregates OrderItem (1..*)', 'OrderService notifies Observers'],
    recommendedPatterns: ['Observer', 'State', 'Strategy', 'Factory'],
    starterClassName: 'OrderService',
    starterMethod: 'placeOrder',
    coreInterface: 'DeliveryMatcher',
    secondaryClass: 'FoodOrder',
    strategyClass: 'NearestCourierMatcher',
    enumName: 'OrderStatus',
    starterEnumValues: ['PLACED', 'PREPARING', 'PICKED_UP', 'DELIVERED', 'CANCELLED'],
    starterAttrs: ['- orders: Map<string, FoodOrder>', '- matcher: DeliveryMatcher', '- observers: OrderObserver[]'],
    extraMethods: ['updateOrderStatus', 'assignCourier'],
    testHints: ['Prevent illegal transitions like DELIVERED -> PREPARING.'],
  },
  {
    slug: 'library-management',
    title: 'Library Management',
    difficulty: 'EASY',
    tags: ['OOP', 'Catalog', 'Fine Strategy'],
    estimatedMins: 35,
    xpReward: 140,
    statement: 'Design a Library Management System supporting books, multiple physical copies (BookItems), member accounts, search catalog indexing, checkout/return limits, reservations, and overdue fine calculation.',
    functionalReqs: [
      'Distinguish Book metadata (ISBN) from physical borrowable BookItem copies.',
      'Support search by title, author, subject, and ISBN.',
      'Enforce max borrowed books per member and loan duration.',
      'Calculate overdue fines and notify members on reserved book availability.',
    ],
    nonFunctionalReqs: [
      'Clean separation of catalog indexing and circulation transactions.',
      'Extensible membership tiers and fine rules.',
    ],
    constraints: ['Max 5 concurrent active loans per standard member', '14-day default loan period'],
    entities: [
      { name: 'LibrarySystem', responsibility: 'Handles circulation, reservations, and catalog lookup', keyFields: ['catalog', 'loans', 'fineStrategy'] },
      { name: 'BookItem', responsibility: 'Physical barcode copy with borrow status and rack location', keyFields: ['barcode', 'isbn', 'status'] },
      { name: 'FineStrategy', responsibility: 'Computes overdue charges per member tier', keyFields: ['calculateFine(daysLate)'] },
    ],
    relationships: ['Book has many BookItems (1..*)', 'Member has many Loans (0..5)', 'LibrarySystem uses FineStrategy'],
    recommendedPatterns: ['Strategy', 'Observer', 'Facade'],
    starterClassName: 'LibrarySystem',
    starterMethod: 'checkoutBook',
    coreInterface: 'FineStrategy',
    secondaryClass: 'BookLoan',
    strategyClass: 'DailyFineStrategy',
    enumName: 'BookStatus',
    starterEnumValues: ['AVAILABLE', 'LOANED', 'RESERVED', 'LOST'],
    starterAttrs: ['- catalog: Catalog', '- loans: Map<string, BookLoan>', '- finePolicy: FineStrategy'],
    extraMethods: ['returnBook', 'searchCatalog'],
    testHints: ['Deny checkout if member reached borrowing limit.'],
  },
  {
    slug: 'chess-game',
    title: 'Chess Game',
    difficulty: 'HARD',
    tags: ['OOP', 'Polymorphism', 'Command', 'Undo'],
    estimatedMins: 55,
    xpReward: 240,
    statement: 'Design an object-oriented Chess Game supporting an 8x8 board, polymorphic piece move validation, turn management, check/checkmate detection, special moves (castling, en passant, promotion), and undo history.',
    functionalReqs: [
      'Represent an 8x8 Board with Cells and colored Pieces (King, Queen, Rook, Bishop, Knight, Pawn).',
      'Validate legal moves per piece type including path blocking and self-check prevention.',
      'Track turn order, move history (with undo support), and game end states.',
    ],
    nonFunctionalReqs: [
      'Clean polymorphism — avoid giant switch statements for piece movement rules.',
      'Decouple game rules engine from UI/rendering layer.',
    ],
    constraints: ['Standard FIDE 8x8 rules', 'Must support deterministic replay from move list'],
    entities: [
      { name: 'ChessGame', responsibility: 'Turn controller, checkmate verifier, and move history stack', keyFields: ['board', 'players', 'moves', 'status'] },
      { name: 'Piece', responsibility: 'Abstract base class defining color and canMove contract', keyFields: ['color', 'position'] },
      { name: 'Move', responsibility: 'Command encapsulating start, end, captured piece, and undo', keyFields: ['from', 'to', 'capturedPiece'] },
    ],
    relationships: ['Board composes 64 Cells', 'Piece inherited by King/Queen/Rook/Bishop/Knight/Pawn', 'ChessGame executes Move commands'],
    recommendedPatterns: ['Command', 'Strategy', 'Factory', 'State'],
    starterClassName: 'ChessGame',
    starterMethod: 'makeMove',
    coreInterface: 'MoveValidator',
    secondaryClass: 'ChessMove',
    strategyClass: 'StandardMoveValidator',
    enumName: 'GameStatus',
    starterEnumValues: ['ACTIVE', 'CHECK', 'CHECKMATE', 'STALEMATE', 'DRAW'],
    starterAttrs: ['- board: Board', '- history: ChessMove[]', '- status: GameStatus'],
    extraMethods: ['undoMove', 'isKingInCheck'],
    testHints: ['Reject moves that leave the current player king in check.'],
  },
  {
    slug: 'atm-machine',
    title: 'ATM Machine',
    difficulty: 'MEDIUM',
    tags: ['State', 'Chain of Responsibility', 'OOP'],
    estimatedMins: 40,
    xpReward: 170,
    statement: 'Design an ATM Machine software controller supporting card insertion, PIN verification, balance inquiry, cash withdrawal using note denomination dispensing, deposit, and strict state transitions.',
    functionalReqs: [
      'Enforce valid ATM state sequence: Idle -> CardInserted -> Authenticated -> Transaction -> Dispensing.',
      'Dispense cash using largest-available denominations (e.g., 2000, 500, 100).',
      'Communicate with BankService abstraction for PIN validation and account debits.',
      'Eject card cleanly on cancel, error, or completed session.',
    ],
    nonFunctionalReqs: [
      'Atomic cash dispense + ledger debit handling (rollback if insufficient notes).',
      'No hardcoded bank coupling; pluggable authentication/network adapter.',
    ],
    constraints: ['Finite physical note inventory inside ATM cassette', 'Max 3 failed PIN attempts before lock'],
    entities: [
      { name: 'ATMMachine', responsibility: 'Context holding current ATMState, cash inventory, and card session', keyFields: ['state', 'cashCassette', 'bankAdapter'] },
      { name: 'ATMState', responsibility: 'State interface handling allowed actions per step', keyFields: ['insertCard()', 'enterPin()', 'withdraw()'] },
      { name: 'CashDispenser', responsibility: 'Chain of Responsibility breaking withdrawal into denominations', keyFields: ['nextHandler', 'dispense()'] },
    ],
    relationships: ['ATMMachine delegates to active ATMState', 'CashDispenser links denomination handlers in a chain'],
    recommendedPatterns: ['State', 'Chain of Responsibility', 'Adapter'],
    starterClassName: 'ATMMachine',
    starterMethod: 'withdrawCash',
    coreInterface: 'CashDispenser',
    secondaryClass: 'ATMTransaction',
    strategyClass: 'DenominationChainDispenser',
    enumName: 'ATMStateType',
    starterEnumValues: ['IDLE', 'CARD_INSERTED', 'AUTHENTICATED', 'DISPENSING', 'OUT_OF_SERVICE'],
    starterAttrs: ['- currentState: ATMStateType', '- cashInventory: Map<number, number>', '- dispenser: CashDispenser'],
    extraMethods: ['authenticatePin', 'ejectCard'],
    testHints: ['Reject withdrawals that cannot be fulfilled by available note denominations.'],
  },
  {
    slug: 'hotel-booking',
    title: 'Hotel Booking',
    difficulty: 'MEDIUM',
    tags: ['OOP', 'Date Ranges', 'Pricing', 'Concurrency'],
    estimatedMins: 45,
    xpReward: 180,
    statement: 'Design a Hotel Room Booking System managing hotels, room types, inventory calendars, date-range reservations, seasonal pricing, housekeeping states, and cancellation/refund policies.',
    functionalReqs: [
      'Search available rooms across check-in/check-out date intervals.',
      'Prevent overlapping confirmed reservations for the same room.',
      'Apply dynamic pricing (weekend, seasonal, loyalty discounts).',
      'Handle check-in, check-out, room housekeeping status, and refunds.',
    ],
    nonFunctionalReqs: [
      'Thread-safe booking creation against overlapping date requests.',
      'Flexible cancellation policy interface.',
    ],
    constraints: ['Check-in date strictly before check-out date', 'Support multiple room tiers (Standard, Deluxe, Suite)'],
    entities: [
      { name: 'ReservationService', responsibility: 'Validates date overlaps, prices stay, and persists bookings', keyFields: ['rooms', 'reservations', 'pricingPolicy'] },
      { name: 'Room', responsibility: 'Physical room unit with tier, rate, and operational status', keyFields: ['roomNo', 'tier', 'status'] },
      { name: 'PricingPolicy', responsibility: 'Calculates total stay cost including taxes and discounts', keyFields: ['calculate()'] },
    ],
    relationships: ['Hotel composes Room (1..*)', 'Reservation links Guest and Room with DateRange'],
    recommendedPatterns: ['Strategy', 'State', 'Decorator', 'Factory'],
    starterClassName: 'ReservationService',
    starterMethod: 'reserveRoom',
    coreInterface: 'CancellationPolicy',
    secondaryClass: 'RoomReservation',
    strategyClass: 'FlexibleCancellationPolicy',
    enumName: 'ReservationStatus',
    starterEnumValues: ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED'],
    starterAttrs: ['- reservations: Map<string, RoomReservation>', '- policy: CancellationPolicy'],
    extraMethods: ['cancelReservation', 'checkAvailability'],
    testHints: ['Detect and reject overlapping date ranges on the same room.'],
  },
  {
    slug: 'ride-sharing',
    title: 'Ride Sharing',
    difficulty: 'HARD',
    tags: ['Strategy', 'Observer', 'State', 'Geo'],
    estimatedMins: 50,
    xpReward: 220,
    statement: 'Design the LLD for a Ride Sharing platform (Uber/Lyft) handling riders, drivers, location updates, ride matching strategies, dynamic surge pricing, trip lifecycle state transitions, and ratings.',
    functionalReqs: [
      'Register riders and drivers with vehicle tier (Go, Premier, XL).',
      'Match ride requests to eligible nearby drivers.',
      'Compute dynamic fare using distance, duration, and surge multiplier.',
      'Track trip lifecycle: Requested -> Matched -> Arriving -> InProgress -> Completed.',
    ],
    nonFunctionalReqs: [
      'Pluggable matching & pricing strategies without coupling to TripService.',
      'Real-time status notification hooks for rider and driver apps.',
    ],
    constraints: ['Only one active trip per driver at a time', 'Graceful driver decline/re-match flow'],
    entities: [
      { name: 'TripManager', responsibility: 'Coordinates matching, fare calculation, and trip state machine', keyFields: ['trips', 'matcher', 'fareStrategy'] },
      { name: 'Driver', responsibility: 'Tracks live location, vehicle tier, availability, and rating', keyFields: ['id', 'location', 'available'] },
      { name: 'FareStrategy', responsibility: 'Computes estimated and final trip fare', keyFields: ['calculateFare(trip)'] },
    ],
    relationships: ['Trip links Rider and Driver', 'TripManager delegates to DriverMatcher and FareStrategy'],
    recommendedPatterns: ['Strategy', 'State', 'Observer', 'Factory'],
    starterClassName: 'TripManager',
    starterMethod: 'requestRide',
    coreInterface: 'FareStrategy',
    secondaryClass: 'Trip',
    strategyClass: 'SurgeFareStrategy',
    enumName: 'TripStatus',
    starterEnumValues: ['REQUESTED', 'MATCHED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
    starterAttrs: ['- trips: Map<string, Trip>', '- fareStrategy: FareStrategy', '- availableDrivers: Map<string, Driver>'],
    extraMethods: ['completeTrip', 'cancelTrip'],
    testHints: ['Do not double-assign an already busy driver.'],
  },
  {
    slug: 'inventory-management',
    title: 'Inventory Management',
    difficulty: 'MEDIUM',
    tags: ['Concurrency', 'Warehouse', 'Observer'],
    estimatedMins: 40,
    xpReward: 170,
    statement: 'Design a multi-warehouse Inventory Management System supporting SKU stock tracking, reservation locks during checkout, replenishment triggers, low-stock alerts, and audit ledger entries.',
    functionalReqs: [
      'Track SKU stock across multiple warehouses with available vs reserved counts.',
      'Reserve inventory atomically with expiry release if order fails.',
      'Commit deduction on fulfillment and record immutable stock audit log.',
      'Emit low-stock alerts when quantity crosses reorder threshold.',
    ],
    nonFunctionalReqs: [
      'Prevent overselling under concurrent checkout bursts.',
      'Support pluggable warehouse selection strategies (nearest, highest stock).',
    ],
    constraints: ['Stock counts must never go negative', 'Batch imports supported'],
    entities: [
      { name: 'InventoryService', responsibility: 'Coordinates SKU reservations, commits, and alerts', keyFields: ['warehouses', 'reservations', 'alertObservers'] },
      { name: 'StockItem', responsibility: 'Tracks onHand, reserved, and reorderThreshold for a SKU', keyFields: ['sku', 'onHand', 'reserved'] },
      { name: 'AllocationStrategy', responsibility: 'Chooses warehouse(s) to fulfill an order', keyFields: ['selectWarehouse()'] },
    ],
    relationships: ['Warehouse composes StockItem (1..*)', 'InventoryService notifies ReorderObservers'],
    recommendedPatterns: ['Observer', 'Strategy', 'Command'],
    starterClassName: 'InventoryService',
    starterMethod: 'reserveStock',
    coreInterface: 'AllocationStrategy',
    secondaryClass: 'StockReservation',
    strategyClass: 'HighestStockAllocationStrategy',
    enumName: 'ReservationState',
    starterEnumValues: ['RESERVED', 'COMMITTED', 'RELEASED', 'EXPIRED'],
    starterAttrs: ['- stock: Map<string, number>', '- reservations: Map<string, StockReservation>', '- allocator: AllocationStrategy'],
    extraMethods: ['commitReservation', 'releaseReservation'],
    testHints: ['Prevent reserving more units than available on-hand minus already reserved.'],
  },
  {
    slug: 'notification-system-lld',
    title: 'Notification System',
    difficulty: 'EASY',
    tags: ['Observer', 'Factory', 'Decorator', 'DIP'],
    estimatedMins: 35,
    xpReward: 150,
    statement: 'Design an extensible Notification System supporting multiple delivery channels (Email, SMS, Push, Slack), templating, retry policies, user preference filtering, and priority routing.',
    functionalReqs: [
      'Send notifications across pluggable channels without modifying sender service.',
      'Respect per-user opt-in preferences and quiet hours.',
      'Wrap delivery with retry, rate-limit, and logging decorators.',
      'Support message templating and priority levels (LOW, NORMAL, CRITICAL).',
    ],
    nonFunctionalReqs: [
      'Adding a new channel (e.g., WhatsApp) requires zero changes to NotificationDispatcher.',
      'Track delivery status and error reason per attempt.',
    ],
    constraints: ['Max 3 retries with backoff on transient errors'],
    entities: [
      { name: 'NotificationDispatcher', responsibility: 'Routes notifications to enabled channel adapters', keyFields: ['channels', 'preferences'] },
      { name: 'NotificationChannel', responsibility: 'Uniform interface implemented by Email/SMS/Push/Slack', keyFields: ['send(notification)'] },
      { name: 'Notification', responsibility: 'Value object holding recipient, title, body, priority', keyFields: ['id', 'recipient', 'priority'] },
    ],
    relationships: ['NotificationDispatcher aggregates NotificationChannel (1..*)', 'RetryDecorator wraps NotificationChannel'],
    recommendedPatterns: ['Strategy', 'Decorator', 'Factory', 'Observer'],
    starterClassName: 'NotificationDispatcher',
    starterMethod: 'sendNotification',
    coreInterface: 'NotificationChannel',
    secondaryClass: 'NotificationMessage',
    strategyClass: 'EmailChannel',
    enumName: 'NotificationChannelType',
    starterEnumValues: ['EMAIL', 'SMS', 'PUSH', 'SLACK'],
    starterAttrs: ['- channels: Map<NotificationChannelType, NotificationChannel>'],
    extraMethods: ['registerChannel', 'getDeliveryHistory'],
    testHints: ['Skip channels the recipient has opted out of.'],
  },
  {
    slug: 'logging-framework',
    title: 'Logging Framework',
    difficulty: 'EASY',
    tags: ['Singleton', 'Chain of Responsibility', 'Strategy'],
    estimatedMins: 35,
    xpReward: 150,
    statement: 'Design a flexible, thread-safe Logging Framework (Log4j/Winston inspired) supporting log levels (DEBUG, INFO, WARN, ERROR, FATAL), multiple output appenders (Console, File, Remote), and configurable formatters (Plain, JSON).',
    functionalReqs: [
      'Filter messages below the configured minimum log level.',
      'Support multiple simultaneous appenders/sinks per logger.',
      'Support pluggable log formatters (JSON, PlainText, Structured).',
      'Provide thread-safe writes and optional async buffered flushing.',
    ],
    nonFunctionalReqs: [
      'Minimal overhead when a log level is disabled.',
      'Strict adherence to SRP and Open/Closed Principle.',
    ],
    constraints: ['Ordered severity levels DEBUG < INFO < WARN < ERROR < FATAL'],
    entities: [
      { name: 'Logger', responsibility: 'Singleton entry point dispatching filtered LogEvents', keyFields: ['minLevel', 'appenders', 'formatter'] },
      { name: 'LogAppender', responsibility: 'Output destination interface (Console, File, DB)', keyFields: ['append(formatted)'] },
      { name: 'LogFormatter', responsibility: 'Transforms LogEvent into string payload', keyFields: ['format(event)'] },
    ],
    relationships: ['Logger aggregates LogAppender (1..*)', 'Logger delegates formatting to LogFormatter'],
    recommendedPatterns: ['Singleton', 'Chain of Responsibility', 'Strategy', 'Observer'],
    starterClassName: 'Logger',
    starterMethod: 'log',
    coreInterface: 'LogAppender',
    secondaryClass: 'LogEvent',
    strategyClass: 'ConsoleAppender',
    enumName: 'LogLevel',
    starterEnumValues: ['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL'],
    starterAttrs: ['- minLevel: LogLevel', '- appenders: LogAppender[]', '- formatter: LogFormatter'],
    extraMethods: ['addAppender', 'setLevel'],
    testHints: ['Ensure DEBUG logs are suppressed when minLevel is set to WARN.'],
  },
  {
    slug: 'payment-system-lld',
    title: 'Payment System',
    difficulty: 'HARD',
    tags: ['Idempotency', 'State', 'Strategy', 'Adapter'],
    estimatedMins: 50,
    xpReward: 220,
    statement: 'Design an extensible Payment Processing System supporting Cards, UPI, Wallets, and NetBanking via gateway adapters, idempotency keys to avoid double charges, double-entry ledger recording, and refunds.',
    functionalReqs: [
      'Accept payment requests with mandatory idempotency keys.',
      'Adapt multiple external PSP gateways behind a uniform PaymentGateway interface.',
      'Maintain explicit payment states and balanced ledger debit/credit entries.',
      'Support full and partial refunds.',
    ],
    nonFunctionalReqs: [
      'Zero duplicate charges on retried requests with the same idempotency key.',
      'Never store raw sensitive card numbers (tokenized reference only).',
    ],
    constraints: ['Use integer minor units for money', 'Audit every state transition'],
    entities: [
      { name: 'PaymentProcessor', responsibility: 'Enforces idempotency, state transitions, and ledger writes', keyFields: ['gateways', 'transactions', 'ledger'] },
      { name: 'PaymentGateway', responsibility: 'Adapter interface wrapping Stripe/Razorpay/Adyen', keyFields: ['charge()', 'refund()'] },
      { name: 'PaymentTransaction', responsibility: 'Tracks amount, currency, idempotencyKey, and status', keyFields: ['id', 'amountCents', 'status'] },
    ],
    relationships: ['PaymentProcessor delegates to PaymentGateway adapters', 'PaymentTransaction generates LedgerEntry records'],
    recommendedPatterns: ['Adapter', 'Strategy', 'State', 'Facade'],
    starterClassName: 'PaymentProcessor',
    starterMethod: 'processPayment',
    coreInterface: 'PaymentGateway',
    secondaryClass: 'PaymentTransaction',
    strategyClass: 'StripeGatewayAdapter',
    enumName: 'PaymentStatus',
    starterEnumValues: ['INITIATED', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED'],
    starterAttrs: ['- transactions: Map<string, PaymentTransaction>', '- gateway: PaymentGateway'],
    extraMethods: ['refundPayment', 'getTransaction'],
    testHints: ['Return cached transaction result on duplicate idempotencyKey without charging twice.'],
  },
  {
    slug: 'vending-machine',
    title: 'Vending Machine',
    difficulty: 'EASY',
    tags: ['State', 'OOP', 'Inventory'],
    estimatedMins: 35,
    xpReward: 140,
    statement: 'Design a Vending Machine controller using clean State Pattern modeling for accepting coins/notes, selecting products, validating stock & balance, dispensing items, returning exact change, and handling cancellations.',
    functionalReqs: [
      'Support states: Idle, HasMoney, ProductSelected, Dispensing, OutOfStock.',
      'Accept multiple coin/note denominations and track running session balance.',
      'Dispense selected product and return exact change if balance exceeds price.',
      'Support full refund on cancel.',
    ],
    nonFunctionalReqs: [
      'Eliminate nested if/else state checks by encapsulating behavior per state class.',
      'Handle insufficient funds or unavailable change safely.',
    ],
    constraints: ['Finite item shelf counts and coin change reserve'],
    entities: [
      { name: 'VendingMachine', responsibility: 'Context holding inventory, balance, and active MachineState', keyFields: ['state', 'inventory', 'balance'] },
      { name: 'MachineState', responsibility: 'Interface defining state-specific operations', keyFields: ['insertCoin()', 'selectItem()', 'dispense()', 'cancel()'] },
      { name: 'ProductSlot', responsibility: 'Represents shelf code, price, and remaining quantity', keyFields: ['code', 'price', 'quantity'] },
    ],
    relationships: ['VendingMachine delegates transitions to MachineState implementations', 'VendingMachine composes ProductSlot (1..*)'],
    recommendedPatterns: ['State', 'Strategy', 'Command'],
    starterClassName: 'VendingMachine',
    starterMethod: 'dispenseProduct',
    coreInterface: 'MachineState',
    secondaryClass: 'ProductSlot',
    strategyClass: 'IdleState',
    enumName: 'MachineStateName',
    starterEnumValues: ['IDLE', 'HAS_MONEY', 'DISPENSING', 'OUT_OF_STOCK'],
    starterAttrs: ['- inventory: Map<string, ProductSlot>', '- balanceCents: number', '- state: MachineState'],
    extraMethods: ['insertMoney', 'cancelAndRefund'],
    testHints: ['Reject dispense requests when inserted balance is below item price.'],
  },
];

export const LLD_PROBLEMS: ProblemRecord[] = LLD_SPECS.map((s, i) => buildLldProblem(s, i + 1));
