import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { SendIcon, StopIcon } from './Icons';
import { normalize, novaTheme } from '../theme';

interface InputBarProps {
  inputText: string;
  isStreaming: boolean;
  onChangeText: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  onFocus: () => void;
}

export const InputBar = React.memo(
  ({
    inputText,
    isStreaming,
    onChangeText,
    onSend,
    onStop,
    onFocus,
  }: InputBarProps) => {
    const canSend = inputText.trim().length > 0 && !isStreaming;
    return (
      <View style={styles.toolbarContainer}>
        <View style={styles.inputToolbar}>
          <TextInput
            value={inputText}
            onChangeText={onChangeText}
            placeholder="Ask anything"
            placeholderTextColor={novaTheme.muted}
            style={styles.composer}
            multiline
            onFocus={onFocus}
          />
          {isStreaming ? (
            <Pressable onPress={onStop} style={styles.sendButton}>
              <StopIcon color="#fff" />
            </Pressable>
          ) : (
            <Pressable
              disabled={!canSend}
              onPress={onSend}
              style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
            >
              <SendIcon color="#fff" />
            </Pressable>
          )}
        </View>
        <Text style={styles.disclaimer}>
          Nova may make mistakes - verify important information.
        </Text>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  toolbarContainer: {
    borderTopColor: novaTheme.border,
    borderTopWidth: 1,
    paddingHorizontal: normalize(14),
    paddingTop: normalize(8),
  },
  inputToolbar: {
    alignItems: 'center',
    backgroundColor: novaTheme.surface,
    borderColor: novaTheme.border,
    borderRadius: normalize(20),
    borderWidth: 1.5,
    flexDirection: 'row',
    paddingLeft: normalize(14),
    paddingRight: normalize(6),
  },
  composer: {
    color: novaTheme.text,
    flex: 1,
    fontSize: normalize(14),
    maxHeight: normalize(120),
    minHeight: normalize(40),
    lineHeight: normalize(20),
    textAlign: 'left',
    textAlignVertical: 'center',
    includeFontPadding: false,
    paddingVertical: normalize(8),
  },
  sendButton: {
    alignItems: 'center',
    backgroundColor: novaTheme.text,
    borderRadius: normalize(15),
    height: normalize(30),
    justifyContent: 'center',
    width: normalize(30),
  },
  sendButtonDisabled: {
    backgroundColor: novaTheme.border,
  },
  disclaimer: {
    color: novaTheme.subtle,
    fontSize: normalize(10.5),
    marginTop: normalize(7),
    textAlign: 'center',
  },
});
