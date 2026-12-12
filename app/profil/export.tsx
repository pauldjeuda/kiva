import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Banner, Btn, Card, Field, Screen, T, useToast } from '@/components/ui';
import * as api from '@/lib/api';
import { exportJson, share } from '@/lib/services';
import { getState, useApp } from '@/lib/store';

/** R-11 — Exporter mes données. Sur ce téléphone : immédiat. Depuis le compte : confirmation par code, fichier préparé puis lien à usage unique (SEC-043). */
export default function Export() {
  const r = useRouter();
  const toast = useToast();
  const app = useApp();
  const remote = api.apiConfigured() && app.account.mode === 'account';
  const [step, setStep] = useState<'idle' | 'code' | 'wait'>('idle');
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const askCode = async () => { const x = await api.exportRequestCode(); if (!x.ok) { toast.show(x.error); return; } setStep('code'); setErr(null); toast.show('Un code de confirmation vient de vous être envoyé.'); };
  const run = async () => {
    const s = await api.exportStart(code); if (!s.ok) { setErr(s.error); return; }
    setStep('wait'); const d = await api.exportDownload(s.id); setStep('idle'); setCode('');
    if (!d.ok) { toast.show(d.error); return; }
    await share(d.json); api.track('export');
  };
  return (
    <Screen title="Exporter mes données" subtitle="Une copie lisible, à vous" backTo="/profil">
      <Card tone="sky"><T v="body">Vous recevez un fichier texte (JSON) avec tout ce que KIVA a enregistré. Le code de verrouillage n'est pas inclus.</T></Card>
      <Btn label="Exporter les données de ce téléphone" icon="download" onPress={async () => { try { await exportJson(getState()); } catch { toast.show("L'export a échoué."); } }} />
      {remote && step === 'idle' ? <Btn label="Exporter les données de mon compte" kind="secondary" icon="cloud-download" onPress={askCode} /> : null}
      {remote && step === 'code' ? <>
        <Field label="Code de confirmation (6 chiffres)" value={code} onChangeText={(t) => { setCode(t.replace(/\D/g, '').slice(0, 6)); setErr(null); }} keyboardType="numeric" error={err} />
        <Btn label="Préparer mon export" disabled={code.length < 6} onPress={run} />
        <Btn label="Annuler" kind="ghost" onPress={() => setStep('idle')} />
      </> : null}
      {step === 'wait' ? <Banner icon="hourglass-empty" text="Préparation de votre fichier…" /> : null}
      <Btn label="Rapport pour mon médecin (PDF)" kind="secondary" icon="picture-as-pdf" onPress={() => r.push('/rdv/rapport' as never)} />
      <Banner tone="warn" icon="warning-amber" text="Le fichier n'est pas chiffré : conservez-le ou partagez-le avec prudence. Le lien de téléchargement du compte ne fonctionne qu'une fois." />
    </Screen>
  );
}
