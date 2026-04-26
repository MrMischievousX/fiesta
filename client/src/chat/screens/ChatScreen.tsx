import React, { useCallback, useMemo, useRef } from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  View,
  Text,
  InteractionManager,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import type { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InputBar } from '../components/InputBar';
import { MessageRow } from '../components/MessageRow';
import { NovaHeader } from '../components/NovaHeader';
import { QuickPrompts } from '../components/QuickPrompts';
import { useNovaChat } from '../hooks/useNovaChat';
import { normalize, novaTheme } from '../theme';
import type { NovaMessage } from '../types';
import { ChatRole } from '../types';

export const ChatScreen = () => {
  const {
    messages,
    inputText,
    setInputText,
    handleSend,
    handleStop,
    pickPrompt,
    bannerMessage,
    isStreaming,
    activeAssistantMessageId,
  } = useNovaChat();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<NovaMessage>>(null);
  const isAtBottomRef = useRef(true);
  const hasRenderedScreen = useRef(false);

  const showQuickPrompts = useMemo(
    () => messages.length === 0 && !isStreaming,
    [isStreaming, messages.length],
  );

  const scrollToBottom = useCallback((animated = true) => {
    listRef.current?.scrollToEnd({ animated });
  }, []);

  const onScroll = useCallback(
    ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentSize, layoutMeasurement, contentOffset } = nativeEvent;
      const distanceFromBottom =
        contentSize.height - layoutMeasurement.height - contentOffset.y;
      isAtBottomRef.current = distanceFromBottom < 32;
    },
    [],
  );

  const onContentSizeChange = useCallback(() => {
    if (!hasRenderedScreen.current) {
      InteractionManager.runAfterInteractions(() => {
        scrollToBottom(true);
      });

      hasRenderedScreen.current = true;
      return;
    }

    if (isAtBottomRef.current) {
      scrollToBottom(false);
    }
  }, [scrollToBottom]);

  const renderItem = useCallback(
    ({ item }: { item: NovaMessage }) => (
      <MessageRow
        message={item}
        isStreaming={
          item.role === ChatRole.Assistant &&
          item.id === activeAssistantMessageId
        }
      />
    ),
    [activeAssistantMessageId],
  );

  const onInputFocus = useCallback(() => {
    isAtBottomRef.current = true;
    setTimeout(() => scrollToBottom(false), 300);
  }, [scrollToBottom]);

  const onSendPress = useCallback(() => {
    isAtBottomRef.current = true;
    handleSend();
  }, [handleSend]);

  const onPickPrompt = useCallback(
    (prompt: string) => {
      isAtBottomRef.current = true;
      pickPrompt(prompt);
    },
    [pickPrompt],
  );

  const listFooter = useMemo(
    () => (showQuickPrompts ? <QuickPrompts onPick={onPickPrompt} /> : null),
    [showQuickPrompts, onPickPrompt],
  );

  return (
    <View
      style={[
        styles.safeArea,
        {
          paddingTop: insets.top || 0,
          paddingBottom: insets.bottom || 0,
        },
      ]}
    >
      <NovaHeader />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={normalize(8)}
        style={styles.container}
      >
        {bannerMessage ? (
          <View style={styles.banner}>
            <Text style={styles.bannerText}>{bannerMessage}</Text>
          </View>
        ) : null}
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          onScroll={onScroll}
          scrollEventThrottle={100}
          onContentSizeChange={onContentSizeChange}
          keyboardShouldPersistTaps="handled"
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={10}
          style={styles.listView}
          ListFooterComponent={listFooter}
        />
        <InputBar
          inputText={inputText}
          isStreaming={isStreaming}
          onChangeText={setInputText}
          onSend={onSendPress}
          onStop={handleStop}
          onFocus={onInputFocus}
        />
      </KeyboardAvoidingView>
    </View>
  );
};

const keyExtractor = (item: NovaMessage) => item.id;

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: novaTheme.bg,
    flex: 1,
  },
  container: {
    backgroundColor: novaTheme.bg,
    flex: 1,
  },
  banner: {
    backgroundColor: novaTheme.redSoft,
    borderRadius: normalize(10),
    marginHorizontal: normalize(14),
    marginTop: normalize(8),
    paddingHorizontal: normalize(12),
    paddingVertical: normalize(9),
  },
  bannerText: {
    color: novaTheme.red,
    fontSize: normalize(12.5),
    fontWeight: '500',
  },
  listView: {
    backgroundColor: novaTheme.bg,
    paddingHorizontal: normalize(16),
  },
  listContent: {
    paddingBottom: normalize(12),
    paddingTop: normalize(20),
  },
});
