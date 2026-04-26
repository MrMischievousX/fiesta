export class SseLineDecoder {
  private remainder = '';

  push(chunk: string): string[] {
    this.remainder += chunk;
    const lines = this.remainder.split('\n');
    this.remainder = lines.pop() ?? '';

    const dataLines: string[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith(':')) {
        continue;
      }

      if (trimmed.startsWith('data:')) {
        dataLines.push(trimmed.slice(5).trimStart());
      }
    }

    return dataLines;
  }

  flush(): string[] {
    if (!this.remainder.trim()) {
      return [];
    }

    const dataLine = this.remainder.trim().startsWith('data:')
      ? this.remainder.trim().slice(5).trimStart()
      : '';
    this.remainder = '';

    return dataLine ? [dataLine] : [];
  }
}
