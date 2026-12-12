import { Parcours } from './store';
import type { IconName } from '../components/ui';
/** Le 4e onglet dépend de l'état du parcours (cahier 4.2.1) ; en mode discret, libellé neutre. */
export function tabInfo(p: Parcours, discreet: boolean): { label: string; icon: IconName } {
  if (discreet) return { label: 'Mon suivi', icon: 'spa' };
  switch (p) {
    case 'grossesse': return { label: 'Grossesse', icon: 'pregnant-woman' };
    case 'postpartum': return { label: 'Après', icon: 'spa' };
    case 'perte': return { label: 'Mon espace', icon: 'favorite-border' };
    case 'conception': return { label: 'Conception', icon: 'favorite-border' };
    default: return { label: 'Mon parcours', icon: 'explore' };
  }
}
export const PARCOURS_LABEL: Record<Parcours, string> = { cycle: 'Suivre mon cycle', conception: 'Conception', grossesse: 'Grossesse', postpartum: 'Après la naissance', perte: 'Mon espace', explorer: 'Explorer sans suivi' };
