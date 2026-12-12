import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { OnbScreen } from '@/components/onb';
import { Banner, Btn, Chip, Chips, Icon, T, IconName } from '@/components/ui';
import { Parcours, setState, useStore } from '@/lib/store';
import { C, R, S } from '@/theme';

const OPTS: { id: Parcours; icon: IconName; title: string; sub: string; adultOnly?: boolean }[] = [
  { id: 'cycle', icon: 'water-drop', title: 'Suivre mon cycle', sub: 'Règles, humeur et estimations' },
  { id: 'conception', icon: 'favorite-border', title: 'Je souhaite concevoir', sub: 'Fenêtre fertile estimée et préparation', adultOnly: true },
  { id: 'grossesse', icon: 'pregnant-woman', title: 'Je suis enceinte', sub: 'Semaine après semaine', adultOnly: true },
  { id: 'postpartum', icon: 'spa', title: "J'ai accouché", sub: 'Récupération et bien-être', adultOnly: true },
  { id: 'explorer', icon: 'menu-book', title: 'Explorer sans suivi', sub: 'Lire les contenus, sans rien saisir' },
];
/** E-03 — Choix du parcours + déclaration d'âge minimale (MIN-001). */
export default function ChoixParcours() {
  const r = useRouter();
  const sel = useStore((s) => s.parcours);
  const band = useStore((s) => s.ageBand);
  const minor = band === 'minor';
  return (
    <OnbScreen step="parcours" n={1} title="Quel est votre besoin aujourd'hui ?" subtitle="Vous pourrez changer à tout moment." footer={<Btn label="Continuer" disabled={!band} onPress={() => r.push('/onb/engagement' as never)} />}>
      <View style={{ gap: S.sm }}>
        <T v="labelMd">Votre tranche d'âge</T>
        <Chips>
          <Chip label="Moins de 18 ans" on={band === 'minor'} onPress={() => { setState({ ageBand: 'minor', parcours: sel === 'cycle' || sel === 'explorer' ? sel : 'cycle' }); }} />
          <Chip label="18 ans ou plus" on={band === 'adult'} onPress={() => setState({ ageBand: 'adult' })} />
        </Chips>
        <T v="small">Nous ne conservons que cette catégorie, sans pièce d'identité.</T>
      </View>
      {minor ? <Banner icon="info-outline" text="Pour les moins de 18 ans, KIVA propose le suivi du cycle et les contenus adaptés. Les autres parcours ne sont pas disponibles pour l'instant." /> : null}
      <View style={{ gap: S.md }}>
        {OPTS.map((o) => {
          const off = minor && o.adultOnly;
          const on = sel === o.id && !off;
          return (
            <Pressable key={o.id} disabled={off || !band} accessibilityRole="radio" accessibilityState={{ selected: on, disabled: off || !band }} accessibilityLabel={`${o.title}. ${o.sub}`} onPress={() => setState({ parcours: o.id })}
              style={{ flexDirection: 'row', gap: S.md, alignItems: 'center', padding: S.lg, borderRadius: R.lg, backgroundColor: on ? C.blush : C.surface, borderWidth: on ? 2 : 1, borderColor: on ? C.primary : C.outlineVariant, opacity: off || !band ? 0.45 : 1 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.primaryContainer, alignItems: 'center', justifyContent: 'center' }}><Icon name={o.icon} /></View>
              <View style={{ flex: 1 }}><T v="title">{o.title}</T><T v="muted" style={{ fontSize: 14 }}>{o.sub}</T></View>
              {on ? <Icon name="check-circle" color={C.primary} /> : null}
            </Pressable>
          );
        })}
      </View>
    </OnbScreen>
  );
}
