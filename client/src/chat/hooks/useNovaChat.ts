import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useRef } from 'react';
import Toast from 'react-native-toast-message';

import { TypewriterQueue } from '../classes/TypewriterQueue';
import { ChatFlowController } from '../services/ChatFlowController';
import { MockLLMService } from '../services/MockLLMService';
import { useChatStore } from '../store/chatStore';
import { AssistantStatus, ChatRole } from '../types';
import type { NovaMessage } from '../types';

const MOCK_SERVER_URL = 'https://66f3-2401-4900-8838-4bce-100f-c73d-9257-3fb3.ngrok-free.app';

const createId = (): string =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

const updateMessageById = (
  messages: NovaMessage[],
  messageId: string,
  updater: (message: NovaMessage) => NovaMessage,
): NovaMessage[] =>
  messages.map(message =>
    message.id === messageId ? updater(message) : message,
  );

export const useNovaChat = () => {
  const {
    messages,
    inputText,
    activeAssistantMessageId,
    bannerMessage,
    setMessages,
    setConversationId,
    setInputText,
    setActiveAssistantMessageId,
    setBannerMessage,
  } = useChatStore();
  // activeAssistantMessageId and inputText are read via useChatStore.getState()
  // inside callbacks so they don't need to be deps — subscribed here only for
  // the return value so ChatScreen re-renders on stream state changes.

  const llmServiceRef = useRef(new MockLLMService(MOCK_SERVER_URL));
  const flowControllerRef = useRef(
    new ChatFlowController(llmServiceRef.current),
  );
  const typewriterRef = useRef<TypewriterQueue | null>(null);

  const setAssistantStatus = useCallback(
    (assistantMessageId: string, status: NovaMessage['assistantStatus']) => {
      setMessages(previous =>
        updateMessageById(previous, assistantMessageId, message => ({
          ...message,
          assistantStatus: status,
        })),
      );

      if (status !== AssistantStatus.Streaming) {
        setActiveAssistantMessageId(previous =>
          previous === assistantMessageId ? null : previous,
        );
      }
    },
    [setMessages, setActiveAssistantMessageId],
  );

  const stopAndFlushTypewriter = useCallback(() => {
    if (typewriterRef.current) {
      typewriterRef.current.stop();
      typewriterRef.current = null;
    }
  }, []);

  const appendAssistantDelta = useCallback(
    (_assistantMessageId: string, delta: string) => {
      typewriterRef.current?.append(delta);
    },
    [],
  );

  const sendPrompt = useCallback(
    async (prompt: string) => {
      const trimmedPrompt = prompt.trim();
      if (!trimmedPrompt.length) {
        return;
      }

      const netState = await NetInfo.fetch();
      if (!netState.isConnected) {
        Toast.show({
          type: 'novaNoConnection',
          text1: 'No internet connection',
          text2: 'Please check your network and try again.',
          position: 'top',
          visibilityTime: 3000,
        });
        return;
      }

      setBannerMessage(null);

      const { activeAssistantMessageId: currentStreamId } = useChatStore.getState();
      if (currentStreamId) {
        stopAndFlushTypewriter();
        flowControllerRef.current.stop(currentStreamId, setAssistantStatus);
      }

      const userMessage: NovaMessage = {
        id: createId(),
        text: trimmedPrompt,
        createdAt: Date.now(),
        role: ChatRole.User,
      };

      const assistantMessageId = createId();
      const assistantPlaceholder: NovaMessage = {
        id: assistantMessageId,
        text: '',
        createdAt: Date.now() + 1,
        role: ChatRole.Assistant,
        assistantStatus: AssistantStatus.Streaming,
      };

      const activeConversationId = useChatStore.getState().conversationId ?? createId();
      if (!useChatStore.getState().conversationId) {
        setConversationId(activeConversationId);
      }

      setMessages(previous => [...previous, userMessage, assistantPlaceholder]);
      setActiveAssistantMessageId(assistantMessageId);
      setInputText('');

      typewriterRef.current = new TypewriterQueue((char: string) => {
        setMessages(previous =>
          updateMessageById(previous, assistantMessageId, message => ({
            ...message,
            text: `${message.text}${char}`,
          })),
        );
      });

      await flowControllerRef.current.startStream({
        assistantMessageId,
        conversationId: activeConversationId,
        prompt: trimmedPrompt,
        onDelta: appendAssistantDelta,
        onComplete: (id, status) => {
          if (status === AssistantStatus.Complete && typewriterRef.current) {
            typewriterRef.current.markStreamDone(() => {
              typewriterRef.current = null;
              setAssistantStatus(id, AssistantStatus.Complete);
            });
          } else {
            setAssistantStatus(id, status);
          }
        },
        onChatId: (id) => {
          setMessages(previous =>
            updateMessageById(previous, assistantMessageId, message => ({
              ...message,
              chatId: id,
            })),
          );
        },
        onError: (failedMessageId, errorMessage) => {
          setBannerMessage('Something went wrong while generating a response.');
          setMessages(previous =>
            updateMessageById(previous, failedMessageId, message => ({
              ...message,
              text: message.text || 'Unable to complete the response.',
              assistantStatus: AssistantStatus.Error,
            })),
          );
          setActiveAssistantMessageId(previous =>
            previous === failedMessageId ? null : previous,
          );
          console.warn('LLM stream error:', errorMessage);
        },
      });
    },
    [
      stopAndFlushTypewriter,
      appendAssistantDelta,
      setBannerMessage,
      setAssistantStatus,
      setActiveAssistantMessageId,
      setConversationId,
      setInputText,
      setMessages,
    ],
  );

  const handleSend = useCallback(
    async (manualText?: string) => {
      const text = manualText ?? useChatStore.getState().inputText;
      await sendPrompt(text);
    },
    [sendPrompt],
  );

  const handleStop = useCallback(() => {
    const { activeAssistantMessageId: currentStreamId } = useChatStore.getState();
    if (!currentStreamId) return;
    stopAndFlushTypewriter();
    flowControllerRef.current.stop(currentStreamId, setAssistantStatus);
  }, [setAssistantStatus, stopAndFlushTypewriter]);

  const pickPrompt = useCallback(
    async (prompt: string) => {
      await sendPrompt(prompt);
    },
    [sendPrompt],
  );

  useEffect(() => {
    const runRecovery = () => {
      const stored = useChatStore.getState().messages;
      const last = stored[stored.length - 1];
      if (!last || last.assistantStatus !== AssistantStatus.Streaming) {
        return;
      }

      const msgId = last.id;

      if (!last.chatId) {
        setMessages(previous =>
          updateMessageById(previous, msgId, message => ({
            ...message,
            assistantStatus: AssistantStatus.Stopped,
          })),
        );
        return;
      }

      setActiveAssistantMessageId(msgId);

      typewriterRef.current = new TypewriterQueue((char: string) => {
        setMessages(previous =>
          updateMessageById(previous, msgId, message => ({
            ...message,
            text: `${message.text}${char}`,
          })),
        );
      });

      const recover = async () => {
        try {
          await llmServiceRef.current.recoverSession({
            chatId: last.chatId!,
            startLength: last.text.length,
            onToken: delta => typewriterRef.current?.append(delta),
            onDone: () => {
              typewriterRef.current?.markStreamDone(() => {
                typewriterRef.current = null;
                setAssistantStatus(msgId, AssistantStatus.Complete);
              });
            },
            onError: () => {
              setMessages(previous =>
                updateMessageById(previous, msgId, message => ({
                  ...message,
                  text: message.text || 'Unable to complete the response.',
                  assistantStatus: AssistantStatus.Error,
                })),
              );
              setActiveAssistantMessageId(previous =>
                previous === msgId ? null : previous,
              );
            },
          });
        } catch {
          setMessages(previous =>
            updateMessageById(previous, msgId, message => ({
              ...message,
              text: message.text || 'Unable to complete the response.',
              assistantStatus: AssistantStatus.Error,
            })),
          );
          setActiveAssistantMessageId(previous =>
            previous === msgId ? null : previous,
          );
        }
      };

      recover();
    };

    if (useChatStore.persist.hasHydrated()) {
      runRecovery();
    } else {
      return useChatStore.persist.onFinishHydration(runRecovery);
    }
  }, [setActiveAssistantMessageId, setAssistantStatus, setMessages]);

  useEffect(
    () => () => {
      stopAndFlushTypewriter();
      flowControllerRef.current.stop(null, () => { });
    },
    [stopAndFlushTypewriter],
  );

  return {
    messages,
    inputText,
    setInputText,
    handleSend,
    handleStop,
    pickPrompt,
    bannerMessage,
    isStreaming: Boolean(activeAssistantMessageId),
    activeAssistantMessageId,
  };
};
