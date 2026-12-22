import { DesignPatternRecord, DiagramNode, DiagramEdge } from '../types.js';

function pNode(id: string, label: string, x: number, y: number, umlKind: 'class' | 'interface' | 'abstract', attrs: string[], methods: string[]): DiagramNode {
  return {
    id,
    type: 'umlNode',
    position: { x, y },
    data: {
      label,
      umlKind,
      stereotype: umlKind === 'interface' ? '<<interface>>' : umlKind === 'abstract' ? '<<abstract>>' : undefined,
      attributes: attrs,
      methods,
      color: umlKind === 'interface' ? '#8B5CF6' : umlKind === 'abstract' ? '#0EA5E9' : '#3B82F6',
    },
  };
}

function pEdge(id: string, source: string, target: string, relation: 'inheritance' | 'implementation' | 'composition' | 'aggregation' | 'association' | 'dependency', label: string): DiagramEdge {
  return { id, source, target, type: 'umlEdge', label, data: { relation, label } };
}

interface PatternSpec {
  slug: string;
  name: string;
  category: 'Creational' | 'Structural' | 'Behavioral';
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  summary: string;
  problemSolved: string;
  realWorldEx: string;
  whenToUse: string[];
  whenNotToUse: string[];
  umlMermaid: string;
  diagram: { nodes: DiagramNode[]; edges: DiagramEdge[] };
  keySymbol: string;
  tsCode: string;
  pyCode: string;
  javaCode: string;
  cppCode: string;
  exercisePrompt: string;
  exerciseHints: string[];
}

