/**
 * Contenu éditorial LOCAL (jeu de développement, à remplacer par l'API du CMS — voir README).
 * Règle du cahier (C-03) : aucun contenu de santé n'est publié sans relecture qualifiée.
 * Les fiches marquées `reviewed: false` affichent « en attente de relecture médicale ».
 */
export const MOODS = ['Calme', 'Joyeuse', 'Irritable', 'Anxieuse', 'Triste', 'Fatiguée'];
export const ENERGY = ['Faible', 'Moyenne', 'Bonne'];
export const SYMPTOMS = ['Crampes', 'Maux de tête', 'Ballonnements', 'Sensibilité des seins', 'Nausées', 'Fatigue', 'Acné', 'Douleurs de dos', 'Variations d\'appétit', 'Troubles du sommeil'];
export const PAIN = ['Aucune', 'Légère', 'Modérée', 'Forte'];
export const PAIN_ZONES = ['Bas-ventre', 'Dos', 'Tête', 'Seins', 'Autre'];
export const SLEEP = ['Mal dormi', 'Moyen', 'Bien dormi'];
export const FERTILITY_OBS = ['Glaire abondante', 'Test d\'ovulation positif', 'Température relevée'];
export const PANTRY = ['Feuilles de manioc', 'Haricots rouges', 'Plantain mûr', 'Citron', 'Arachides', 'Poisson fumé', 'Tomates', 'Oignon', 'Œufs', 'Feuilles d\'amarante'];

export interface Ingredient { name: string; qty: number; unit: string; pantry?: string }
export interface Step { title: string; body: string; minutes?: number }
export interface Recipe {
  id: string; title: string; tags: { label: string; tone: 'sky' | 'blush' | 'sage' }[]; minutes: number; baseServings: number;
  review: string; note?: string; meal?: string; ingredients: Ingredient[]; steps: Step[];
}
export const RECIPES: Recipe[] = [
  {
    id: 'amarante', title: "Sauce d'amarante et citron", tags: [{ label: 'Riche en fer', tone: 'sky' }, { label: 'Budget doux', tone: 'blush' }],
    minutes: 20, baseServings: 4, review: 'Relu équipe nutrition', note: "Précaution grossesse : lavez soigneusement les feuilles à l'eau propre.",
    ingredients: [
      { name: "Feuilles d'amarante (folong)", qty: 2, unit: 'bottes' },
      { name: 'Poisson fumé', qty: 1, unit: 'moyen' },
      { name: 'Tomates mûres', qty: 3, unit: 'pièces' },
      { name: 'Oignon', qty: 1, unit: 'gros' },
      { name: 'Citron frais (jus)', qty: 1, unit: 'citron', pantry: 'Citron' },
    ],
    steps: [
      { title: 'Laver et couper les feuilles', body: "Lavez soigneusement les feuilles d'amarante à l'eau propre, puis coupez-les finement." },
      { title: 'Faire revenir les oignons et tomates', body: "Faites chauffer 2 cuillères d'huile rouge ou végétale à feu moyen, puis laissez fondre les tomates et oignons pendant 8 minutes sans brûler.", minutes: 8 },
      { title: 'Ajouter les feuilles et le poisson', body: 'Ajoutez le poisson fumé émietté et les feuilles. Laissez mijoter 8 minutes à couvert.', minutes: 8 },
      { title: 'Finir au citron', body: 'Hors du feu, pressez le citron frais sur la sauce et servez avec du plantain ou du manioc.' },
    ],
  },
  {
    id: 'haricots', title: 'Haricots rouges et plantain', tags: [{ label: 'Protéines', tone: 'sage' }, { label: 'Budget doux', tone: 'blush' }],
    minutes: 35, baseServings: 4, review: 'Hors ligne',
    ingredients: [
      { name: 'Haricots rouges (précuits)', qty: 2, unit: 'tasses', pantry: 'Haricots rouges' },
      { name: 'Plantain mûr', qty: 2, unit: 'pièces', pantry: 'Plantain mûr' },
      { name: 'Oignon', qty: 1, unit: 'gros' },
      { name: 'Tomates mûres', qty: 2, unit: 'pièces' },
    ],
    steps: [
      { title: 'Préparer les haricots', body: 'Rincez les haricots précuits et réservez le jus de cuisson.' },
      { title: 'Faire revenir la base', body: "Faites revenir l'oignon et les tomates 8 minutes dans un peu d'huile.", minutes: 8 },
      { title: 'Mijoter', body: 'Ajoutez les haricots et un peu de jus de cuisson. Mijotez 15 minutes à feu doux.', minutes: 15 },
      { title: 'Servir avec le plantain', body: 'Pelez et faites cuire le plantain mûr (poêle ou four), puis servez avec les haricots.', minutes: 10 },
    ],
  },
  {
    id: 'manioc', title: 'Feuilles de manioc et citron', tags: [{ label: 'Riche en fer', tone: 'sky' }, { label: 'Budget doux', tone: 'blush' }],
    minutes: 45, baseServings: 4, review: 'Hors ligne', note: 'Les feuilles de manioc doivent être bien cuites : ne les consommez jamais crues.',
    ingredients: [
      { name: 'Feuilles de manioc pilées', qty: 2, unit: 'bottes', pantry: 'Feuilles de manioc' },
      { name: 'Oignon', qty: 1, unit: 'gros' },
      { name: 'Citron frais (jus)', qty: 1, unit: 'citron', pantry: 'Citron' },
    ],
    steps: [
      { title: 'Cuire les feuilles', body: 'Faites bouillir les feuilles pilées 25 minutes, jusqu\'à ce qu\'elles soient bien tendres.', minutes: 25 },
      { title: "Ajouter l'oignon", body: "Ajoutez l'oignon émincé et laissez mijoter 10 minutes.", minutes: 10 },
      { title: 'Finir au citron', body: 'Hors du feu, ajoutez le jus de citron et servez chaud.' },
    ],
  },
];
export const recipeById = (id?: string) => RECIPES.find((r) => r.id === id);

