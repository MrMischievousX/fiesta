import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { mmkvStorage } from '../storage/mmkv';
import type { NovaMessage } from '../types';

type Updater<T> = T | ((prev: T) => T);

const resolve = <T>(updater: Updater<T>, prev: T): T =>
  typeof updater === 'function' ? (updater as (prev: T) => T)(prev) : updater;

interface ChatStore {
  // ── Persisted (survives app restarts) ───────────────────────────────────────
  messages: NovaMessage[];
  conversationId: string | null;

  // ── Ephemeral (resets on app start) ─────────────────────────────────────────
  inputText: string;
  activeAssistantMessageId: string | null;
  bannerMessage: string | null;

  // ── Actions ──────────────────────────────────────────────────────────────────
  setMessages: (updater: Updater<NovaMessage[]>) => void;
  setConversationId: (id: string | null) => void;
  setInputText: (text: string) => void;
  setActiveAssistantMessageId: (updater: Updater<string | null>) => void;
  setBannerMessage: (msg: string | null) => void;
  clearHistory: () => void;
}

export const useChatStore = create<ChatStore>()(
  persist(
    set => ({
      messages: [],
      conversationId: null,
      inputText: '',
      activeAssistantMessageId: null,
      bannerMessage: null,

      setMessages: updater =>
        set(state => ({ messages: resolve(updater, state.messages) })),

      setConversationId: id => set({ conversationId: id }),

      setInputText: text => set({ inputText: text }),

      setActiveAssistantMessageId: updater =>
        set(state => ({
          activeAssistantMessageId: resolve(
            updater,
            state.activeAssistantMessageId,
          ),
        })),

      setBannerMessage: msg => set({ bannerMessage: msg }),

      clearHistory: () => set({ messages: [], conversationId: null }),
    }),
    {
      name: 'nova-chat-storage',
      storage: createJSONStorage(() => mmkvStorage),
      partialize: state => ({
        messages: state.messages,
        conversationId: state.conversationId,
      }),
    },
  ),
);
