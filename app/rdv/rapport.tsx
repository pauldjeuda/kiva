import React, { useState } from 'react';
import { Banner, Btn, Card, Group, Row, Screen, Switch, T, useToast } from '@/components/ui';
import { cycleInfo, fmtDateIso } from '@/lib/cycle';
import { exportReportPdf, reportHtml } from '@/lib/services';
import { useApp } from '@/lib/store';

/** N-04 — Aperçu et export du rapport pour le médecin (choix des sections, PDF généré sur l'appareil). */
export default function Rapport() {
  const app = useApp();
  const toast = useToast();
  const [o, setO] = useState({ cycles: true, journal: false, preg: !!app.pregnancy, questions: true, rdv: true });
  const info = cycleInfo(app.periodDays);
  const tog = (k: keyof typeof o) => setO({ ...o, [k]: !o[k] });
  return (
    <Screen title="Rapport pour mon médecin" subtitle="Vous choisissez ce qui est inclus" backTo="/rdv/consultation" footer={<Btn label="Exporter en PDF" icon="picture-as-pdf" onPress={async () => { try { await exportReportPdf(reportHtml(app, o)); } catch { toast.show("L'export a échoué. Réessayez."); } }} />}>
      <Group>
        <Row title="Cycle et règles" sub="Dernières règles, durée moyenne" right={<Switch value={o.cycles} onChange={() => tog('cycles')} label="Inclure le cycle" />} />
        <Row title="Journal récent (14 jours)" sub="Humeur, énergie, symptômes. Désactivé par défaut" right={<Switch value={o.journal} onChange={() => tog('journal')} label="Inclure le journal" />} />
        <Row title="Grossesse" sub="Date de référence" right={<Switch value={o.preg} onChange={() => tog('preg')} label="Inclure la grossesse" />} />
        <Row title="Rendez-vous" right={<Switch value={o.rdv} onChange={() => tog('rdv')} label="Inclure les rendez-vous" />} />
        <Row title="Mes questions" right={<Switch value={o.questions} onChange={() => tog('questions')} label="Inclure mes questions" />} last />
      </Group>
      <Card tone="container"><T v="small">APERÇU</T>
        {o.cycles ? <T v="body">Cycle : dernières règles {info.lastStart ? fmtDateIso(info.lastStart.toISOString().slice(0, 10)) : '—'} • moyenne {info.hasData ? info.cycleLength + ' j' : '—'}</T> : null}
        {o.preg && app.pregnancy ? <T v="body">Grossesse : référence {fmtDateIso(app.pregnancy.date)}</T> : null}
        {o.rdv ? <T v="body">{app.rdvs.length} rendez-vous</T> : null}
        {o.questions ? <T v="body">{app.questions.filter((q) => !q.done).length} question(s)</T> : null}
      </Card>
      <Banner icon="lock-outline" text="Le PDF est généré sur votre téléphone. Vous décidez à qui l'envoyer, rien n'est transmis par KIVA." />
    </Screen>
  );
}
