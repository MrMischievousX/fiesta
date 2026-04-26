export class TokenBatcher {
  private timer: ReturnType<typeof setInterval> | null = null;
  private pending = '';

  constructor(
    private readonly onFlush: (value: string) => void,
    private readonly intervalMs = 33,
  ) {}

  start(): void {
    if (this.timer) {
      return;
    }

    this.timer = setInterval(() => {
      if (!this.pending.length) {
        return;
      }
      this.onFlush(this.pending);
      this.pending = '';
    }, this.intervalMs);
  }

  append(token: string): void {
    this.pending += token;
  }

  flushNow(): void {
    if (!this.pending.length) {
      return;
    }

    this.onFlush(this.pending);
    this.pending = '';
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.flushNow();
  }
}
