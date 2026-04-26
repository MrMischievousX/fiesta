import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { normalize, novaTheme, quickPrompts } from '../theme';

interface QuickPromptsProps {
  onPick: (prompt: string) => void;
}

export const QuickPrompts = React.memo(({ onPick }: QuickPromptsProps) => (
  <View style={styles.container}>
    <Text style={styles.heading}>How can I help?</Text>
    <Text style={styles.subheading}>Ask me anything.</Text>
    <View style={styles.chipContainer}>
      {quickPrompts.map(prompt => (
        <Pressable
          key={prompt}
          onPress={() => onPick(prompt)}
          style={styles.chip}
        >
          <Text style={styles.chipText}>{prompt}</Text>
        </Pressable>
      ))}
    </View>
  </View>
));

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingBottom: normalize(18),
    paddingHorizontal: normalize(16),
    paddingTop: normalize(16),
  },
  heading: {
    color: novaTheme.text,
    fontSize: normalize(20),
    fontWeight: '700',
    marginBottom: normalize(4),
  },
  subheading: {
    color: novaTheme.muted,
    fontSize: normalize(14),
    marginBottom: normalize(18),
  },
  chipContainer: {
    gap: normalize(8),
    width: '100%',
  },
  chip: {
    backgroundColor: novaTheme.surface,
    borderColor: novaTheme.border,
    borderRadius: normalize(11),
    borderWidth: 1,
    paddingHorizontal: normalize(13),
    paddingVertical: normalize(10),
  },
  chipText: {
    color: novaTheme.text,
    fontSize: normalize(13.5),
    lineHeight: normalize(18),
  },
});