const PATTERN_SPECS: PatternSpec[] = [
  {
    slug: 'singleton',
    name: 'Singleton',
    category: 'Creational',
    difficulty: 'EASY',
    summary: 'Ensures a class has only one instance and provides a global point of access to it.',
    problemSolved: 'Prevents conflicting duplicate managers (e.g., configuration registry, connection pool, logger) from wasting resources or diverging in state.',
    realWorldEx: 'Database connection pool manager, application logger, or feature flag config cache.',
    whenToUse: ['Exactly one shared instance is genuinely required', 'Controlled lazy initialization of expensive resources'],
    whenNotToUse: ['When hidden global state hurts unit testability', 'Prefer Dependency Injection containers when possible'],
    umlMermaid: `classDiagram
  class Singleton {
    -static instance: Singleton
    -Singleton()
    +static getInstance() Singleton
  }`,
    diagram: {
      nodes: [pNode('s1', 'ConfigManager', 260, 80, 'class', ['- static instance: ConfigManager', '- settings: Map'], ['- ConfigManager()', '+ static getInstance(): ConfigManager', '+ get(key: string): string'])],
      edges: [],
    },
    keySymbol: 'getInstance',
    tsCode: `export class ConfigManager {
  private static instance: ConfigManager | null = null;
  private settings = new Map<string, string>();
  private constructor() {}

  public static getInstance(): ConfigManager {
    if (!ConfigManager.instance) ConfigManager.instance = new ConfigManager();
    return ConfigManager.instance;
  }

  public set(key: string, value: string): void { this.settings.set(key, value); }
  public get(key: string): string | undefined { return this.settings.get(key); }
}`,
    pyCode: `class ConfigManager:
    _instance = None
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._settings = {}
        return cls._instance

    @classmethod
    def get_instance(cls):
        return cls()`,
    javaCode: `public final class ConfigManager {
    private static volatile ConfigManager instance;
    private ConfigManager() {}
    public static ConfigManager getInstance() {
        if (instance == null) {
            synchronized (ConfigManager.class) {
                if (instance == null) instance = new ConfigManager();
            }
        }
        return instance;
    }
}`,
    cppCode: `class ConfigManager {
private:
    ConfigManager() = default;
public:
    ConfigManager(const ConfigManager&) = delete;
    static ConfigManager& getInstance() {
        static ConfigManager instance;
        return instance;
    }
};`,
    exercisePrompt: 'Implement a thread-safe LoggerRegistry singleton storing log level and sink configuration.',
    exerciseHints: ['Make the constructor private', 'Use double-checked locking (Java) or Meyers singleton (C++)'],
  },
  {
    slug: 'factory',
    name: 'Factory Method',
    category: 'Creational',
    difficulty: 'EASY',
    summary: 'Delegates object creation to a factory interface/method so callers depend only on abstractions.',
    problemSolved: 'Removes sprawling `new ConcreteClass()` conditionals scattered across business logic whenever a new product variant is added.',
    realWorldEx: 'Payment gateway selector (Stripe/PayPal/Razorpay) or Notification sender factory (Email/SMS/Push).',
    whenToUse: ['Object type is decided at runtime', 'You want callers decoupled from concrete constructors'],
    whenNotToUse: ['When only one concrete class ever exists and construction is trivial'],
    umlMermaid: `classDiagram
  class Creator { +create() Product }
  class Product { <<interface>> +send() }
  Creator ..> Product
  ConcreteProduct ..|> Product`,
    diagram: {
      nodes: [
        pNode('f1', 'NotificationFactory', 80, 100, 'class', [], ['+ create(type): Notifier']),
        pNode('f2', 'Notifier', 380, 40, 'interface', [], ['+ send(msg): boolean']),
        pNode('f3', 'EmailNotifier', 380, 220, 'class', [], ['+ send(msg): boolean']),
      ],
      edges: [pEdge('fe1', 'f1', 'f2', 'dependency', 'creates'), pEdge('fe2', 'f3', 'f2', 'implementation', 'implements')],
    },
    keySymbol: 'Factory',
    tsCode: `interface Notifier { send(msg: string): void; }
class EmailNotifier implements Notifier { send(msg: string) { console.log('[EMAIL]', msg); } }
class SmsNotifier implements Notifier { send(msg: string) { console.log('[SMS]', msg); } }

export class NotificationFactory {
  static create(channel: 'email' | 'sms'): Notifier {
    if (channel === 'email') return new EmailNotifier();
    return new SmsNotifier();
  }
}`,
    pyCode: `class Notifier:
    def send(self, msg: str): raise NotImplementedError

class EmailNotifier(Notifier):
    def send(self, msg: str): print(f"[EMAIL] {msg}")

class NotificationFactory:
    @staticmethod
    def create(channel: str) -> Notifier:
        if channel == "email": return EmailNotifier()
        raise ValueError(f"Unknown channel: {channel}")`,
    javaCode: `interface Notifier { void send(String msg); }
class EmailNotifier implements Notifier { public void send(String msg) {} }
class NotificationFactory {
    public static Notifier create(String type) {
        if ("email".equalsIgnoreCase(type)) return new EmailNotifier();
        throw new IllegalArgumentException("Unknown type");
    }
}`,
    cppCode: `struct Notifier { virtual ~Notifier() = default; virtual void send(const std::string&) = 0; };
struct EmailNotifier : Notifier { void send(const std::string&) override {} };
class NotificationFactory {
public:
    static std::unique_ptr<Notifier> create(const std::string& type) {
        return std::make_unique<EmailNotifier>();
    }
};`,
    exercisePrompt: 'Create a VehicleFactory producing Car, Motorcycle, and Truck instances implementing Vehicle.',
    exerciseHints: ['Depend on Vehicle interface in calling code', 'Throw descriptive error on unsupported type'],
  },
  {
    slug: 'abstract-factory',
    name: 'Abstract Factory',
    category: 'Creational',
    difficulty: 'MEDIUM',
    summary: 'Creates families of related or dependent objects without specifying their concrete classes.',
    problemSolved: 'Guarantees products from the same family (e.g., AWS S3 + SQS, or Dark UI Button + Modal) are always paired consistently.',
    realWorldEx: 'Multi-cloud SDK abstraction (AWSFactory vs GCPFactory) or cross-platform UI toolkit.',
    whenToUse: ['System must support multiple interchangeable product families', 'Enforce compatibility across paired components'],
    whenNotToUse: ['Adding new product kinds frequently requires changing the factory interface'],
    umlMermaid: `classDiagram
  class CloudFactory { <<interface>> +createStorage() +createQueue() }
  AWSFactory ..|> CloudFactory
  GCPFactory ..|> CloudFactory`,
    diagram: {
      nodes: [
        pNode('af1', 'CloudFactory', 220, 40, 'interface', [], ['+ createStorage(): Storage', '+ createQueue(): Queue']),
        pNode('af2', 'AWSFactory', 80, 220, 'class', [], ['+ createStorage()', '+ createQueue()']),
        pNode('af3', 'GCPFactory', 380, 220, 'class', [], ['+ createStorage()', '+ createQueue()']),
      ],
      edges: [pEdge('afe1', 'af2', 'af1', 'implementation', 'implements'), pEdge('afe2', 'af3', 'af1', 'implementation', 'implements')],
    },
    keySymbol: 'AbstractFactory',
    tsCode: `interface Storage { put(k: string, v: string): void; }
interface Queue { publish(msg: string): void; }
export interface CloudAbstractFactory { createStorage(): Storage; createQueue(): Queue; }
export class AWSFactory implements CloudAbstractFactory {
  createStorage(): Storage { return { put: () => {} }; }
  createQueue(): Queue { return { publish: () => {} }; }
}`,
    pyCode: `from abc import ABC, abstractmethod
class CloudAbstractFactory(ABC):
    @abstractmethod
    def create_storage(self): pass
    @abstractmethod
    def create_queue(self): pass`,
    javaCode: `interface CloudAbstractFactory {
    Object createStorage();
    Object createQueue();
}`,
    cppCode: `class CloudAbstractFactory {
public:
    virtual ~CloudAbstractFactory() = default;
    virtual void createStorage() = 0;
    virtual void createQueue() = 0;
};`,
    exercisePrompt: 'Design a ThemeUIFactory creating matched Button and Checkbox components for Dark and Light themes.',
    exerciseHints: ['Return abstract Button and Checkbox interfaces from factory methods'],
  },
  {
    slug: 'builder',
    name: 'Builder',
    category: 'Creational',
    difficulty: 'EASY',
    summary: 'Constructs complex objects step-by-step using a fluent API, separating construction from representation.',
    problemSolved: 'Eliminates telescoping constructors with 8+ optional parameters and ensures immutable built objects.',
    realWorldEx: 'HTTP Request builders, SQL Query builders, or StringBuilder.',
    whenToUse: ['Objects have many optional fields', 'Step-by-step validation before build() is needed'],
    whenNotToUse: ['Simple objects with 2-3 mandatory fields'],
    umlMermaid: `classDiagram
  class HttpRequestBuilder { +url() +header() +timeout() +build() HttpRequest }
  HttpRequestBuilder ..> HttpRequest`,
    diagram: {
      nodes: [
        pNode('b1', 'HttpRequestBuilder', 100, 80, 'class', ['- url: string', '- headers: Map'], ['+ setUrl(): this', '+ addHeader(): this', '+ build(): HttpRequest']),
        pNode('b2', 'HttpRequest', 420, 80, 'class', ['- readonly url', '- readonly headers'], ['+ getUrl(): string']),
      ],
      edges: [pEdge('be1', 'b1', 'b2', 'dependency', 'constructs')],
    },
    keySymbol: 'Builder',
    tsCode: `export class HttpRequestBuilder {
  private url = '';
  private method = 'GET';
  private timeoutMs = 3000;
  setUrl(url: string) { this.url = url; return this; }
  setMethod(method: string) { this.method = method; return this; }
  setTimeout(ms: number) { this.timeoutMs = ms; return this; }
  build() {
    if (!this.url) throw new Error('URL is required');
    return Object.freeze({ url: this.url, method: this.method, timeoutMs: this.timeoutMs });
  }
}`,
    pyCode: `class HttpRequestBuilder:
    def __init__(self): self._url = ""; self._timeout = 3000
    def set_url(self, url: str): self._url = url; return self
    def set_timeout(self, ms: int): self._timeout = ms; return self
    def build(self): return {"url": self._url, "timeout": self._timeout}`,
    javaCode: `class HttpRequestBuilder {
    private String url;
    public HttpRequestBuilder url(String url) { this.url = url; return this; }
    public String build() { return url; }
}`,
    cppCode: `class HttpRequestBuilder {
    std::string url_;
public:
    HttpRequestBuilder& url(std::string u) { url_ = std::move(u); return *this; }
    std::string build() const { return url_; }
};`,
    exercisePrompt: 'Implement a SearchQueryBuilder supporting filters, pagination, sorting, and validation in build().',
    exerciseHints: ['Return `this` from every setter method for chaining'],
  },
  {
    slug: 'strategy',
    name: 'Strategy',
    category: 'Behavioral',
    difficulty: 'EASY',
    summary: 'Encapsulates interchangeable algorithms behind a common interface so they can be swapped at runtime.',
    problemSolved: 'Avoids massive if/else chains for pricing, sorting, routing, or payment behaviors.',
    realWorldEx: 'Parking fee calculation, Uber surge pricing, or checkout payment methods.',
    whenToUse: ['Multiple variants of an algorithm exist', 'You want to swap behavior dynamically via composition'],
    whenNotToUse: ['Only one fixed algorithm exists and is unlikely to change'],
    umlMermaid: `classDiagram
  class Context { -strategy: Strategy +execute() }
  class Strategy { <<interface>> +compute() }
  Context o--> Strategy
  ConcreteStrategy ..|> Strategy`,
    diagram: {
      nodes: [
        pNode('st1', 'FareContext', 80, 100, 'class', ['- strategy: FareStrategy'], ['+ setStrategy()', '+ calculateFare()']),
        pNode('st2', 'FareStrategy', 380, 40, 'interface', [], ['+ calculate(km): number']),
        pNode('st3', 'SurgeFareStrategy', 380, 220, 'class', ['- multiplier: number'], ['+ calculate(km): number']),
      ],
      edges: [pEdge('ste1', 'st1', 'st2', 'aggregation', 'uses'), pEdge('ste2', 'st3', 'st2', 'implementation', 'implements')],
    },
    keySymbol: 'Strategy',
    tsCode: `interface PricingStrategy { calculate(base: number): number; }
class FlatPricing implements PricingStrategy { calculate(base: number) { return base; } }
class SurgePricing implements PricingStrategy {
  constructor(private factor: number) {}
  calculate(base: number) { return Math.round(base * this.factor); }
}
export class Checkout {
  constructor(private strategy: PricingStrategy) {}
  setStrategy(s: PricingStrategy) { this.strategy = s; }
  total(base: number) { return this.strategy.calculate(base); }
}`,
    pyCode: `class PricingStrategy:
    def calculate(self, base: float) -> float: raise NotImplementedError
class SurgePricing(PricingStrategy):
    def __init__(self, factor: float): self.factor = factor
    def calculate(self, base: float) -> float: return base * self.factor`,
    javaCode: `interface PricingStrategy { double calculate(double base); }
class SurgePricing implements PricingStrategy {
    private final double factor;
    SurgePricing(double factor) { this.factor = factor; }
    public double calculate(double base) { return base * factor; }
}`,
    cppCode: `struct PricingStrategy { virtual ~PricingStrategy() = default; virtual double calculate(double) = 0; };
struct SurgePricing : PricingStrategy {
    double factor;
    explicit SurgePricing(double f) : factor(f) {}
    double calculate(double base) override { return base * factor; }
};`,
    exercisePrompt: 'Build a DiscountStrategy interface with PercentageDiscount, FlatDiscount, and LoyaltyDiscount.',
    exerciseHints: ['Inject strategy through constructor and allow runtime replacement'],
  },
  {
    slug: 'observer',
    name: 'Observer',
    category: 'Behavioral',
    difficulty: 'EASY',
    summary: 'Defines a one-to-many subscription mechanism notifying all dependents whenever subject state changes.',
    problemSolved: 'Decouples event producers from consumers so new listeners can subscribe without modifying the producer.',
    realWorldEx: 'Stock price tickers, order status alerts (SMS/Email/UI), React event listeners.',
    whenToUse: ['State changes should fan out to unknown/dynamic listeners', 'Publish-subscribe decoupling is desired'],
    whenNotToUse: ['Strict synchronous execution order across subscribers causes fragile coupling'],
    umlMermaid: `classDiagram
  class Subject { +subscribe(o) +notify(event) }
  class Observer { <<interface>> +update(event) }
  Subject o--> Observer`,
    diagram: {
      nodes: [
        pNode('ob1', 'OrderSubject', 80, 100, 'class', ['- observers: Observer[]'], ['+ subscribe(o)', '+ notify(evt)']),
        pNode('ob2', 'Observer', 380, 100, 'interface', [], ['+ update(evt): void']),
      ],
      edges: [pEdge('obe1', 'ob1', 'ob2', 'aggregation', 'notifies')],
    },
    keySymbol: 'Observer',
    tsCode: `interface Observer<T> { update(event: T): void; }
export class EventPublisher<T> {
  private listeners = new Set<Observer<T>>();
  subscribe(o: Observer<T>) { this.listeners.add(o); }
  unsubscribe(o: Observer<T>) { this.listeners.delete(o); }
  notify(event: T) { this.listeners.forEach((l) => l.update(event)); }
}`,
    pyCode: `class EventPublisher:
    def __init__(self): self._listeners = []
    def subscribe(self, obs): self._listeners.append(obs)
    def notify(self, event):
        for obs in self._listeners: obs.update(event)`,
    javaCode: `interface Observer<T> { void update(T event); }
class EventPublisher<T> {
    private final List<Observer<T>> list = new ArrayList<>();
    void subscribe(Observer<T> o) { list.add(o); }
    void notifyAllObservers(T e) { list.forEach(o -> o.update(e)); }
}`,
    cppCode: `template<typename T>
struct Observer { virtual ~Observer() = default; virtual void update(const T&) = 0; };`,
    exercisePrompt: 'Implement a StockTicker subject notifying MobileAlertObserver and TradingBotObserver on price changes.',
    exerciseHints: ['Maintain subscribe, unsubscribe, and notify methods'],
  },
  {
    slug: 'decorator',
    name: 'Decorator',
    category: 'Structural',
    difficulty: 'MEDIUM',
    summary: 'Dynamically attaches additional responsibilities to objects by wrapping them in composable layers.',
    problemSolved: 'Prevents subclass explosion (e.g., RetryLoggingCompressedHttpClient) by stacking wrappers at runtime.',
    realWorldEx: 'Java I/O streams, Express middleware, or Notification retry + logging wrappers.',
    whenToUse: ['Behaviors need to be mixed and matched dynamically', 'Avoid deep inheritance hierarchies'],
    whenNotToUse: ['When excessive wrapper nesting hurts debuggability'],
    umlMermaid: `classDiagram
  class Service { <<interface>> +execute() }
  class Decorator { -wrappee: Service +execute() }
  Decorator ..|> Service
  Decorator o--> Service`,
    diagram: {
      nodes: [
        pNode('d1', 'Notifier', 240, 40, 'interface', [], ['+ send(msg)']),
        pNode('d2', 'RetryDecorator', 100, 220, 'class', ['- wrapped: Notifier'], ['+ send(msg)']),
        pNode('d3', 'LoggingDecorator', 380, 220, 'class', ['- wrapped: Notifier'], ['+ send(msg)']),
      ],
      edges: [pEdge('de1', 'd2', 'd1', 'implementation', 'wraps'), pEdge('de2', 'd3', 'd1', 'implementation', 'wraps')],
    },
    keySymbol: 'Decorator',
    tsCode: `interface Sender { send(msg: string): boolean; }
export class RetryDecorator implements Sender {
  constructor(private wrapped: Sender, private retries = 3) {}
  send(msg: string): boolean {
    for (let i = 0; i < this.retries; i++) {
      if (this.wrapped.send(msg)) return true;
    }
    return false;
  }
}`,
    pyCode: `class RetryDecorator:
    def __init__(self, wrapped, retries=3):
        self._wrapped = wrapped; self._retries = retries
    def send(self, msg):
        for _ in range(self._retries):
            if self._wrapped.send(msg): return True
        return False`,
    javaCode: `class RetryDecorator implements Sender {
    private final Sender wrapped;
    RetryDecorator(Sender s) { this.wrapped = s; }
    public boolean send(String msg) { return wrapped.send(msg); }
}`,
    cppCode: `class RetryDecorator : public Sender {
    std::shared_ptr<Sender> wrapped_;
public:
    explicit RetryDecorator(std::shared_ptr<Sender> s) : wrapped_(std::move(s)) {}
    bool send(const std::string& m) override { return wrapped_->send(m); }
};`,
    exercisePrompt: 'Wrap a Coffee/Beverage base component with MilkDecorator, MochaDecorator, and DiscountDecorator.',
    exerciseHints: ['Decorators must implement the exact same interface as the wrapped object'],
  },
  {
    slug: 'adapter',
    name: 'Adapter',
    category: 'Structural',
    difficulty: 'EASY',
    summary: 'Converts the interface of an existing/third-party class into the interface clients expect.',
    problemSolved: 'Integrates incompatible legacy APIs or external SDKs (Stripe, Twilio, XML feeds) without polluting core code.',
    realWorldEx: 'Uniform PaymentGateway adapter wrapping StripeSDK, RazorpaySDK, and PayPalSDK.',
    whenToUse: ['Integrating external SDKs with mismatched signatures', 'Migrating legacy interfaces incrementally'],
    whenNotToUse: ['When you control both classes and can refactor directly'],
    umlMermaid: `classDiagram
  class PaymentGateway { <<interface>> +charge(cents) }
  class StripeAdapter { -stripe: StripeSDK +charge(cents) }
  StripeAdapter ..|> PaymentGateway
  StripeAdapter --> StripeSDK`,
    diagram: {
      nodes: [
        pNode('ad1', 'PaymentGateway', 80, 100, 'interface', [], ['+ charge(cents): boolean']),
        pNode('ad2', 'StripeAdapter', 320, 100, 'class', ['- sdk: StripeSDK'], ['+ charge(cents): boolean']),
        pNode('ad3', 'StripeSDK', 580, 100, 'class', [], ['+ createCharge(dollars)']),
      ],
      edges: [pEdge('ade1', 'ad2', 'ad1', 'implementation', 'implements'), pEdge('ade2', 'ad2', 'ad3', 'association', 'adapts')],
    },
    keySymbol: 'Adapter',
    tsCode: `interface PaymentGateway { charge(cents: number): boolean; }
class LegacyStripeSDK { createCharge(dollars: number) { return dollars > 0; } }
export class StripeAdapter implements PaymentGateway {
  constructor(private sdk = new LegacyStripeSDK()) {}
  charge(cents: number): boolean { return this.sdk.createCharge(cents / 100); }
}`,
    pyCode: `class StripeAdapter:
    def __init__(self, sdk): self._sdk = sdk
    def charge(self, cents: int) -> bool: return self._sdk.create_charge(cents / 100)`,
    javaCode: `class StripeAdapter implements PaymentGateway {
    private final LegacyStripeSDK sdk;
    StripeAdapter(LegacyStripeSDK sdk) { this.sdk = sdk; }
    public boolean charge(long cents) { return sdk.createCharge(cents / 100.0); }
}`,
    cppCode: `class StripeAdapter : public PaymentGateway {
public:
    bool charge(int cents) override { return cents > 0; }
};`,
    exercisePrompt: 'Adapt an XmlWeatherClient to implement a uniform JsonWeatherProvider interface.',
    exerciseHints: ['Keep translation logic isolated inside the Adapter'],
  },
  {
    slug: 'facade',
    name: 'Facade',
    category: 'Structural',
    difficulty: 'EASY',
    summary: 'Provides a simplified high-level interface over a complex subsystem of classes.',
    problemSolved: 'Prevents clients from orchestrating 6+ low-level subsystem services (inventory, payment, invoice, shipping) manually.',
    realWorldEx: 'OrderCheckoutFacade coordinating Inventory, Payment, Invoice, and Notification services.',
    whenToUse: ['Simplifying complex multi-step workflows', 'Creating clean module boundaries'],
    whenNotToUse: ['Avoid turning the facade into a bloated god object containing domain logic'],
    umlMermaid: `classDiagram
  class OrderFacade { +placeOrder() }
  OrderFacade --> Inventory
  OrderFacade --> Payment
  OrderFacade --> Shipping`,
    diagram: {
      nodes: [
        pNode('fc1', 'OrderFacade', 240, 40, 'class', [], ['+ placeOrder(cart)']),
        pNode('fc2', 'InventorySvc', 60, 220, 'class', [], ['+ reserve()']),
        pNode('fc3', 'PaymentSvc', 260, 220, 'class', [], ['+ charge()']),
        pNode('fc4', 'ShippingSvc', 460, 220, 'class', [], ['+ dispatch()']),
      ],
      edges: [pEdge('fce1', 'fc1', 'fc2', 'dependency', 'calls'), pEdge('fce2', 'fc1', 'fc3', 'dependency', 'calls'), pEdge('fce3', 'fc1', 'fc4', 'dependency', 'calls')],
    },
    keySymbol: 'Facade',
    tsCode: `export class OrderFacade {
  constructor(private inv: { reserve(): boolean }, private pay: { charge(): boolean }) {}
  placeOrder(): boolean {
    if (!this.inv.reserve()) return false;
    return this.pay.charge();
  }
}`,
    pyCode: `class OrderFacade:
    def __init__(self, inv, pay): self._inv = inv; self._pay = pay
    def place_order(self) -> bool: return self._inv.reserve() and self._pay.charge()`,
    javaCode: `class OrderFacade {
    boolean placeOrder() { return true; }
}`,
    cppCode: `class OrderFacade {
public:
    bool placeOrder() { return true; }
};`,
    exercisePrompt: 'Create a HomeTheaterFacade with startMovie() and endMovie() controlling lights, projector, and sound.',
    exerciseHints: ['Delegate work to subsystem classes instead of re-implementing them'],
  },
  {
    slug: 'proxy',
    name: 'Proxy',
    category: 'Structural',
    difficulty: 'MEDIUM',
    summary: 'Provides a surrogate or placeholder controlling access to another object (caching, auth, lazy load, rate limit).',
    problemSolved: 'Adds access checks, caching, or lazy loading without modifying the real target service.',
    realWorldEx: 'Reverse proxy, CachingVideoServiceProxy, or ORM lazy-loading proxy.',
    whenToUse: ['Caching expensive read calls', 'Enforcing authorization or rate limiting transparently'],
    whenNotToUse: ['When indirection obscures error handling or adds unwanted latency'],
    umlMermaid: `classDiagram
  class VideoService { <<interface>> +getVideo(id) }
  CachingProxy ..|> VideoService
  RealVideoService ..|> VideoService
  CachingProxy o--> RealVideoService`,
    diagram: {
      nodes: [
        pNode('pr1', 'DataService', 240, 40, 'interface', [], ['+ fetch(id)']),
        pNode('pr2', 'CachingProxy', 100, 220, 'class', ['- cache: Map', '- real: DataService'], ['+ fetch(id)']),
        pNode('pr3', 'RealDataService', 380, 220, 'class', [], ['+ fetch(id)']),
      ],
      edges: [pEdge('pre1', 'pr2', 'pr1', 'implementation', 'implements'), pEdge('pre2', 'pr3', 'pr1', 'implementation', 'implements'), pEdge('pre3', 'pr2', 'pr3', 'association', 'delegates')],
    },
    keySymbol: 'Proxy',
    tsCode: `interface VideoService { getVideo(id: string): string; }
export class CachingVideoProxy implements VideoService {
  private cache = new Map<string, string>();
  constructor(private real: VideoService) {}
  getVideo(id: string): string {
    if (!this.cache.has(id)) this.cache.set(id, this.real.getVideo(id));
    return this.cache.get(id)!;
  }
}`,
    pyCode: `class CachingVideoProxy:
    def __init__(self, real): self._real = real; self._cache = {}
    def get_video(self, vid: str):
        if vid not in self._cache: self._cache[vid] = self._real.get_video(vid)
        return self._cache[vid]`,
    javaCode: `class CachingVideoProxy implements VideoService {
    private final Map<String, String> cache = new HashMap<>();
    private final VideoService real;
    CachingVideoProxy(VideoService real) { this.real = real; }
    public String getVideo(String id) { return cache.computeIfAbsent(id, real::getVideo); }
}`,
    cppCode: `class CachingVideoProxy : public VideoService {
    std::unordered_map<std::string, std::string> cache_;
public:
    std::string getVideo(const std::string& id) override { return cache_[id]; }
};`,
    exercisePrompt: 'Implement a ProtectionProxy checking RBAC admin role before delegating deleteUser().',
    exerciseHints: ['Reject unauthorized calls before touching the real service'],
  },
  {
    slug: 'command',
    name: 'Command',
    category: 'Behavioral',
    difficulty: 'MEDIUM',
    summary: 'Encapsulates a request as an object, enabling undo/redo stacks, queuing, retries, and macro commands.',
    problemSolved: 'Decouples invoker (button, scheduler, API) from receiver so operations can be logged, queued, or rolled back.',
    realWorldEx: 'Undo/redo in Figma/DesignForge, Chess move history, database transaction commands.',
    whenToUse: ['Undo/redo or operation audit log is required', 'Queue or schedule operations for delayed execution'],
    whenNotToUse: ['Simple direct method calls with no history/queuing needs'],
    umlMermaid: `classDiagram
  class Command { <<interface>> +execute() +undo() }
  class Invoker { -history: Command[] +run(cmd) +undo() }
  Invoker o--> Command`,
    diagram: {
      nodes: [
        pNode('cm1', 'CommandInvoker', 80, 100, 'class', ['- history: Command[]'], ['+ execute(cmd)', '+ undo()']),
        pNode('cm2', 'Command', 380, 100, 'interface', [], ['+ execute(): void', '+ undo(): void']),
      ],
      edges: [pEdge('cme1', 'cm1', 'cm2', 'aggregation', 'stores')],
    },
    keySymbol: 'Command',
    tsCode: `interface Command { execute(): void; undo(): void; }
export class CommandManager {
  private history: Command[] = [];
  run(cmd: Command) { cmd.execute(); this.history.push(cmd); }
  undo() { this.history.pop()?.undo(); }
}`,
    pyCode: `class CommandManager:
    def __init__(self): self._history = []
    def run(self, cmd): cmd.execute(); self._history.append(cmd)
    def undo(self):
        if self._history: self._history.pop().undo()`,
    javaCode: `interface Command { void execute(); void undo(); }
class CommandManager {
    private final Deque<Command> history = new ArrayDeque<>();
    void run(Command c) { c.execute(); history.push(c); }
    void undo() { if (!history.isEmpty()) history.pop().undo(); }
}`,
    cppCode: `struct Command { virtual ~Command() = default; virtual void execute() = 0; virtual void undo() = 0; };`,
    exercisePrompt: 'Implement a TextEditor with InsertCommand and DeleteCommand supporting multi-level undo/redo.',
    exerciseHints: ['Maintain separate undo and redo stacks'],
  },
  {
    slug: 'state',
    name: 'State',
    category: 'Behavioral',
    difficulty: 'MEDIUM',
    summary: 'Allows an object to change its behavior when its internal state changes by delegating to state objects.',
    problemSolved: 'Eliminates fragile nested conditionals in workflows like Vending Machines, ATMs, and Order lifecycles.',
    realWorldEx: 'ATMMachine states, Order lifecycle (Placed -> Paid -> Shipped), TCP connection state machine.',
    whenToUse: ['Object behavior depends heavily on finite states', 'State transitions must be explicit and validated'],
    whenNotToUse: ['Only 2 trivial boolean flags exist'],
    umlMermaid: `classDiagram
  class Context { -state: State +request() }
  class State { <<interface>> +handle(ctx) }
  Context o--> State`,
    diagram: {
      nodes: [
        pNode('sn1', 'OrderContext', 80, 100, 'class', ['- state: OrderState'], ['+ setState()', '+ advance()']),
        pNode('sn2', 'OrderState', 380, 40, 'interface', [], ['+ next(ctx): void']),
        pNode('sn3', 'PaidState', 380, 220, 'class', [], ['+ next(ctx): void']),
      ],
      edges: [pEdge('sne1', 'sn1', 'sn2', 'aggregation', 'delegates'), pEdge('sne2', 'sn3', 'sn2', 'implementation', 'implements')],
    },
    keySymbol: 'State',
    tsCode: `interface OrderState { name: string; next(ctx: OrderContext): void; }
export class OrderContext {
  constructor(public state: OrderState) {}
  advance() { this.state.next(this); }
}
export class PaidState implements OrderState {
  name = 'PAID';
  next(ctx: OrderContext) { ctx.state = { name: 'SHIPPED', next: () => {} }; }
}`,
    pyCode: `class OrderContext:
    def __init__(self, state): self.state = state
    def advance(self): self.state.next(self)`,
    javaCode: `interface OrderState { void next(OrderContext ctx); }
class OrderContext { OrderState state; void advance() { state.next(this); } }`,
    cppCode: `struct OrderState { virtual ~OrderState() = default; virtual void next() = 0; };`,
    exercisePrompt: 'Model a VendingMachine with IdleState, HasMoneyState, and DispensingState.',
    exerciseHints: ['Reject invalid actions (e.g., dispense while in IdleState)'],
  },
  {
    slug: 'template-method',
    name: 'Template Method',
    category: 'Behavioral',
    difficulty: 'EASY',
    summary: 'Defines the skeleton of an algorithm in a base class while letting subclasses override specific steps.',
    problemSolved: 'Prevents duplicating invariant pipeline order (parse -> validate -> transform -> save) across implementations.',
    realWorldEx: 'ETL data pipelines, test runner hooks (setup -> run -> teardown), payment settlement batch jobs.',
    whenToUse: ['Multiple classes share the same algorithm sequence with custom steps'],
    whenNotToUse: ['Prefer Strategy composition when full algorithm replacement is needed'],
    umlMermaid: `classDiagram
  class DataPipeline { <<abstract>> +run() #extract()* #transform()* }
  CsvPipeline --|> DataPipeline`,
    diagram: {
      nodes: [
        pNode('tm1', 'DataPipeline', 220, 40, 'abstract', [], ['+ run()', '# extract()*', '# transform()*']),
        pNode('tm2', 'CsvPipeline', 220, 220, 'class', [], ['# extract()', '# transform()']),
      ],
      edges: [pEdge('tme1', 'tm2', 'tm1', 'inheritance', 'extends')],
    },
    keySymbol: 'Template',
    tsCode: `export abstract class DataPipeline {
  public run(): void {
    const raw = this.extract();
    const out = this.transform(raw);
    this.load(out);
  }
  protected abstract extract(): string;
  protected abstract transform(data: string): string;
  protected load(data: string): void { console.log('Loaded:', data); }
}`,
    pyCode: `class DataPipeline:
    def run(self):
        raw = self.extract()
        return self.transform(raw)
    def extract(self): raise NotImplementedError
    def transform(self, data): raise NotImplementedError`,
    javaCode: `abstract class DataPipeline {
    public final void run() { load(transform(extract())); }
    protected abstract String extract();
    protected abstract String transform(String data);
    protected void load(String d) {}
}`,
    cppCode: `class DataPipeline {
public:
    virtual ~DataPipeline() = default;
    void run() { transform(extract()); }
protected:
    virtual std::string extract() = 0;
    virtual std::string transform(std::string) = 0;
};`,
    exercisePrompt: 'Implement a ReportGenerator template class with PdfReportGenerator and CsvReportGenerator subclasses.',
    exerciseHints: ['Keep the orchestrating template method final/public and steps protected'],
  },
  {
    slug: 'chain-of-responsibility',
    name: 'Chain of Responsibility',
    category: 'Behavioral',
    difficulty: 'MEDIUM',
    summary: 'Passes a request along a chain of handlers where each either processes it or forwards it to the next.',
    problemSolved: 'Avoids monolithic validation/dispensing functions by decomposing stages into composable links.',
    realWorldEx: 'HTTP auth/CORS/rate-limit middleware, ATM cash dispenser, log level filters.',
    whenToUse: ['Multiple handlers may inspect or transform a request sequentially', 'Handler ordering should be configurable'],
    whenNotToUse: ['Unhandled requests could silently disappear if no terminal fallback exists'],
    umlMermaid: `classDiagram
  class Handler { -next: Handler +setNext(h) +handle(req) }
  Handler o--> Handler`,
    diagram: {
      nodes: [
        pNode('ch1', 'Handler', 120, 100, 'abstract', ['- next: Handler'], ['+ setNext(h)', '+ handle(req)']),
        pNode('ch2', 'AuthHandler', 390, 40, 'class', [], ['+ handle(req)']),
        pNode('ch3', 'RateLimitHandler', 390, 220, 'class', [], ['+ handle(req)']),
      ],
      edges: [pEdge('che1', 'ch2', 'ch1', 'inheritance', 'extends'), pEdge('che2', 'ch3', 'ch1', 'inheritance', 'extends')],
    },
    keySymbol: 'Handler',
    tsCode: `export abstract class MiddlewareHandler {
  private next: MiddlewareHandler | null = null;
  setNext(h: MiddlewareHandler): MiddlewareHandler { this.next = h; return h; }
  handle(req: { authed: boolean }): boolean {
    if (this.next) return this.next.handle(req);
    return true;
  }
}`,
    pyCode: `class Handler:
    def __init__(self, next_h=None): self._next = next_h
    def handle(self, req): return self._next.handle(req) if self._next else True`,
    javaCode: `abstract class Handler {
    protected Handler next;
    public Handler setNext(Handler h) { this.next = h; return h; }
    public boolean handle(Object req) { return next == null || next.handle(req); }
}`,
    cppCode: `class Handler {
protected:
    Handler* next_ = nullptr;
public:
    virtual ~Handler() = default;
    Handler* setNext(Handler* h) { next_ = h; return h; }
    virtual bool handle() { return !next_ || next_->handle(); }
};`,
    exercisePrompt: 'Build an ATM cash dispensing chain for 2000, 500, and 100 denomination handlers.',
    exerciseHints: ['Pass remainder amount to the next handler in the chain'],
  },
];

export const DESIGN_PATTERNS: DesignPatternRecord[] = PATTERN_SPECS.map((p) => ({
  id: `pat-${p.slug}`,
  slug: p.slug,
  name: p.name,
  category: p.category,
  difficulty: p.difficulty,
  summary: p.summary,
  problemSolved: p.problemSolved,
  realWorldEx: p.realWorldEx,
  umlMermaid: p.umlMermaid,
  umlDiagram: p.diagram,
  codeSamples: {
    typescript: p.tsCode,
    python: p.pyCode,
    java: p.javaCode,
    cpp: p.cppCode,
  },
  whenToUse: p.whenToUse,
  whenNotToUse: p.whenNotToUse,
  practiceExercise: {
    title: `${p.name} Practice Lab`,
    prompt: p.exercisePrompt,
    hints: p.exerciseHints,
    expectedSymbols: [p.keySymbol],
  },
}));
