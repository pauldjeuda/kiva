import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Chip, Chips, Confirm, Screen, T, useToast } from '@/components/ui';
import * as api from '@/lib/api';
import { Field } from '@/components/ui';
import { eraseSensitive } from '@/lib/actions';
import { resetAll, setState, useApp } from '@/lib/store';

/** R-12 — Supprimer mes données ou mon compte : choix, confirmation, effet immédiat. */
export default function Suppression() {
  const app = useApp();
  const r = useRouter();
  const toast = useToast();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [what, setWhat] = useState<'cycle' | 'grossesse' | 'all' | null>(null);
  const label = { cycle: "l'historique du cycle", grossesse: 'les données de grossesse', all: 'toutes les données et mon compte' };
  return (
    <Screen title="Supprimer mes données" subtitle="Définitif, effet immédiat" backTo="/profil">
      <Card onPress={() => setWhat('cycle')} label="Supprimer l'historique du cycle"><T v="title">Historique du cycle</T><T v="muted">Règles, journal, statistiques.</T></Card>
      <Card onPress={() => setWhat('grossesse')} label="Supprimer les données de grossesse"><T v="title">Grossesse</T><T v="muted">Date, journal, rendez-vous, notes.</T></Card>
      <Card tone="blush" onPress={() => setWhat('all')} label="Tout supprimer"><T v="title">Tout supprimer</T><T v="muted">{app.account.mode === 'account' ? 'Données de ce téléphone et suppression du compte.' : 'Toutes les données de ce téléphone, retour au départ.'}</T></Card>
      {app.account.mode === 'account' && api.apiConfigured() ? <Field label="Mot de passe (requis pour supprimer le compte)" value={pw} onChangeText={(t) => { setPw(t); setErr(null); }} secure error={err} /> : null}
      <Banner icon="download" text="Pensez à exporter vos données avant." action={{ label: 'Exporter', onPress: () => r.push('/profil/export' as never) }} />
      <Confirm open={!!what} onClose={() => setWhat(null)} danger title="Confirmer la suppression" text={what ? `Vous allez supprimer ${label[what]}. Cette action est définitive.` : ''} confirmLabel="Supprimer" onConfirm={async () => { if (what === 'all') { if (api.apiConfigured() && app.account.mode === 'account') { const d = await api.deleteAccount(pw); if (!d.ok) { setErr(d.error); toast.show(d.error); return; } } resetAll(); r.replace('/' as never); } else if (what) { eraseSensitive(what); toast.show('Données supprimées.'); r.back(); } }} />
    </Screen>
  );
}
