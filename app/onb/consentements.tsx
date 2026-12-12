import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { OnbScreen } from '@/components/onb';
import { Banner, Btn, Card, Switch, T } from '@/components/ui';
import { getState, setState, useApp } from '@/lib/store';
import { S } from '@/theme';

/** E-05 — Consentements : données sensibles séparées des conditions d'utilisation (ONB-004). */
export default function Consentements() {
  const r = useRouter();
  const app = useApp();
  const [cgu, setCgu] = useState(false);
  const [sens, setSens] = useState(app.consentSensitive);
  const next = () => {
    setState({ consentSensitive: sens });
    // sans consentement aux données sensibles : exploration sans suivi (aucune saisie de santé)
    if (!sens && getState().parcours !== 'explorer') setState({ parcours: 'explorer' });
    r.push((sens && getState().parcours !== 'explorer' ? '/onb/questions' : '/onb/rappels') as never);
  };
  return (
    <OnbScreen step="consentements" n={3} title="Vos choix" subtitle="Chaque choix est séparé et modifiable à tout moment." footer={<Btn label="Continuer" disabled={!cgu} onPress={next} />}>
      <Card>
        <View style={{ flexDirection: 'row', gap: S.md, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 4 }}><T v="title">Conditions d'utilisation</T><T v="muted" style={{ fontSize: 14 }}>J'ai lu et j'accepte les conditions d'utilisation et la politique de confidentialité. (Obligatoire)</T></View>
          <Switch value={cgu} onChange={setCgu} label="Accepter les conditions d'utilisation" />
        </View>
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', gap: S.md, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 4 }}><T v="title">Données de santé sensibles</T><T v="muted" style={{ fontSize: 14 }}>J'autorise KIVA à enregistrer sur mon téléphone mes règles, symptômes et données de grossesse.</T></View>
          <Switch value={sens} onChange={setSens} label="Autoriser l'enregistrement des données de santé" />
        </View>
      </Card>
      {!sens ? <Banner icon="info-outline" text="Sans cette autorisation, vous pouvez lire tous les contenus, mais rien ne sera enregistré." /> : null}
      <Card>
        <View style={{ flexDirection: 'row', gap: S.md, alignItems: 'center' }}>
          <View style={{ flex: 1, gap: 4 }}><T v="title">Statistiques anonymes (facultatif)</T><T v="muted" style={{ fontSize: 14 }}>Compteurs agrégés, sans aucune donnée de santé ni contenu de journal.</T></View>
          <Switch value={app.consents.analytics} onChange={(v) => setState({ consents: { ...app.consents, analytics: v } })} label="Statistiques anonymes" />
        </View>
      </Card>
    </OnbScreen>
  );
}
