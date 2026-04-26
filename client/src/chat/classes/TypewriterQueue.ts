export class TypewriterQueue {
  private queue = '';
  private timer: ReturnType<typeof setInterval> | null = null;
  private streamDone = false;
  private onDrained: (() => void) | null = null;

  constructor(
    private readonly onChar: (char: string) => void,
    private readonly delayMs = 40,
  ) {}

  append(text: string): void {
    if (!text.length) return;
    this.queue += text;
    this.startTimer();
  }

  markStreamDone(onDrained: () => void): void {
    this.streamDone = true;
    this.onDrained = onDrained;
    if (!this.queue.length && this.timer === null) {
      onDrained();
      this.onDrained = null;
    }
  }

  forceFlush(): void {
    this.stopTimer();
    const remaining = this.queue;
    this.queue = '';
    for (const char of remaining) {
      this.onChar(char);
    }
  }

  stop(): void {
    this.stopTimer();
    this.queue = '';
    this.onDrained = null;
  }

  private startTimer(): void {
    if (this.timer !== null) return;
    this.timer = setInterval(() => this.tick(), this.delayMs);
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tick(): void {
    if (!this.queue.length) {
      if (this.streamDone) {
        this.stopTimer();
        if (this.onDrained) {
          this.onDrained();
          this.onDrained = null;
        }
      }
      return;
    }
    const char = this.queue[0];
    this.queue = this.queue.slice(1);
    this.onChar(char);
  }
}