export interface Food { id: string; title: string; subtitle: string; badge: string; text: string }
export const FOODS: Food[] = [
  { id: 'amarante', title: "Feuilles d'amarante", subtitle: 'Fiche aliment locale (Folong) • Disponible toute l\'année', badge: 'Riche en fer', text: "Les feuilles d'amarante apportent du fer végétal, du calcium et des folates utiles pendant les règles et la grossesse. Associez-les avec du citron pour favoriser l'absorption du fer." },
  { id: 'manioc', title: 'Feuilles de manioc', subtitle: 'Fiche aliment locale • Disponible toute l\'année', badge: 'Fer et fibres', text: "Les feuilles de manioc apportent du fer végétal, des fibres et de la vitamine C. Elles doivent toujours être bien cuites." },
  { id: 'haricots', title: 'Haricots rouges', subtitle: 'Fiche aliment locale • Conservation facile', badge: 'Protéines', text: "Les haricots rouges apportent des protéines végétales, du fer et des fibres, à petit prix. Associés à des céréales ou du plantain, ils composent un repas complet." },
  { id: 'plantain', title: 'Plantain mûr', subtitle: 'Fiche aliment locale • Disponible toute l\'année', badge: 'Énergie', text: "Le plantain mûr apporte de l'énergie, du potassium et des fibres. Cuit au four ou à la poêle avec peu d'huile, il accompagne bien les légumineuses." },
  { id: 'citron', title: 'Citron', subtitle: 'Fiche aliment locale • Disponible toute l\'année', badge: 'Vitamine C', text: "Le citron apporte de la vitamine C, qui aide le corps à mieux absorber le fer des légumes verts et des légumineuses. Pressez-le en fin de cuisson." },
];
export const foodById = (id?: string) => FOODS.find((f) => f.id === id);

