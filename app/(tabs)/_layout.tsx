import React from 'react';
import { Tabs } from 'expo-router';
import { Icon, IconName } from '@/components/ui';
import { useStore } from '@/lib/store';
import { tabInfo } from '@/lib/nav';
import { C } from '@/theme';

export default function TabsLayout() {
  const parcours = useStore((s) => s.parcours);
  const discreet = useStore((s) => s.discreet);
  const four = tabInfo(parcours, discreet);
  const tab = (name: string, title: string, icon: IconName) => (
    <Tabs.Screen name={name} options={{ title, tabBarIcon: ({ color, focused }) => <Icon name={icon} color={focused ? C.primary : color} size={24} />, tabBarAccessibilityLabel: title }} />
  );
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: C.navy, tabBarInactiveTintColor: C.variant,
      tabBarActiveBackgroundColor: C.blush, tabBarStyle: { backgroundColor: C.surface, borderTopColor: C.outlineVariant, height: 64, paddingBottom: 6 },
      tabBarLabelStyle: { fontFamily: 'SourceSans3_600SemiBold', fontSize: 12 }, tabBarItemStyle: { borderRadius: 12, marginHorizontal: 2, marginTop: 4 },
      sceneStyle: { backgroundColor: C.bg },
    }}>
      {tab('accueil', 'Accueil', 'home')}
      {tab('cycle', discreet ? 'Agenda' : 'Cycle', 'calendar-today')}
      {tab('explorer', 'Explorer', 'menu-book')}
      {tab('parcours', four.label, four.icon)}
      {tab('profil', 'Profil', 'person')}
    </Tabs>
  );
}
