import React from 'react';
import { Banner, Group, Row, Screen, Switch } from '@/components/ui';
import { setState, useApp } from '@/lib/store';

/** R-06 — Consentements, un par un, retirables à tout moment. */
export default function Consentements() {
  const app = useApp();
  const c = app.consents;
  const up = (p: Partial<typeof c>) => setState({ consents: { ...c, ...p } });
  return (
    <Screen title="Mes consentements" subtitle="Modifiables à tout moment" backTo="/profil/confidentialite">
      <Group>
        <Row title="Statistiques d'usage anonymes" sub="Aucune donnée de santé. Désactivé par défaut." right={<Switch value={c.analytics} onChange={(v) => up({ analytics: v })} label="Statistiques d'usage" />} />
        <Row title="Personnaliser les contenus" sub="Selon votre parcours, sur ce téléphone" right={<Switch value={c.personalize} onChange={(v) => up({ personalize: v })} label="Personnaliser les contenus" />} />
        <Row title="Sauvegarde chiffrée" sub={app.account.mode === 'account' ? 'Pour changer de téléphone sans perte' : 'Nécessite un compte'} right={<Switch value={c.sync && app.account.mode === 'account'} onChange={(v) => app.account.mode === 'account' && up({ sync: v })} label="Sauvegarde chiffrée" />} />
        <Row title="Sauvegarder aussi mes notes" sub={c.sync ? 'Notes libres, journal de grossesse, mesures. Consentement séparé.' : 'Active d\'abord la sauvegarde chiffrée'} right={<Switch value={!!c.notes && c.sync && app.account.mode === 'account'} onChange={(v) => app.account.mode === 'account' && c.sync && up({ notes: v })} label="Sauvegarder aussi mes notes" />} />
        <Row title="Rubriques sensibles" sub="Activité sexuelle, observations de fertilité" right={<Switch value={app.consentSensitive} onChange={(v) => setState({ consentSensitive: v })} label="Rubriques sensibles" />} last />
      </Group>
      <Banner icon="info-outline" text="Retirer la sauvegarde efface aussitôt la copie sur votre compte ; vos données restent sur ce téléphone. Pour les supprimer ici, utilisez « Supprimer mes données »." />
    </Screen>
  );
}