export const DRAFT = 'Brouillon éditorial — en attente de relecture médicale';
export const CATEGORIES = [
  { id: 'cycle', label: 'Cycle et règles', icon: 'water-drop' },
  { id: 'conception', label: 'Conception', icon: 'favorite-border' },
  { id: 'grossesse', label: 'Grossesse', icon: 'pregnant-woman' },
  { id: 'postpartum', label: 'Après la naissance', icon: 'spa' },
  { id: 'sante', label: 'Santé féminine', icon: 'health-and-safety' },
  { id: 'nutrition', label: 'Nutrition', icon: 'restaurant' },
  { id: 'prevention', label: 'Prévention', icon: 'vaccines' },
  { id: 'bienetre', label: 'Sommeil, stress, activité', icon: 'self-improvement' },
] as const;

export interface Article {
  id: string; title: string; minutes: number; category: string; cat: string; summary: string; frequent: string; consult: string; tips: string[]; ask: string[];
  reviewed: boolean; reviewer?: string; sources?: string; parcours?: string[]; sensitive?: boolean; badge?: string;
}
const A = (id: string, title: string, cat: string, category: string, minutes: number, summary: string, frequent: string, consult: string, tips: string[], ask: string[], more: Partial<Article> = {}): Article =>
  ({ id, title, cat, category, minutes, summary, frequent, consult, tips, ask, reviewed: false, reviewer: DRAFT, sources: 'Sources : à compléter par l\'équipe éditoriale', ...more });
