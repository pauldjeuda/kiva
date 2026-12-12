import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Banner, Btn, Card, Progress, Screen, T, useToast } from '@/components/ui';
import { recipeById } from '@/lib/content';
import { S } from '@/theme';

/** B-05 — Mode cuisine : un pas à la fois, grands boutons, minuteur facultatif. */
export default function Cuisine() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rc = recipeById(id);
  const r = useRouter();
  const toast = useToast();
  const [i, setI] = useState(0);
  const [left, setLeft] = useState<number | null>(null);
  const tm = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  useEffect(() => () => clearInterval(tm.current), []);
  useEffect(() => { clearInterval(tm.current); setLeft(null); }, [i]);
  if (!rc) return <Screen title="Recette introuvable" backTo="/explorer"><Banner icon="info-outline" text="Cette recette n'est pas disponible." /></Screen>;
  const st = rc.steps[i];
  const startTimer = () => {
    setLeft((st.minutes ?? 0) * 60);
    clearInterval(tm.current);
    tm.current = setInterval(() => setLeft((x) => { if (x === null) return x; if (x <= 1) { clearInterval(tm.current); toast.show('Minuteur terminé.'); return 0; } return x - 1; }), 1000);
  };
  const last = i === rc.steps.length - 1;
  return (
    <Screen title={`Étape ${i + 1}/${rc.steps.length}`} subtitle={rc.title} backTo={`/recette/${rc.id}`} footer={<>
      <Btn label={last ? 'Terminer' : 'Étape suivante'} onPress={() => (last ? r.replace(`/recette/${rc.id}` as never) : setI(i + 1))} />
      {i > 0 ? <Btn label="Étape précédente" kind="secondary" onPress={() => setI(i - 1)} /> : null}
    </>}>
      <Progress value={(i + 1) / rc.steps.length} label="Progression de la recette" />
      <Card tone="sage"><T v="h1">{st.title}</T><T v="bodyLg" style={{ fontSize: 20, lineHeight: 30 }}>{st.body}</T></Card>
      {st.minutes ? (
        <View style={{ gap: S.sm }}>
          <Btn label={left === null ? `Lancer un minuteur de ${st.minutes} min` : left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Terminé'} icon="timer" kind="secondary" onPress={startTimer} />
        </View>
      ) : null}
    </Screen>
  );
}
