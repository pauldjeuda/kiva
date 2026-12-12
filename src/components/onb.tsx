import React, { useEffect } from 'react';
import { Screen } from './ui';
import { setState } from '../lib/store';
export function OnbScreen({ step, n, total = 6, title, subtitle, children, footer, back = true }: { step: string; n: number; total?: number; title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode; back?: boolean }) {
  useEffect(() => { setState({ onbStep: step }); }, [step]);
  return <Screen title={title} subtitle={subtitle} tag={`Étape ${n}/${total}`} back={back} backTo="/onb/bienvenue" footer={footer}>{children}</Screen>;
}
