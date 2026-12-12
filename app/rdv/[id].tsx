import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { RdvForm } from '@/components/rdvform';
/** G-07 — Détail et édition d'un rendez-vous. */
export default function Edit() { const { id } = useLocalSearchParams<{ id: string }>(); return <RdvForm id={id} />; }
