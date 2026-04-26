export const ChatRole = {
  User: 'user',
  Assistant: 'assistant',
} as const;

export type ChatRoleType = (typeof ChatRole)[keyof typeof ChatRole];

export const AssistantStatus = {
  Streaming: 'streaming',
  Complete: 'complete',
  Stopped: 'stopped',
  Error: 'error',
} as const;

export type AssistantStatusType =
  (typeof AssistantStatus)[keyof typeof AssistantStatus];

export interface NovaMessage {
  id: string;
  text: string;
  createdAt: number;
  role: ChatRoleType;
  assistantStatus?: AssistantStatusType;
  chatId?: string;
}

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (error: Error) => void;
  onChatId?: (id: string) => void;
}
