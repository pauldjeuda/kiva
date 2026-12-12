import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Btn, Card, Chip, Chips, Field, Icon, IconBtn, Sheet, T, Tag, useToast } from './ui';
import { share, copy } from '../lib/services';
import * as api from '../lib/api';
import { setState, toggleIn, uid, useApp } from '../lib/store';
import { todayIso } from '../lib/cycle';
import { Article } from '../lib/content';
import { C, S } from '../theme';

export function FavButton({ id }: { id: string }) {
  const app = useApp(); const toast = useToast();
  const on = app.favorites.includes(id);
  return <IconBtn name={on ? 'favorite' : 'favorite-border'} label={on ? 'Retirer des favoris' : 'Ajouter aux favoris'} onPress={() => { setState({ favorites: toggleIn(app.favorites, id) }); toast.show(on ? 'Retiré des favoris.' : 'Ajouté aux favoris.'); }} />;
}

/** B-11 — Partager : un contenu seul, sans lien avec le compte (PAR-001). */
export function ShareSheet({ open, onClose, title, path }: { open: boolean; onClose: () => void; title: string; path: string }) {
  const toast = useToast();
  const link = `kiva://${path.replace(/^\//, '')}`;
  return (
    <Sheet open={open} onClose={onClose} title="Partager">
      <T v="body">Seul ce contenu est partagé : jamais vos données, votre journal ni votre compte.</T>
      <Btn label="Partager via…" icon="share" onPress={() => { onClose(); share(`${title}\n${link}`); }} />
      <Btn label="Copier le lien" icon="link" kind="secondary" onPress={async () => { await copy(link); onClose(); toast.show('Lien copié.'); }} />
    </Sheet>
  );
}

const REASONS = ['Information incorrecte', 'Information dépassée', 'Texte difficile à comprendre', 'Autre'];
/** B-10 — Signaler un contenu (file d'attente locale, à brancher sur le back-office). */
export function ReportSheet({ open, onClose, refId, title }: { open: boolean; onClose: () => void; refId: string; title: string }) {
  const toast = useToast();
  const [reason, setReason] = useState<string | null>(null);
  const [text, setText] = useState('');
  return (
    <Sheet open={open} onClose={onClose} title="Signaler un problème" footer={<Btn label="Envoyer" disabled={!reason} onPress={() => {
      if (api.apiConfigured()) api.sendReport(refId, reason!, text).catch(() => undefined);
      setState((s) => ({ reports: [...s.reports, { id: uid(), ref: refId, reason: reason!, text, date: todayIso() }] }));
      setReason(null); setText(''); onClose(); toast.show("Merci. Votre signalement sera transmis à l'équipe éditoriale.");
    }} />}>
      <T v="body">« {title} »</T>
      <Chips>{REASONS.map((r) => <Chip key={r} label={r} on={reason === r} onPress={() => setReason(r)} />)}</Chips>
      <Field label="Précisions (facultatif)" value={text} onChangeText={setText} multiline />
    </Sheet>
  );
}

export function ArticleCard({ a }: { a: Article }) {
  const r = useRouter();
  return (
    <Card onPress={() => r.push(`/article/${a.id}` as never)} label={a.title}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Tag label={a.category} tone="sky" /><T v="small">{a.minutes} min</T></View>
      <T v="title">{a.title}</T>
      <T v="muted" numberOfLines={2}>{a.summary}</T>
    </Card>
  );
}
export const Row2 = ({ icon, text }: { icon: React.ComponentProps<typeof Icon>['name']; text: string }) => (
  <View style={{ flexDirection: 'row', gap: S.md }}><Icon name={icon} color={C.primary} size={20} /><T v="body" style={{ flex: 1 }}>{text}</T></View>
);
export { Pressable };
