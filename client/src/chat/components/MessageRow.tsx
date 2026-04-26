import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BlinkingCursor } from './BlinkingCursor';
import { normalize, novaTheme } from '../theme';
import type { NovaMessage } from '../types';
import { ChatRole } from '../types';

interface MessageRowProps {
  message: NovaMessage;
  isStreaming: boolean;
}

export const MessageRow = React.memo(
  ({ message, isStreaming }: MessageRowProps) => {
    if (message.role === ChatRole.User) {
      return (
        <View style={styles.userBubbleContainer}>
          <View style={styles.userBubble}>
            <Text style={styles.userBubbleText}>{message.text}</Text>
          </View>
        </View>
      );
    }

    const paragraphs = message.text
      .split('\n\n')
      .filter(p => p.trim().length > 0);
    const parts = paragraphs.length > 0 ? paragraphs : [''];

    return (
      <>
        {parts.map((paragraph, index) => {
          const isLast = index === parts.length - 1;
          return (
            <View
              key={`${message.id}-${index}`}
              style={styles.aiBubbleContainer}
            >
              <View style={styles.aiBubble}>
                <Text style={styles.aiBubbleText}>
                  {paragraph}
                  {isStreaming && isLast ? <BlinkingCursor /> : null}
                </Text>
              </View>
            </View>
          );
        })}
      </>
    );
  },
);

const styles = StyleSheet.create({
  aiBubbleContainer: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: normalize(9),
    marginBottom: normalize(8),
  },
  userBubbleContainer: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: normalize(8),
  },
  aiBubble: {
    backgroundColor: novaTheme.aiBg,
    borderRadius: normalize(16),
    borderBottomLeftRadius: normalize(3),
    maxWidth: '84%',
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
  },
  userBubble: {
    backgroundColor: novaTheme.userBg,
    borderRadius: normalize(16),
    borderBottomRightRadius: normalize(3),
    maxWidth: '76%',
    paddingHorizontal: normalize(14),
    paddingVertical: normalize(10),
  },
  aiBubbleText: {
    color: novaTheme.aiFg,
    fontSize: normalize(14),
    lineHeight: normalize(22),
  },
  userBubbleText: {
    color: novaTheme.userFg,
    fontSize: normalize(14),
    lineHeight: normalize(21),
  },
});
