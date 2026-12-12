/**
 * Données de santé EMBARQUÉES (fonctionnent hors ligne, sans compte).
 * ⚠ Contenu de démonstration : à valider par le comité médical avant publication (cahier D-11, 7.7).
 */
export type Level = 'urgence' | 'rapide' | 'prochain';
export interface AlertSign { id: string; ctx: AlertCtx; text: string; level: Level; action: string }
export type AlertCtx = 'grossesse' | 'postpartum' | 'perte' | 'cycle' | 'general';
export const ALERT_CTX: { id: AlertCtx; label: string; icon: string }[] = [
  { id: 'grossesse', label: 'Grossesse', icon: 'pregnant-woman' },
  { id: 'postpartum', label: 'Après la naissance', icon: 'spa' },
  { id: 'perte', label: 'Après une perte de grossesse', icon: 'favorite-border' },
  { id: 'cycle', label: 'Cycle et règles', icon: 'water-drop' },
];
const s = (id: string, ctx: AlertCtx, text: string, level: Level, action: string): AlertSign => ({ id, ctx, text, level, action });
export const ALERTS: AlertSign[] = [
  s('g1', 'grossesse', 'Saignement vaginal', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('g2', 'grossesse', 'Perte de liquide ou eau qui coule', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('g3', 'grossesse', 'Douleur intense au ventre', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('g4', 'grossesse', 'Maux de tête sévères avec troubles de la vue', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('g5', 'grossesse', 'Convulsions ou difficulté à respirer', 'urgence', 'Appelez les urgences immédiatement.'),
  s('g6', 'grossesse', 'Fièvre', 'rapide', 'Parlez à un professionnel de santé dans la journée.'),
  s('g7', 'grossesse', 'Le bébé bouge beaucoup moins que d\'habitude', 'rapide', 'Parlez à un professionnel de santé dans la journée.'),
  s('g8', 'grossesse', 'Gonflement soudain du visage ou des mains', 'rapide', 'Parlez à un professionnel de santé dans la journée.'),
  s('g9', 'grossesse', 'Nausées qui empêchent de boire ou manger', 'prochain', 'Parlez-en à votre professionnel lors du prochain rendez-vous, ou avant si cela dure.'),
  s('p1', 'postpartum', 'Saignement très abondant', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('p2', 'postpartum', 'Difficulté à respirer, douleur à la poitrine', 'urgence', 'Appelez les urgences immédiatement.'),
  s('p3', 'postpartum', 'Pensées de vous faire du mal ou de mettre fin à vos jours', 'urgence', 'Demandez de l\'aide maintenant : appelez ou ouvrez « Parler à quelqu\'un ».'),
  s('p4', 'postpartum', 'Fièvre', 'rapide', 'Parlez à un professionnel de santé dans la journée.'),
  s('p5', 'postpartum', 'Douleur ou gonflement d\'un mollet', 'rapide', 'Parlez à un professionnel de santé dans la journée.'),
  s('p6', 'postpartum', 'Pertes à odeur très forte', 'rapide', 'Parlez à un professionnel de santé dans la journée.'),
  s('p7', 'postpartum', 'Tristesse qui dure plus de deux semaines', 'prochain', 'Parlez-en à un professionnel ou à une personne de confiance.'),
  s('l1', 'perte', 'Saignement abondant', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('l2', 'perte', 'Douleur forte', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('l3', 'perte', 'Fièvre', 'rapide', 'Parlez à un professionnel de santé dans la journée.'),
  s('l4', 'perte', 'Détresse qui devient trop lourde', 'rapide', 'Vous n\'avez pas à porter cela seule : ouvrez « Parler à quelqu\'un ».'),
  s('c1', 'cycle', 'Douleur intense et soudaine', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('c2', 'cycle', 'Saignement très abondant avec malaise', 'urgence', 'Allez tout de suite dans une structure de soins.'),
  s('c3', 'cycle', 'Règles qui s\'arrêtent plus de 3 mois sans explication', 'prochain', 'Parlez-en à un professionnel lors d\'une prochaine consultation.'),
];
export const LEVELS: Record<Level, { label: string; msg: string; tone: 'blush' | 'warn' | 'sky' }> = {
  urgence: { label: 'Urgence immédiate', msg: 'Allez tout de suite dans une structure de soins ou appelez les urgences.', tone: 'blush' },
  rapide: { label: 'Consulter rapidement', msg: 'Parlez à un professionnel de santé dans la journée.', tone: 'warn' },
  prochain: { label: 'Consulter prochainement', msg: 'Parlez-en à votre professionnel lors du prochain rendez-vous.', tone: 'sky' },
};

export interface Resource { id: string; kind: 'urgence' | 'ecoute' | 'structure' | 'asso'; name: string; phone: string; zone: string; hours: string; verified: string }
/** ⚠ NUMÉROS DE DÉMONSTRATION — à vérifier avant mise en production (cahier D-11). */
export const RESOURCES: Resource[] = [
  { id: 'samu', kind: 'urgence', name: 'SAMU (urgences médicales)', phone: '119', zone: 'Cameroun', hours: '24 h / 24', verified: 'à vérifier' },
  { id: 'gen', kind: 'urgence', name: 'Numéro d\'urgence général', phone: '112', zone: 'Cameroun', hours: '24 h / 24', verified: 'à vérifier' },
  { id: 'violence', kind: 'ecoute', name: 'Ligne d\'aide violences', phone: '1510', zone: 'Cameroun', hours: 'à vérifier', verified: 'à vérifier' },
  { id: 'enfance', kind: 'ecoute', name: 'Ligne d\'écoute et de soutien', phone: '116', zone: 'Cameroun', hours: 'à vérifier', verified: 'à vérifier' },
  { id: 'hopital', kind: 'structure', name: 'Hôpital ou centre de santé le plus proche', phone: '', zone: 'Votre quartier', hours: '—', verified: 'à renseigner' },
];
export const KIND_LABEL: Record<Resource['kind'], string> = { urgence: 'Numéro d\'urgence', ecoute: 'Ligne d\'écoute', structure: 'Structure de santé', asso: 'Association' };

/** Fiches hebdomadaires de grossesse (SA 4–41) : structure du cahier 2.6.3. Brouillon éditorial. */
export interface WeekFiche { sa: number; brief: string; baby: string; body: string; tips: string; ask: string; fruit?: string }
const T1 = { baby: 'Les organes se mettent en place. Tout est encore très petit et fragile.', body: 'Fatigue, nausées, seins sensibles : fréquent, mais pas systématique.', tips: 'Mangez par petites quantités, reposez-vous, évitez alcool et tabac. Parlez à un professionnel avant tout médicament.', ask: 'Quelle date prévoyez-vous pour la première consultation ? Quels examens sont utiles maintenant ?' };
const T2 = { baby: 'Le bébé grandit vite, bouge et commence à entendre.', body: 'Moins de nausées pour beaucoup de femmes, ventre qui s\'arrondit, parfois maux de dos.', tips: 'Mangez des aliments riches en fer avec du citron, buvez de l\'eau propre, marchez doucement.', ask: 'Quels examens sont prévus ? Faut-il un complément de fer ?' };
const T3 = { baby: 'Le bébé prend du poids et se prépare à la naissance.', body: 'Essoufflement, gonflements légers, sommeil difficile, contractions d\'entraînement possibles.', tips: 'Reposez-vous, surélevez les jambes, préparez vos documents et votre valise.', ask: 'Où accoucher ? Que faire quand le travail commence ? Qui prévenir ?' };
const FRUITS: Record<number, string> = { 8: 'une framboise', 12: 'un citron vert', 16: 'un avocat', 20: 'une banane', 24: 'un épi de maïs', 28: 'une aubergine', 32: 'un ananas', 36: 'une papaye', 40: 'une pastèque' };
const BRIEFS: Record<number, string> = { 6: 'Le cœur commence à battre. Une première consultation peut être utile.', 12: 'Fin du 1er trimestre : le risque de fausse couche diminue et les nausées s\'apaisent souvent.', 20: 'À mi-parcours : premiers mouvements ressentis par beaucoup de femmes ; échographie souvent proposée.', 28: 'Début du 3e trimestre : le bébé réagit aux sons et à la lumière.', 36: 'Le bébé est presque prêt. Préparez la valise et le trajet.', 40: 'Le terme estimé est atteint. Chaque bébé arrive à son heure.' };
export const weekFiche = (sa: number): WeekFiche => {
  const t = sa <= 13 ? T1 : sa <= 27 ? T2 : T3;
  const base = Math.max(...Object.keys(FRUITS).map(Number).filter((k) => k <= sa), 8);
  return { sa, brief: BRIEFS[sa] ?? `Semaine ${sa} : ${sa <= 13 ? 'premier trimestre' : sa <= 27 ? 'deuxième trimestre' : 'troisième trimestre'}. Chaque grossesse avance à son rythme.`, ...t, fruit: FRUITS[base] };
};
export const WEEK_RANGE = { min: 4, max: 41 };
export const trimester = (sa: number) => (sa < 14 ? 1 : sa < 28 ? 2 : 3);

export interface Repere { id: string; sa: string; title: string; text: string }
/** Calendrier prénatal de repères — modifiable et à valider avec les protocoles nationaux (cahier 3.5). */
export const REPERES: Repere[] = [
  { id: 'cpn1', sa: 'Avant 14 SA', title: '1re consultation prénatale', text: 'Datation, bilan de santé, analyses de base, carnet de santé.' },
  { id: 'cpn2', sa: 'Vers 20–24 SA', title: '2e consultation', text: 'Suivi, tension, mouvements du bébé ; échographie souvent proposée.' },
  { id: 'cpn3', sa: 'Vers 28–32 SA', title: '3e consultation', text: 'Croissance du bébé, anémie, vaccination selon recommandations locales.' },
  { id: 'cpn4', sa: 'Vers 36 SA', title: '4e consultation', text: 'Position du bébé, projet d\'accouchement, signes du travail.' },
  { id: 'cpn5', sa: 'Autour du terme', title: 'Consultation de terme', text: 'Organisation de la naissance, que faire si le terme est dépassé.' },
];
export const BAG: { id: string; label: string; group: string }[] = [
  { id: 'carnet', label: 'Carnet de santé et pièce d\'identité', group: 'Documents' },
  { id: 'examens', label: 'Résultats d\'examens et échographies', group: 'Documents' },
  { id: 'pagnes', label: 'Pagnes propres et vêtements confortables', group: 'Pour vous' },
  { id: 'serviettes', label: 'Serviettes absorbantes', group: 'Pour vous' },
  { id: 'toilette', label: 'Savon, brosse à dents, serviette', group: 'Pour vous' },
  { id: 'layette', label: 'Layette, bonnet, couverture', group: 'Pour bébé' },
  { id: 'couches', label: 'Couches ou langes', group: 'Pour bébé' },
  { id: 'transport', label: 'Transport prévu et numéro à appeler', group: 'Organisation' },
  { id: 'proche', label: 'Personne à prévenir', group: 'Organisation' },
];
export const APPT_TYPES = ['Consultation prénatale', 'Échographie', 'Analyses', 'Vaccination', 'Consultation post-natale', 'Autre'];
export const PREG_SYMPTOMS = ['Nausées', 'Vomissements', 'Fatigue', 'Douleurs de dos', 'Gonflements', 'Crampes', 'Brûlures d\'estomac', 'Maux de tête'];
export const SEVERE_HINT = 'Un symptôme marqué « sévère » ouvre l\'écran d\'orientation.';

export interface PpAxis { id: string; title: string; icon: string; intro: string; points: string[]; caution: string; articles: string[] }
export const PP_AXES: PpAxis[] = [
  { id: 'recuperation', title: 'Récupération', icon: 'healing', intro: 'Votre corps a travaillé. Il récupère à son rythme, sans calendrier à respecter.', points: ['Repos : dormez quand le bébé dort si vous le pouvez.', 'Saignements : ils diminuent progressivement sur plusieurs semaines.', 'Cicatrice (périnée ou césarienne) : gardez-la propre et sèche, sans forcer.', 'Hydratation et repas simples, régulièrement.'], caution: 'Saignement très abondant, fièvre, forte douleur, pertes malodorantes : consultez sans attendre.', articles: ['recuperation'] },
  { id: 'corps', title: 'Corps et image corporelle', icon: 'accessibility-new', intro: 'Les changements sont normaux et ne demandent aucune pression.', points: ['Votre corps a changé et continue de changer.', 'Mangez à votre faim, de façon variée.', 'Évitez de vous comparer aux autres.'], caution: 'Si le regard sur votre corps vous fait beaucoup souffrir, parlez-en à une personne de confiance ou à un professionnel.', articles: ['corps-postpartum'] },
  { id: 'sexualite', title: 'Sexualité et contraception', icon: 'favorite-border', intro: 'La reprise est individuelle : aucune date universelle.', points: ['Reprenez quand vous êtes prête, physiquement et émotionnellement.', 'Le confort compte : parlez-en à votre partenaire.', 'L\'ovulation peut revenir avant les premières règles : parlez contraception à votre consultation post-natale.'], caution: 'Douleurs persistantes ou saignements après un rapport : consultez.', articles: ['contraception-pp'] },
  { id: 'allaitement', title: 'Allaitement', icon: 'child-friendly', intro: 'Allaitement, biberon ou les deux : un bébé nourri et une maman soutenue.', points: ['Cherchez une position confortable ; le bébé doit bien prendre le sein.', 'Les premiers jours peuvent être inconfortables.', 'Demandez de l\'aide tôt : sage-femme, infirmière, conseillère.'], caution: 'Fièvre avec un sein rouge et douloureux, ou bébé qui ne prend pas de poids : consultez.', articles: ['allaitement'] },
  { id: 'emotions', title: 'Santé émotionnelle', icon: 'sentiment-satisfied', intro: 'Fatigue, pleurs, inquiétude : fréquents dans les premiers jours. Ce n\'est pas un échec.', points: ['Parlez à une personne de confiance.', 'Demandez une aide concrète : repas, garde, ménage.', 'Si la tristesse dure ou s\'aggrave, parlez-en à un professionnel.'], caution: 'Si vous avez des pensées de vous faire du mal, demandez de l\'aide maintenant.', articles: ['baby-blues'] },
  { id: 'nutrition', title: 'Nutrition', icon: 'restaurant', intro: 'Des repas simples, avec ce que vous avez.', points: ['Légumineuses, feuilles vertes, œufs, poisson bien cuit.', 'Buvez régulièrement, surtout si vous allaitez.', 'Pas de régime strict.'], caution: 'Ne prenez aucun complément ni plante sans avis d\'un professionnel.', articles: ['fer-feuilles'] },
  { id: 'exercices', title: 'Exercices', icon: 'self-improvement', intro: 'Reprise prudente, à votre rythme.', points: ['Marche courte au début, puis plus longue.', 'Respiration profonde et exercices du périnée.', 'Arrêtez en cas de douleur.'], caution: 'Fuites persistantes, douleurs ou saignements qui augmentent : consultez.', articles: ['exercices-pp'] },
];
export const PP_PERIODS = [
  { until: 7, label: 'Premiers jours', text: 'Repos, douleur, saignements, premiers jours d\'allaitement.', axes: ['recuperation', 'allaitement'] },
  { until: 42, label: 'Jusqu\'à six semaines environ', text: 'Récupération, cicatrisation, consultation post-natale, fatigue, baby blues.', axes: ['recuperation', 'emotions', 'sexualite'] },
  { until: 90, label: 'De six semaines à trois mois', text: 'Reprise progressive, corps, sexualité, exercices, santé émotionnelle.', axes: ['corps', 'exercices', 'sexualite'] },
  { until: 9999, label: 'Au-delà', text: 'Bien-être durable, retour du cycle, sommeil, projets.', axes: ['emotions', 'nutrition'] },
];
export const EPDS_NOTE = 'Aucun questionnaire d\'auto-évaluation n\'est proposé tant qu\'un outil validé scientifiquement et adapté localement n\'a pas été choisi (cahier 2.7.3).';

export const PERTE_FORMS = ['Ma grossesse s\'est terminée', 'J\'ai perdu mon bébé', 'Fausse couche', 'Je préfère ne pas préciser'];
export const PERTE_THEMES = [
  { id: 'physique', title: 'Physique', icon: 'healing', intro: 'Ce qui peut se passer dans les jours et semaines suivants.', points: ['Saignements et douleurs qui diminuent progressivement.', 'Le retour des règles peut prendre quelques semaines.', 'Prenez soin de vous : repos, hydratation, repas simples.'], caution: 'Saignement abondant, fièvre ou douleur forte : consultez sans attendre.' },
  { id: 'emotions', title: 'Émotions', icon: 'favorite-border', intro: 'Chagrin, colère, culpabilité, solitude : il n\'y a pas de bonne façon de ressentir.', points: ['Vous pouvez pleurer, vous taire, ou parler.', 'Rien de ce qui s\'est passé n\'est de votre faute.', 'Vous pouvez demander du temps.'], caution: 'Si la détresse devient trop lourde, parlez à quelqu\'un maintenant.' },
  { id: 'proches', title: 'Proches', icon: 'groups', intro: 'Comment en parler, que dire ou ne pas dire.', points: ['Vous choisissez qui prévenir et quoi dire.', 'Vous pouvez demander à vos proches simplement d\'être là.', 'Votre partenaire peut vivre cette perte autrement.'], caution: 'Si vous vous sentez seule, des lignes d\'écoute existent.' },
  { id: 'reprise', title: 'Reprise', icon: 'update', intro: 'Retour du cycle, de la sexualité, du travail.', points: ['Le retour du cycle est individuel.', 'Un avis médical aide à décider quand envisager une nouvelle grossesse.', 'Rien ne presse.'], caution: 'Parlez-en à un professionnel avant de reprendre un projet de grossesse.' },
];
export const HABITS = ['Alimentation variée', 'Activité douce', 'Sommeil régulier', 'Pas de tabac', 'Pas d\'alcool', 'Consultation avant la grossesse', 'Acide folique (avis du professionnel)'];
export const SITUATIONS = [
  { id: 'contraception', label: 'Contraception hormonale' },
  { id: 'allaitement', label: 'Allaitement' },
  { id: 'postpartum', label: 'Post-partum récent' },
  { id: 'grossesse', label: 'Grossesse' },
  { id: 'menopause', label: 'Ménopause' },
];
