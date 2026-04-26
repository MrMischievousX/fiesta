import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { NoConnectionIcon } from './Icons';
import { normalize, novaTheme } from '../theme';

const ICONS: Record<string, React.ReactNode> = {
  novaNoConnection: <NoConnectionIcon color="#fff" size={15} />,
};

const NovaToast = ({
  type,
  text1,
  text2,
}: {
  type: string;
  text1?: string;
  text2?: string;
}) => (
  <View style={styles.pill}>
    {ICONS[type] ? <View style={styles.icon}>{ICONS[type]}</View> : null}
    <View>
      {text1 ? <Text style={styles.title}>{text1}</Text> : null}
      {text2 ? <Text style={styles.subtitle}>{text2}</Text> : null}
    </View>
  </View>
);

export const novaToastConfig = {
  novaNoConnection: (props: { text1?: string; text2?: string }) => (
    <NovaToast type="novaNoConnection" {...props} />
  ),
};

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: novaTheme.text,
    borderRadius: normalize(24),
    elevation: 12,
    flexDirection: 'row',
    gap: normalize(8),
    paddingHorizontal: normalize(18),
    paddingVertical: normalize(11),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
  },
  icon: {
    opacity: 0.9,
  },
  title: {
    color: '#ffffff',
    fontSize: normalize(13.5),
    fontWeight: '600',
  },
  subtitle: {
    color: 'rgba(255,255,255,0.55)',
    fontSize: normalize(11.5),
    marginTop: normalize(1),
  },
});
