'use client';

import { useId, useState } from 'react';
import { CursorChart } from '~/components/charts';
import { countTicks, niceTicks } from '~/lib/charts';
import { formatPoints, SeasonDriver, SeasonRound } from '~/lib/season';
import { HEADING, PANEL } from '../constants';

interface DriverPointsProps {
  driver: Pick<SeasonDriver, 'code' | 'name' | 'teamColour' | 'pointsByRound'>;
  rounds: SeasonRound[];
}

/* A driver's championship points after each round, read with a cursor */
export const DriverPoints = ({ driver, rounds }: DriverPointsProps) => {
  // Next.js keeps visited pages alive but hidden, so ids can't be fixed
  const id = useId();
  const [round, setRound] = useState<number | null>(null);
  const values = [0, ...driver.pointsByRound];
  const steps = values.length;
  const domain = { min: 0, max: Math.max(1, ...values.map(value => value ?? 0)) };

  const textAt = (step: number) => {
    const points = values[step];
    const when = step === 0 ? 'Before the first round' : `Round ${step}, ${rounds[step - 1].name}`;
    if (points !== null) return `${when}: ${formatPoints(points)} points`;
    const raced = values.slice(1, step).some(value => value !== null);
    return `${when}: ${raced ? 'no points recorded' : 'not racing yet'}`;
  };

  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className={HEADING}>
        Points
      </h2>
      <div className={`${PANEL} flex flex-col gap-4 p-4 sm:p-6`}>
        {/* As tall as its longest text wraps to on a phone, so the chart doesn't move */}
        <p className="flex min-h-10 items-center text-sm text-pretty text-muted">
          {round === null ? 'Point at or tap the chart to read a round.' : textAt(round)}
        </p>
        <CursorChart
          title="Championship points"
          note="After each round"
          series={[
            {
              id: driver.code,
              label: driver.code,
              name: driver.name,
              colour: driver.teamColour,
              dashed: false,
              values
            }
          ]}
          steps={steps}
          domain={domain}
          xTicks={countTicks(steps, { first: 0 })}
          yTicks={niceTicks(domain)}
          cursor={round}
          onCursorChange={setRound}
          valueText={textAt}
          bigStep={5}
          className="h-56 sm:h-72"
        />
      </div>
    </section>
  );
};
