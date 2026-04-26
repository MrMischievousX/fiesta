export class GenerationGuard {
  private activeGenerationId = 0;

  next(): number {
    this.activeGenerationId += 1;
    return this.activeGenerationId;
  }

  isActive(generationId: number): boolean {
    return this.activeGenerationId === generationId;
  }

  invalidate(): void {
    this.activeGenerationId += 1;
  }
}
