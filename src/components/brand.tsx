import React from 'react';
import { View } from 'react-native';
import { C, F } from '../theme';
import { T } from './ui';
export const Logo = ({ size = 72 }: { size?: number }) => (
  <View accessibilityLabel="KIVA" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
    <T v="display" style={{ color: '#fff', fontSize: size * 0.5, lineHeight: size * 0.6, fontFamily: F.display }}>K</T>
  </View>
);
