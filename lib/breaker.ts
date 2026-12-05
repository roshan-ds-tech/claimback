/**
 * Circuit breaker for calls to outside services (Gemini, the embedding function).
 *
 * closed     normal; failures inside `windowMs` are counted, `failureThreshold` of them opens the circuit.
 * open       calls fail at once with CircuitOpenError (no waiting on a dead service) for `cooldownMs`.
 * half_open  after the cool-down, `halfOpenMax` trial calls go through; a success closes the circuit,
 *            a failure opens it again.
 *
 * State lives in this server instance. On Vercel (Fluid Compute) and in a Kubernetes pod an instance serves
 * many requests, so one bad minute trips the breaker for everyone that instance serves.
 */
export type BreakerState = "closed" | "open" | "half_open";

export type BreakerOptions = {
  failureThreshold?: number;
  windowMs?: number;
  cooldownMs?: number;
  halfOpenMax?: number;
  /** Errors that say nothing about the service's health (bad input, not found) should return false. */
  isFailure?: (e: unknown) => boolean;
  now?: () => number;
};

export class CircuitOpenError extends Error {
  constructor(
    readonly service: string,
    readonly retryInMs: number,
  ) {
    super(`${service} circuit open`);
    this.name = "CircuitOpenError";
  }
}

export class CircuitBreaker {
  private state: BreakerState = "closed";
  private failures: number[] = [];
  private openedAt = 0;
  private trials = 0;
  private stats = { calls: 0, rejected: 0, failures: 0, opened: 0 };
  private readonly o: Required<BreakerOptions>;

  constructor(
    readonly name: string,
    opts: BreakerOptions = {},
  ) {
    this.o = {
      failureThreshold: 5,
      windowMs: 60_000,
      cooldownMs: 30_000,
      halfOpenMax: 1,
      isFailure: () => true,
      now: Date.now,
      ...opts,
    };
  }

  private current(): BreakerState {
    if (this.state === "open" && this.o.now() - this.openedAt >= this.o.cooldownMs) {
      this.state = "half_open";
      this.trials = 0;
    }
    return this.state;
  }

  private open() {
    this.state = "open";
    this.openedAt = this.o.now();
    this.failures = [];
    this.stats.opened++;
    console.warn(JSON.stringify({ level: "warn", msg: "circuit opened", service: this.name, cooldownMs: this.o.cooldownMs }));
  }

  async exec<T>(fn: () => Promise<T>): Promise<T> {
    const s = this.current();
    if (s === "open" || (s === "half_open" && this.trials >= this.o.halfOpenMax)) {
      this.stats.rejected++;
      throw new CircuitOpenError(this.name, Math.max(0, this.o.cooldownMs - (this.o.now() - this.openedAt)));
    }
    if (s === "half_open") this.trials++;
    this.stats.calls++;
    try {
      const out = await fn();
      if (this.state === "half_open") {
        this.state = "closed";
        console.log(JSON.stringify({ level: "info", msg: "circuit closed", service: this.name }));
      }
      this.failures = [];
      return out;
    } catch (e) {
      if (this.o.isFailure(e)) this.recordFailure();
      else if (this.state === "half_open") this.trials--; // the service answered; let the next call try
      throw e;
    }
  }

  private recordFailure() {
    this.stats.failures++;
    if (this.state === "half_open") return this.open();
    const now = this.o.now();
    this.failures = this.failures.filter((t) => now - t < this.o.windowMs);
    this.failures.push(now);
    if (this.failures.length >= this.o.failureThreshold) this.open();
  }

  snapshot() {
    return { state: this.current(), recentFailures: this.failures.length, ...this.stats };
  }

  /** Tests only. */
  reset() {
    this.state = "closed";
    this.failures = [];
    this.trials = 0;
  }
}

const registry = new Map<string, CircuitBreaker>();

/** One shared breaker per service name in this instance. */
export function breaker(name: string, opts?: BreakerOptions): CircuitBreaker {
  let b = registry.get(name);
  if (!b) registry.set(name, (b = new CircuitBreaker(name, opts)));
  return b;
}

export function breakerStates(): Record<string, ReturnType<CircuitBreaker["snapshot"]>> {
  return Object.fromEntries([...registry].map(([k, b]) => [k, b.snapshot()]));
}