export const ARTICLES: Article[] = [
  A('duree-cycle', 'Pourquoi la durée du cycle varie', 'cycle', 'Cycle', 4, "En général, un cycle dure entre 21 et 35 jours. Le stress, la fatigue, un voyage ou une maladie peuvent décaler l'ovulation de quelques jours.", 'Une variation de quelques jours d\'un mois à l\'autre est fréquente.', "Demandez un avis médical si vos règles s'arrêtent plus de 3 mois, deviennent très abondantes ou s'accompagnent de fortes douleurs.", ['Notez vos dates de règles : votre propre historique est le meilleur repère.', 'Une estimation reste une estimation : elle ne remplace pas un avis médical.'], ['Mes cycles sont-ils dans la norme pour moi ?']),
  A('douleurs-regles', 'Douleurs pendant les règles', 'cycle', 'Cycle', 4, 'Des crampes au bas-ventre sont fréquentes au début des règles. Elles durent en général un à trois jours.', 'Crampes légères à modérées, parfois avec maux de dos ou de tête.', 'Consultez si la douleur vous empêche de faire vos activités, est nouvelle ou très forte, ou si elle ne passe pas.', ['La chaleur sur le ventre, le repos et une marche douce peuvent soulager.', 'Ne prenez pas de médicament sans avis d\'un professionnel ou d\'un pharmacien.'], ['Cette douleur est-elle habituelle ? Quelles causes écarter ?']),
  A('retard-regles', 'Un retard de règles : que faire ?', 'cycle', 'Cycle', 3, 'Les cycles varient. Un retard peut venir du stress, d\'un changement de rythme, de l\'allaitement, d\'une grossesse ou d\'autres causes.', 'Un retard occasionnel est fréquent.', 'Un professionnel de santé peut vous aider si le retard est inhabituel ou s\'accompagne de douleurs, de fièvre ou de saignements.', ['Notez la date de vos dernières règles et vos symptômes.', 'Un test de grossesse se fait en pharmacie ou en centre de santé.'], ['Quelles causes faut-il envisager dans mon cas ?']),
  A('spotting', 'Saignements entre les règles (spotting)', 'cycle', 'Cycle', 3, 'De petits saignements hors règles peuvent survenir, par exemple autour de l\'ovulation ou avec certaines contraceptions.', 'Quelques gouttes ou une traînée rosée, sans douleur.', 'Consultez si les saignements sont abondants, répétés, douloureux ou surviennent pendant une grossesse.', ['Dans l\'app, le spotting est noté à part : il ne démarre pas un nouveau cycle.'], ['D\'où viennent ces saignements ?']),
  A('fatigue-regles', 'Fatigue pendant les règles : quand consulter ?', 'cycle', 'Cycle', 3, "Une fatigue légère pendant les règles est fréquente. Elle peut être liée aux pertes de sang, au sommeil ou à l'alimentation.", 'Fatigue, baisse d\'énergie, envie de repos.', 'Consultez si la fatigue est intense, dure après les règles, ou si les règles sont très abondantes (changement de protection toutes les 1 à 2 heures).', ['Mangez des aliments riches en fer (feuilles, haricots) avec du citron.', 'Dormez suffisamment, hydratez-vous.'], ['Faut-il faire une analyse de sang ?']),
  A('fenetre-fertile', 'La fenêtre fertile, ce que l\'app peut (et ne peut pas) dire', 'conception', 'Conception', 4, "L'app estime une fenêtre fertile à partir de vos cycles. C'est une estimation : l'ovulation peut varier d'un cycle à l'autre.", 'Les estimations sont moins précises avec des cycles irréguliers ou peu de données.', "Un professionnel de santé peut vous aider si vous essayez de concevoir depuis longtemps ou si vos cycles sont très irréguliers.", ['N\'utilisez jamais cette estimation comme méthode de contraception.', 'Plus vous saisissez de cycles, plus l\'estimation s\'affine.'], ['Que puis-je faire pour mieux comprendre mon ovulation ?'], { parcours: ['conception'] }),
  A('consultation', 'Préparer une consultation avant la grossesse', 'conception', 'Conception', 3, "Notez vos dates de règles, vos symptômes et vos questions (acide folique, bilan avant grossesse). Apportez votre carnet de santé et vos examens.", 'Beaucoup de femmes ne savent pas quoi demander : préparer une liste aide.', "Si vous essayez de concevoir depuis longtemps, demandez conseil à un professionnel pour faire le point.", ['Listez vos médicaments et traitements en cours.', 'Parlez de vos antécédents et de ceux de votre famille.'], ['Quels examens avant d\'essayer de concevoir ?'], { parcours: ['conception'] }),
  A('quand-consulter', 'Quand demander un avis médical pour concevoir', 'conception', 'Conception', 3, "Repères généraux : un avis est souvent conseillé après 12 mois d'essais sans grossesse (6 mois après 35 ans), ou plus tôt en cas de cycles très irréguliers.", 'Chaque situation est différente.', 'Ces repères ne remplacent pas un avis médical personnalisé.', ['Venez à deux si vous avez un partenaire : les causes sont partagées.'], ['À partir de quand faire un bilan ?'], { parcours: ['conception'] }),
  A('habitudes-conception', 'Habitudes de vie avant une grossesse', 'conception', 'Conception', 4, "Une alimentation variée, de l'activité douce, du sommeil et l'arrêt du tabac et de l'alcool soutiennent la santé avant une grossesse.", 'Tout changement se fait à votre rythme, sans culpabilité.', 'Parlez à un professionnel de tout traitement en cours avant d\'essayer de concevoir.', ['Évitez les régimes stricts.', 'Ne prenez aucun complément ou plante sans avis médical.'], ['Dois-je prendre de l\'acide folique ?'], { parcours: ['conception'] }),
  A('semaine-20', 'Semaine 20 : à mi-parcours', 'grossesse', 'Grossesse', 4, "À mi-parcours, beaucoup de femmes sentent les mouvements du bébé. Une échographie du 2e trimestre est généralement proposée autour de cette période.", 'Appétit variable, léger essoufflement, premiers mouvements.', "Consultez sans attendre en cas de saignements, de fortes douleurs, de fièvre ou si vous ne sentez plus bouger votre bébé. Voir « Signes d'alerte ».", ['Mangez des aliments riches en fer.', 'Gardez une activité douce, comme la marche.'], ['Quels examens sont prévus à ce stade ?'], { parcours: ['grossesse'] }),
  A('valise', 'Préparer sa valise pour la maternité', 'grossesse', 'Grossesse', 3, "Préparez dès le 7e mois : carnet de santé, résultats d'examens, pagnes propres, serviettes absorbantes, layette et bonnet pour bébé.", 'Beaucoup de femmes préparent leur valise entre 32 et 36 SA.', 'Demandez à votre structure de santé la liste des affaires à apporter et ce qui est fourni sur place.', ['Rangez les documents dans une pochette facile à saisir.', 'Prévenez la personne qui vous accompagnera.'], ['Que faut-il apporter, que fournit la maternité ?'], { parcours: ['grossesse'] }),
  A('nausees', 'Nausées et fatigue du début de grossesse', 'grossesse', 'Grossesse', 3, 'Nausées, fatigue et sensibilité des seins sont fréquentes au premier trimestre et passent souvent vers la 14e semaine.', 'Nausées surtout le matin, aversions pour certaines odeurs.', 'Consultez si vous ne pouvez rien garder, perdez du poids, avez de la fièvre ou des douleurs fortes.', ['Fractionnez les repas, mangez lentement.', 'Buvez par petites gorgées.'], ['Que faire si les nausées persistent ?'], { parcours: ['grossesse'] }),
  A('alimentation-grossesse', 'Bien manger pendant la grossesse avec ce qu\'on a', 'grossesse', 'Grossesse', 4, 'Une alimentation variée (feuilles vertes, légumineuses, poisson bien cuit, fruits) soutient la grossesse, même avec un budget serré.', 'L\'appétit change d\'une semaine à l\'autre.', 'Parlez à un professionnel avant de prendre tout complément. Évitez les aliments crus ou peu cuits.', ['Lavez soigneusement fruits et légumes.', 'Cuisez bien viandes, poissons et œufs.'], ['Quels aliments dois-je éviter ?'], { parcours: ['grossesse'] }),
  A('recuperation', 'Récupération du corps après la naissance', 'postpartum', 'Après la naissance', 4, "Chaque corps récupère à son rythme. Des saignements (lochies) peuvent durer plusieurs semaines en diminuant. Le repos, l'hydratation et une alimentation variée aident.", 'Fatigue, douleurs de cicatrice, saignements qui diminuent.', "Consultez sans attendre en cas de saignements très abondants, de fièvre, de douleurs fortes, de mauvaise odeur des pertes ou de malaise.", ['Dormez quand le bébé dort, si possible.', 'Acceptez l\'aide concrète de vos proches.'], ['Ma récupération est-elle normale ?'], { parcours: ['postpartum'] }),
  A('allaitement', 'Allaitement : bases et difficultés fréquentes', 'postpartum', 'Après la naissance', 4, "Allaitement ou biberon : le plus important est un bébé nourri et une maman soutenue. Des difficultés (douleurs, peu de lait) se discutent avec un professionnel ou une conseillère.", 'Douleurs au début, montée de lait, fatigue.', "Consultez si le bébé ne prend pas de poids, refuse de téter, ou si vous avez de la fièvre avec un sein rouge et douloureux.", ['Cherchez une position confortable.', 'Demandez de l\'aide dès les premiers jours.'], ['Comment savoir si mon bébé boit assez ?'], { parcours: ['postpartum'] }),
  A('baby-blues', 'Baby blues et fatigue émotionnelle', 'postpartum', 'Après la naissance', 4, "Pleurs, irritabilité ou tristesse dans les jours qui suivent la naissance sont fréquents et passent souvent en quelques jours.", 'Variations d\'humeur, fatigue, inquiétude.', "Parlez à un professionnel si la tristesse dure plus de deux semaines, s'aggrave ou vous empêche de vous occuper de vous. Si vous avez des pensées de vous faire du mal, demandez de l'aide maintenant.", ['Parlez à une personne de confiance.', 'Demandez une aide concrète (repas, garde, ménage).'], ['Comment distinguer baby blues et dépression ?'], { parcours: ['postpartum'] }),
  A('corps-postpartum', 'Corps et image corporelle après la naissance', 'postpartum', 'Après la naissance', 3, "Votre corps a changé et continue de changer. Il n'y a aucune pression à « retrouver » une silhouette.", 'Ventre mou, vergetures, seins changeants.', 'Parlez à un professionnel si vous ressentez une grande détresse ou de la douleur.', ['Mangez à votre faim, de façon variée.', 'Évitez de vous comparer.'], [], { parcours: ['postpartum'] }),
  A('contraception-pp', 'Contraception après la naissance', 'postpartum', 'Après la naissance', 4, "Le retour de l'ovulation peut survenir avant le retour des règles. Plusieurs méthodes sont compatibles avec l'allaitement.", 'Beaucoup de femmes ne savent pas quand reprendre une contraception.', 'Prenez rendez-vous pour la consultation post-natale : un professionnel vous conseillera selon votre situation.', ['Ne vous fiez pas à l\'allaitement seul sans avis.'], ['Quelle méthode adaptée à l\'allaitement ?'], { parcours: ['postpartum'], sensitive: true }),
  A('exercices-pp', 'Reprendre une activité en douceur', 'postpartum', 'Après la naissance', 3, "Marche, respiration et exercices du périnée peuvent être repris progressivement, selon votre accouchement et l'avis du professionnel.", 'Fatigue, faiblesse du périnée.', 'Consultez si vous avez des douleurs, des fuites persistantes ou des saignements qui augmentent.', ['Commencez par de courtes marches.', 'Arrêtez en cas de douleur.'], ['À partir de quand reprendre le sport ?'], { parcours: ['postpartum'] }),
  A('contraception', 'Contraception et choix', 'sante', 'Santé féminine', 5, "Il existe plusieurs méthodes (préservatifs, pilules, injections, implants, stérilets…). Le bon choix dépend de votre santé, de vos projets et de votre confort.", 'Chaque méthode a des avantages et des limites.', 'Prenez rendez-vous pour parler des méthodes disponibles près de chez vous, de leurs effets et de leur coût. Ne changez jamais de méthode sans avis.', ['Seul un professionnel peut vous conseiller individuellement.', 'Le préservatif protège aussi des infections.'], ['Quelle méthode est adaptée à ma situation ?'], { sensitive: true }),
  A('ist', 'Infections et dépistage', 'sante', 'Santé féminine', 5, "Beaucoup d'infections se soignent bien et peuvent ne donner aucun signe. Le dépistage est un geste de santé, sans jugement.", 'Pertes, démangeaisons ou brûlures sont fréquentes et ne sont pas toujours graves.', 'Consultez en cas de pertes inhabituelles, de brûlures, de douleurs pendant les rapports ou après une prise de risque.', ['N\'essayez pas de vous soigner seule.'], ['Quels dépistages me conseillez-vous ?'], { sensitive: true }),
  A('sexualite', 'Sexualité et consentement', 'sante', 'Santé féminine', 4, "Le consentement est libre, clair et peut être retiré à tout moment. Les douleurs pendant les rapports ne sont pas normales et méritent d'être évoquées.", 'Le désir varie selon les périodes de la vie.', "En cas de douleurs répétées, de contrainte ou de violences, parlez-en à un professionnel ou appelez une ligne d'aide (voir « Besoin d'aide »).", ['Vous avez le droit de dire non, à tout moment.'], ['Pourquoi ai-je mal pendant les rapports ?'], { sensitive: true }),
  A('hygiene-intime', 'Hygiène intime et pertes', 'sante', 'Santé féminine', 3, "Le vagin se nettoie seul. Un savon doux à l'extérieur suffit. Les douches vaginales sont déconseillées.", 'Des pertes claires ou blanchâtres varient avec le cycle.', 'Consultez si les pertes changent de couleur ou d\'odeur, ou s\'accompagnent de démangeaisons ou de douleurs.', ['Portez des sous-vêtements en coton.'], [], { sensitive: true }),
  A('depistages', 'Dépistages et vaccination', 'prevention', 'Prévention', 4, "Le dépistage du cancer du col de l'utérus et la vaccination contre le HPV sont des gestes de prévention reconnus. Leur calendrier dépend des recommandations locales.", 'Un dépistage n\'est pas un diagnostic : il sert à repérer tôt.', 'Demandez à votre structure de santé les dépistages disponibles et leur coût.', ['Gardez votre carnet de vaccination à jour.'], ['Quel dépistage, à quel âge, où ?']),
  A('violences', 'Violences et contraintes : vous n\'êtes pas seule', 'sante', 'Violences et sécurité', 4, "Aucune violence n'est acceptable. Vous avez le droit d'être protégée et de demander de l'aide, de façon discrète.", 'Les violences peuvent être physiques, sexuelles, psychologiques ou économiques.', 'En danger immédiat, appelez les urgences. Sinon, une ligne d\'écoute ou une association peut vous conseiller.', ['Mettez en sécurité vos papiers et un numéro d\'urgence.', 'Quittez rapidement cet écran avec le bouton de sortie rapide.'], [], { sensitive: true }),
  A('adolescence', 'Premières règles et puberté', 'sante', 'Adolescence', 3, "Les premières règles arrivent le plus souvent entre 9 et 15 ans. Les premiers cycles sont souvent irréguliers.", 'Douleurs légères, humeur changeante, boutons.', 'Consultez si les règles ne sont pas apparues à 16 ans ou si les douleurs sont très fortes.', ['Gardez des protections dans votre sac.'], ['Mes règles sont-elles normales ?']),
  A('fer-feuilles', 'Fer et feuilles locales', 'nutrition', 'Nutrition', 3, "Associer des feuilles vertes (manioc, amarante) avec du citron aide le corps à mieux absorber le fer. Un repas varié reste la meilleure base pour limiter la fatigue.", 'Fatigue et pâleur sont fréquentes quand le fer est bas.', 'Parlez-en à un professionnel de santé en cas de grande fatigue persistante, de vertiges ou de pâleur marquée : une analyse peut être utile.', ['Pressez du citron en fin de cuisson.', 'Évitez le thé juste après les repas.'], ['Ai-je besoin d\'un bilan de fer ?']),
  A('budget-doux', 'Bien manger avec un petit budget', 'nutrition', 'Nutrition', 3, "Légumineuses, feuilles de saison et œufs offrent beaucoup de nutriments pour peu de dépenses. Acheter de saison et au marché aide.", 'Les prix varient selon la saison.', 'Un professionnel de santé peut vous aider si vous avez du mal à vous nourrir correctement.', ['Cuisinez en plus grande quantité et conservez au frais.'], []),
  A('sommeil-stress', 'Sommeil, stress et activité', 'bienetre', 'Bien-être', 3, "Un sommeil régulier, des pauses et une activité douce (marche, étirements) aident l'humeur et les douleurs de règles.", 'Le stress peut décaler les règles.', 'Parlez à un professionnel si le stress ou le manque de sommeil durent et pèsent sur votre quotidien.', ['Visez des heures de coucher régulières.', 'Respirez lentement 5 minutes.'], []),
];
export const articleById = (id?: string) => ARTICLES.find((a) => a.id === id);
export const articlesOf = (cat: string) => ARTICLES.filter((a) => a.cat === cat);

