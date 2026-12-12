import { sendFeedback } from '@/lib/api';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FavButton, ReportSheet, Row2, ShareSheet } from '@/components/content';
import { Banner, Btn, Card, Chip, Chips, IconBtn, Screen, T, Tag, useToast } from '@/components/ui';
import { articleById, ARTICLES } from '@/lib/content';
import { todayIso } from '@/lib/cycle';
import { setState, uid, useApp } from '@/lib/store';
import { S } from '@/theme';

/** B-02 — Article / fiche santé (format du cahier 2.9 : résumé, fréquent, quand consulter, conseils, questions, sources). */
export default function ArticleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const a = articleById(id);
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [sh, setSh] = useState(false);
  const [rp, setRp] = useState(false);
  if (!a) return <Screen title="Contenu introuvable" backTo="/explorer"><Banner icon="info-outline" text="Ce contenu n'est pas disponible dans votre état actuel. Il a peut-être été retiré ou mis à jour." action={{ label: "Retour à l'exploration", onPress: () => r.replace('/explorer' as never) }} /></Screen>;
  const fav = `article-${a.id}`;
  const fb = app.feedback[a.id];
  const related = ARTICLES.filter((x) => x.cat === a.cat && x.id !== a.id).slice(0, 2);
  return (
    <Screen title={a.title} subtitle={`${a.category} • ${a.minutes} min de lecture`} backTo="/explorer" right={<View style={{ flexDirection: 'row', gap: S.sm }}><FavButton id={fav} /><IconBtn name="share" label="Partager" onPress={() => setSh(true)} /></View>}>
      {!a.reviewed ? <Banner icon="edit-note" tone="warn" text={a.reviewer ?? 'Brouillon éditorial — en attente de relecture médicale'} /> : <Tag label={a.reviewer ?? 'Relu'} tone="sage" />}
      <Card><T v="small">EN BREF</T><T v="bodyLg">{a.summary}</T></Card>
      <View style={{ gap: S.sm }}><T v="h2">Ce qui est fréquent</T><T v="bodyLg">{a.frequent}</T></View>
      <Card tone="blush"><T v="small">QUAND CONSULTER</T><T v="bodyLg">{a.consult}</T><Btn label="Voir les signes d'alerte" kind="secondary" small onPress={() => r.push('/alerte' as never)} /></Card>
      {a.tips.length ? <View style={{ gap: S.sm }}><T v="h2">Conseils pratiques</T>{a.tips.map((t) => <Row2 key={t} icon="check-circle" text={t} />)}</View> : null}
      {a.ask.length ? (
        <Card tone="sky"><T v="small">À DEMANDER À VOTRE PROFESSIONNEL</T>
          {a.ask.map((q) => <View key={q} style={{ gap: S.sm }}><T v="body">• {q}</T>
            <Chip label={app.questions.some((x) => x.text === q) ? 'Déjà dans mes questions' : 'Ajouter à mes questions'} icon="playlist-add" on={app.questions.some((x) => x.text === q)} onPress={() => { if (!app.questions.some((x) => x.text === q)) { setState({ questions: [...app.questions, { id: uid(), text: q, done: false }] }); toast.show('Ajouté à vos questions pour le prochain rendez-vous.'); } }} /></View>)}
        </Card>
      ) : null}
      <T v="small">{a.sources ?? ''}</T>
      <Card tone="container"><T v="label">Ce contenu vous a-t-il aidée ?</T>
        <Chips><Chip label="Oui" on={fb === true} icon="thumb-up" onPress={() => { sendFeedback(a.id, true); setState({ feedback: { ...app.feedback, [a.id]: true } }); toast.show('Merci pour votre retour.'); }} /><Chip label="Pas vraiment" on={fb === false} icon="thumb-down" onPress={() => { sendFeedback(a.id, false); setState({ feedback: { ...app.feedback, [a.id]: false } }); toast.show('Merci, nous en tenons compte.'); }} /></Chips>
        <Btn label="Signaler un problème" kind="ghost" small onPress={() => setRp(true)} />
      </Card>
      {related.length ? <View style={{ gap: S.sm }}><T v="h2">À lire aussi</T>{related.map((x) => <Card key={x.id} onPress={() => r.push(`/article/${x.id}` as never)}><T v="title">{x.title}</T><T v="small">{x.minutes} min</T></Card>)}</View> : null}
      <ShareSheet open={sh} onClose={() => setSh(false)} title={a.title} path={`/article/${a.id}`} />
      <ReportSheet open={rp} onClose={() => setRp(false)} refId={fav} title={a.title} />
    </Screen>
  );
}
export { todayIso };
