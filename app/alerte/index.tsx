import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Btn, Card, Chip, Chips, Screen, T, Tag, useToast } from '@/components/ui';
import { QuickExit } from '@/components/help';
import { ALERTS, ALERT_CTX, AlertCtx, LEVELS, Level } from '@/lib/health';
import { call } from '@/lib/services';
import { setState, uid, useApp } from '@/lib/store';
import { S } from '@/theme';

/** U-01 — Signes d'alerte par contexte. Embarqué : fonctionne hors ligne, sans compte, sans consentement. */
export default function Alerte() {
  const { ctx } = useLocalSearchParams<{ ctx?: string }>();
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const def: AlertCtx = (ctx as AlertCtx) || (app.parcours === 'grossesse' ? 'grossesse' : app.parcours === 'postpartum' ? 'postpartum' : app.parcours === 'perte' ? 'perte' : 'cycle');
  const [c, setC] = useState<AlertCtx>(def);
  const list = ALERTS.filter((a) => a.ctx === c);
  return (
    <Screen title="Signes d'alerte" subtitle="Quand ne pas attendre" tag="Hors ligne" bandTone="#FDE0DD" right={<QuickExit />} back>
      <Card tone="blush"><T v="title">En cas de doute, consultez.</T><T v="body">Cette liste n'est pas un diagnostic. Si vous pensez que votre situation est grave, appelez ou allez dans une structure de soins.</T>
        <Btn label="J'ai un problème maintenant" icon="emergency" kind="danger" onPress={() => r.push('/alerte/urgence' as never)} /></Card>
      <Chips>{ALERT_CTX.map((x) => <Chip key={x.id} label={x.label} on={c === x.id} onPress={() => setC(x.id)} />)}</Chips>
      {(['urgence', 'rapide', 'prochain'] as Level[]).map((lv) => {
        const items = list.filter((a) => a.level === lv);
        if (!items.length) return null;
        const L = LEVELS[lv];
        return (
          <View key={lv} style={{ gap: S.sm }}>
            <Tag label={L.label} tone={lv === 'urgence' ? 'navy' : lv === 'rapide' ? 'blush' : 'sky'} />
            <T v="label">{L.msg}</T>
            {items.map((a) => (
              <Card key={a.id} tone={L.tone}>
                <T v="title">{a.text}</T><T v="body">{a.action}</T>
                {lv === 'urgence' ? <Btn label="Appeler le 119" icon="call" small onPress={() => call('119')} /> : null}
                {lv === 'prochain' ? <Btn label={app.questions.some((q) => q.text === a.text) ? 'Dans mes questions' : 'Ajouter à mes questions'} kind="secondary" small onPress={() => { if (!app.questions.some((q) => q.text === a.text)) { setState({ questions: [...app.questions, { id: uid(), text: a.text, done: false }] }); toast.show('Ajouté à vos questions pour le prochain rendez-vous.'); } }} /> : null}
              </Card>
            ))}
          </View>
        );
      })}
      <Btn label="Ressources et numéros" kind="secondary" icon="phone" onPress={() => r.push('/aide/ressources' as never)} />
      <Btn label="Parler à quelqu'un" kind="secondary" icon="support-agent" onPress={() => r.push('/alerte/detresse' as never)} />
      <T v="small">Contenu de démonstration : liste à valider par le comité médical et le protocole local avant publication.</T>
    </Screen>
  );
}
