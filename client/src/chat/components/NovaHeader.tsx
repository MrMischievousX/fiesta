import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { DotsIcon, LogoIcon, PlusIcon } from './Icons';
import { normalize, novaTheme } from '../theme';

const IconButton = ({
  children,
  onPress,
}: {
  children: React.ReactNode;
  onPress?: () => void;
}) => (
  <Pressable hitSlop={normalize(8)} onPress={onPress} style={styles.iconButton}>
    {children}
  </Pressable>
);

export const NovaHeader = React.memo(() => (
  <View style={styles.container}>
    <View style={styles.brandRow}>
      <View style={styles.logo}>
        <LogoIcon color={novaTheme.userFg} />
      </View>
      <Text style={styles.title}>AI Fiesta</Text>
    </View>

    <View style={styles.actions}>
      <IconButton>
        <PlusIcon color={novaTheme.text} />
      </IconButton>
      <IconButton>
        <DotsIcon color={novaTheme.text} />
      </IconButton>
    </View>
  </View>
));

const styles = StyleSheet.create({
  container: {
    backgroundColor: novaTheme.bg,
    borderBottomColor: novaTheme.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: normalize(16),
    paddingBottom: normalize(10),
    paddingTop: normalize(Platform.OS === 'android' ? 12 : 4),
  },
  brandRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: normalize(7),
  },
  logo: {
    alignItems: 'center',
    backgroundColor: novaTheme.text,
    borderRadius: normalize(8),
    height: normalize(26),
    justifyContent: 'center',
    width: normalize(26),
  },
  title: {
    color: novaTheme.text,
    fontSize: normalize(15),
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: normalize(12),
  },
  iconButton: {
    padding: normalize(2),
  },
});
