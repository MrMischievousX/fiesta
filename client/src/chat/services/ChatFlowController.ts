import { GenerationGuard } from '../classes/GenerationGuard';
import { TokenBatcher } from '../classes/TokenBatcher';
import { AssistantStatus } from '../types';
import { MockLLMService } from './MockLLMService';

interface StartStreamParams {
  assistantMessageId: string;
  conversationId: string;
  prompt: string;
  onDelta: (assistantMessageId: string, delta: string) => void;
  onComplete: (
    assistantMessageId: string,
    status: (typeof AssistantStatus)[keyof typeof AssistantStatus],
  ) => void;
  onError: (assistantMessageId: string, errorMessage: string) => void;
  onChatId?: (id: string) => void;
}

export class ChatFlowController {
  private abortController: AbortController | null = null;
  private generationGuard = new GenerationGuard();
  private tokenBatcher: TokenBatcher | null = null;

  constructor(private readonly llmService: MockLLMService) {}

  async startStream({
    assistantMessageId,
    conversationId,
    prompt,
    onDelta,
    onComplete,
    onError,
    onChatId,
  }: StartStreamParams): Promise<void> {
    this.stop(null, () => {});
    this.abortController = new AbortController();
    const generationId = this.generationGuard.next();

    this.tokenBatcher = new TokenBatcher(delta => {
      if (!this.generationGuard.isActive(generationId)) {
        return;
      }
      onDelta(assistantMessageId, delta);
    });
    this.tokenBatcher.start();

    await this.llmService.streamCompletion({
      signal: this.abortController.signal,
      conversationId,
      prompt,
      onChatId,
      onToken: token => {
        if (!this.generationGuard.isActive(generationId)) {
          return;
        }
        this.tokenBatcher?.append(token);
      },
      onDone: () => {
        if (!this.generationGuard.isActive(generationId)) {
          return;
        }
        this.tokenBatcher?.stop();
        this.tokenBatcher = null;
        this.abortController = null;
        onComplete(assistantMessageId, AssistantStatus.Complete);
      },
      onError: error => {
        if (!this.generationGuard.isActive(generationId)) {
          return;
        }
        this.tokenBatcher?.stop();
        this.tokenBatcher = null;
        this.abortController = null;
        onError(assistantMessageId, error.message);
      },
    });
  }

  stop(
    assistantMessageId: string | null,
    onComplete: (
      assistantMessageId: string,
      status: (typeof AssistantStatus)[keyof typeof AssistantStatus],
    ) => void,
  ): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }

    if (this.tokenBatcher) {
      this.tokenBatcher.stop();
      this.tokenBatcher = null;
    }

    this.generationGuard.invalidate();

    if (assistantMessageId) {
      onComplete(assistantMessageId, AssistantStatus.Stopped);
    }
  }
}
