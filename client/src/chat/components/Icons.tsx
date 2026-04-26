import React from 'react';
import { G, Line, Path, Svg } from 'react-native-svg';

import { normalize } from '../theme';

interface IconProps {
  color: string;
  size?: number;
}

export const MenuIcon = ({ color, size = 18 }: IconProps) => {
  const s = normalize(size);
  return (
    <Svg width={s} height={s} viewBox="0 0 18 18" fill="none">
      <G stroke={color} strokeWidth="1.75" strokeLinecap="round">
        <Line x1="2" y1="4.5" x2="16" y2="4.5" />
        <Line x1="2" y1="9" x2="12" y2="9" />
        <Line x1="2" y1="13.5" x2="14" y2="13.5" />
      </G>
    </Svg>
  );
};

export const PlusIcon = ({ color, size = 18 }: IconProps) => {
  const s = normalize(size);
  return (
    <Svg width={s} height={s} viewBox="0 0 18 18" fill="none">
      <G stroke={color} strokeWidth="1.75" strokeLinecap="round">
        <Line x1="9" y1="2" x2="9" y2="16" />
        <Line x1="2" y1="9" x2="16" y2="9" />
      </G>
    </Svg>
  );
};

export const DotsIcon = ({ color, size = 18 }: IconProps) => {
  const s = normalize(size);
  return (
    <Svg width={s} height={s} viewBox="0 0 18 18" fill="none">
      <Path
        d="M4 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm6 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm6 0a1 1 0 1 1-2 0 1 1 0 0 1 2 0z"
        fill={color}
      />
    </Svg>
  );
};

export const SendIcon = ({ color, size = 16 }: IconProps) => {
  const s = normalize(size);
  return (
    <Svg width={s} height={s} viewBox="0 0 16 16" fill="none">
      <Path
        d="M8 13V3M8 3L3.5 7.5M8 3L12.5 7.5"
        stroke={color}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export const NoConnectionIcon = ({ color, size = 16 }: IconProps) => {
  const s = normalize(size);
  return (
    <Svg width={s} height={s} viewBox="0 0 16 16" fill="none">
      <Path
        d="M2 2l12 12"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <Path
        d="M8 12.5a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5z"
        fill={color}
      />
      <Path
        d="M1.5 6.2A9.1 9.1 0 0 1 6 4.1M10.3 4.5a9.1 9.1 0 0 1 4.2 1.7"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <Path
        d="M4.2 8.9A5 5 0 0 1 8 7.5c.65 0 1.27.12 1.85.33"
        stroke={color}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </Svg>
  );
};

export const LogoIcon = ({ color, size = 14 }: IconProps) => {
  const s = normalize(size);
  return (
    <Svg width={s} height={s} viewBox="0 0 16 16" fill="none">
      <Path
        d="M8 1L9.77 6.23L15 8L9.77 9.77L8 15L6.23 9.77L1 8L6.23 6.23Z"
        fill={color}
      />
    </Svg>
  );
};

export const StopIcon = ({ color, size = 10 }: IconProps) => {
  const s = normalize(size);
  return (
    <Svg width={s} height={s} viewBox="0 0 10 10" fill="none">
      <Path
        d="M1.5 2.5C1.5 1.948 1.948 1.5 2.5 1.5h5c.552 0 1 .448 1 1v5c0 .552-.448 1-1 1h-5a1 1 0 0 1-1-1v-5z"
        fill={color}
      />
    </Svg>
  );
};