export const FAV_LABELS: Record<string, string> = {
  ...Object.fromEntries(RECIPES.map((r) => [`recette-${r.id}`, r.title])),
  ...Object.fromEntries(ARTICLES.map((a) => [`article-${a.id}`, a.title])),
  ...Object.fromEntries(FOODS.map((f) => [`aliment-${f.id}`, f.title])),
};
export const favRoute = (id: string) => (id.startsWith('recette-') ? `/recette/${id.slice(8)}` : id.startsWith('aliment-') ? `/aliment/${id.slice(8)}` : `/article/${id.slice(8)}`);

export interface SearchItem { id: string; kind: 'Recette locale' | 'Fiche santé' | 'Fiche aliment'; tone: 'sage' | 'sky' | 'surface'; title: string; blurb: string; to: string; favId?: string; text: string; sensitive?: boolean }
export const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const norm = normalize;
export const SEARCH_INDEX: SearchItem[] = [
  ...RECIPES.map((r): SearchItem => ({ id: `r-${r.id}`, kind: 'Recette locale', tone: 'sage', title: r.title, blurb: `${r.minutes} min • ${r.tags.map((t) => t.label).join(', ')}`, to: `/recette/${r.id}`, favId: `recette-${r.id}`, text: norm(`${r.title} ${r.tags.map((t) => t.label).join(' ')} ${r.ingredients.map((i) => i.name).join(' ')}`) })),
  ...ARTICLES.map((a): SearchItem => ({ id: `a-${a.id}`, kind: 'Fiche santé', tone: 'sky', title: a.title, blurb: a.summary.length > 110 ? a.summary.slice(0, 107) + '…' : a.summary, to: `/article/${a.id}`, favId: `article-${a.id}`, sensitive: a.sensitive, text: norm(`${a.title} ${a.summary} ${a.category}`) })),
  ...FOODS.map((f): SearchItem => ({ id: `f-${f.id}`, kind: 'Fiche aliment', tone: 'surface', title: f.title, blurb: f.text.length > 110 ? f.text.slice(0, 107) + '…' : f.text, to: `/aliment/${f.id}`, favId: `aliment-${f.id}`, text: norm(`${f.title} ${f.badge} ${f.text}`) })),
];
export const SUGGESTIONS = ['fer', 'règles douloureuses', 'allaitement', 'nausées', 'contraception', 'haricots'];

