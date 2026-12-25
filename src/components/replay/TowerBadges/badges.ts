import { TowerRow } from '~/lib/replay';

export interface TowerBadge {
  kind: 'penalty' | 'investigation' | 'fastest';
  /* Drawn in the badge; the fastest lap has an icon instead */
  text: string;
  /* Said, and its tooltip */
  label: string;
}

/* The name gives up its room to the badges, so only the first two show */
const MOST = 2;

const penaltyLabel = (penalty: string) => {
  if (penalty === 'DT') return 'Drive-through penalty to serve';
  if (penalty === 'SG') return 'Stop-go penalty to serve';
  return `${parseInt(penalty, 10)} second penalty to serve`;
};

/* What a car's row marks beside the name, the most pressing first */
export const badgesOf = ({
  penalty,
  investigated,
  fastest
}: Pick<TowerRow, 'penalty' | 'investigated' | 'fastest'>): TowerBadge[] => {
  const badges: TowerBadge[] = [];
  if (penalty) badges.push({ kind: 'penalty', text: penalty, label: penaltyLabel(penalty) });
  if (investigated) {
    badges.push({ kind: 'investigation', text: '!', label: 'Under investigation' });
  }
  if (fastest) badges.push({ kind: 'fastest', text: '', label: 'Fastest lap' });
  return badges.slice(0, MOST);
};
