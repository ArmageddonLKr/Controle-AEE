// src/lib/utils/periodo.ts
// Helpers de período (semana segunda→domingo) para as observações.
import { format } from 'date-fns';
import { parseDataLocal } from './date';

export function paraISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}

/** Segunda a domingo da semana que contém a data (YYYY-MM-DD) */
export function semanaDe(iso: string): { inicio: string; fim: string } {
  const d = parseDataLocal(iso);
  const dow = (d.getDay() + 6) % 7; // segunda = 0
  const ini = new Date(d);
  ini.setDate(d.getDate() - dow);
  const fim = new Date(ini);
  fim.setDate(ini.getDate() + 6);
  return { inicio: paraISO(ini), fim: paraISO(fim) };
}

export function deslocarDias(iso: string, dias: number): string {
  const d = parseDataLocal(iso);
  d.setDate(d.getDate() + dias);
  return paraISO(d);
}

/** "de 15/12 a 21/12/2026" (ou "dia 15/12/2026" se for um dia só) */
export function rotuloPeriodo(inicio: string, fim: string): string {
  const a = parseDataLocal(inicio);
  const b = parseDataLocal(fim);
  if (inicio === fim) return `dia ${format(a, 'dd/MM/yyyy')}`;
  const mesmoAno = a.getFullYear() === b.getFullYear();
  return `de ${format(a, mesmoAno ? 'dd/MM' : 'dd/MM/yyyy')} a ${format(b, 'dd/MM/yyyy')}`;
}
