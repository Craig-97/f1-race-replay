'use client';

import { ComponentProps } from 'react';
import { QUALIFYING_SESSION } from '~/lib/qualifying';
import { ReplayPlayer } from '../../replay/ReplayPlayer';
import { SessionParts } from '../../replay/ReplayStage';
import { PartClock } from '../PartClock';
import { PartCounter } from '../PartCounter';
import { PartMarks } from '../PartMarks';
import { QualifyingTower } from '../QualifyingTower';

const PARTS: SessionParts = {
  session: QUALIFYING_SESSION,
  counter: <PartCounter />,
  tower: <QualifyingTower />,
  clock: <PartClock />,
  marks: <PartMarks />
};

/* The replay player for qualifying and sprint qualifying */
export const QualifyingPlayer = (props: Omit<ComponentProps<typeof ReplayPlayer>, 'parts'>) => (
  <ReplayPlayer {...props} parts={PARTS} />
);