/** Le conseil du jour : stable pour la journée, tiré d'un ensemble validé (ACC-002/003). */
export const DAILY_TIPS = [
  { id: 't1', text: 'Buvez régulièrement de l\'eau propre, même sans soif.', article: 'sommeil-stress' },
  { id: 't2', text: 'Associez feuilles vertes et citron pour mieux profiter du fer.', article: 'fer-feuilles' },
  { id: 't3', text: 'Quelques minutes de marche douce font du bien au corps et à l\'humeur.', article: 'sommeil-stress' },
  { id: 't4', text: 'Notez une chose : votre journal aide à repérer vos propres repères.', article: 'duree-cycle' },
  { id: 't5', text: 'Vous avez le droit de demander de l\'aide, à tout moment.', article: 'violences' },
];
export const tipOfDay = (d = new Date()) => DAILY_TIPS[(d.getFullYear() * 366 + d.getMonth() * 31 + d.getDate()) % DAILY_TIPS.length];

export const FAQ = [
  { q: 'Mes données sont-elles envoyées sur Internet ?', a: "Par défaut non : vos données de suivi restent sur votre téléphone. Vous choisissez si vous voulez un compte et une sauvegarde." },
  { q: 'Les estimations sont-elles fiables ?', a: "Ce sont des estimations basées sur vos cycles. Elles sont plus précises quand vous avez saisi plusieurs cycles, et ne remplacent jamais un avis médical. Aucune période n'est « sûre »." },
  { q: 'Puis-je utiliser KIVA sans compte ?', a: 'Oui. Le mode invité donne accès à tout, sur cet appareil. Un compte permet seulement de sauvegarder et de changer de téléphone.' },
  { q: 'Que se passe-t-il si je perds mon téléphone ?', a: "Sans compte, les données sont perdues. Avec un compte et la sauvegarde activée, vous les retrouvez sur un nouvel appareil." },
  { q: 'Comment cacher l\'application ?', a: "Activez le mode discret et un code de verrouillage dans Profil > Sécurité : les libellés deviennent neutres et les rappels ne contiennent aucun mot sensible." },
  { q: 'Comment effacer mes données ?', a: "Profil > Suppression : vous pouvez effacer une partie (cycle, grossesse) ou tout, en un geste, avec confirmation." },
  { q: 'Comment signaler une erreur dans un contenu ?', a: "Sur chaque fiche, « Signaler un problème » transmet votre remarque à l'équipe éditoriale." },
  { q: 'KIVA remplace-t-elle un médecin ?', a: "Non. KIVA informe et aide à suivre, mais ne fait aucun diagnostic. En cas de doute, consultez un professionnel de santé." },
];
