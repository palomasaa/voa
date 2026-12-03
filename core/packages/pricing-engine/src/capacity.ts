/**
 * Capacidade operacional: distribui as horas restantes de cada projeto
 * uniformemente pelas semanas até o prazo e compara com a capacidade faturável.
 */
import { billableHoursPerMonth } from './pricing';

export interface CapacitySettings {
  weeklyHours: number;        // 30
  billableRatio: number;      // ex.: 0.6 → 18 h/semana de execução
  maxParallelProjects: number;
  warnUtilization: number;    // ex.: 0.85
}

export interface Commitment {
  projectId: string;
  remainingHours: number;
  startsOn: string;  // ISO yyyy-mm-dd
  dueOn: string;     // ISO yyyy-mm-dd
}

export interface WeekLoad { weekStart: string; hours: number; utilization: number; projects: string[] }
export interface CapacityAlert { kind: 'sobrecarga' | 'atencao' | 'projetos_simultaneos' | 'prazo_incompativel'; weekStart?: string; projectId?: string; message: string }

const DAY = 86_400_000;
function mondayOf(iso: string): number {
  const t = Date.parse(iso + 'T00:00:00Z');
  const dow = (new Date(t).getUTCDay() + 6) % 7; // segunda = 0
  return t - dow * DAY;
}
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export function weeklyBillableHours(s: CapacitySettings): number {
  return Math.round(billableHoursPerMonth(s) * 12 / 52 * 100) / 100;
}

export function analyzeCapacity(s: CapacitySettings, commitments: Commitment[]): { weeks: WeekLoad[]; alerts: CapacityAlert[] } {
  const cap = weeklyBillableHours(s);
  const load = new Map<number, { hours: number; projects: Set<string> }>();
  const alerts: CapacityAlert[] = [];

  for (const c of commitments) {
    const start = mondayOf(c.startsOn);
    const end = mondayOf(c.dueOn);
    if (end < start) throw new RangeError(`projeto ${c.projectId}: prazo antes do início`);
    const weeks = Math.round((end - start) / (7 * DAY)) + 1;
    const perWeek = c.remainingHours / weeks;
    if (perWeek > cap) {
      alerts.push({ kind: 'prazo_incompativel', projectId: c.projectId,
        message: `Projeto ${c.projectId} exige ${perWeek.toFixed(1)} h/semana, acima da capacidade faturável de ${cap} h/semana, mesmo sem outros projetos.` });
    }
    for (let w = 0; w < weeks; w++) {
      const k = start + w * 7 * DAY;
      const cur = load.get(k) ?? { hours: 0, projects: new Set<string>() };
      cur.hours += perWeek;
      cur.projects.add(c.projectId);
      load.set(k, cur);
    }
  }

  const weeks = [...load.entries()].sort(([a], [b]) => a - b).map(([k, v]) => ({
    weekStart: iso(k), hours: Math.round(v.hours * 100) / 100,
    utilization: Math.round((v.hours / cap) * 1000) / 1000, projects: [...v.projects].sort(),
  }));

  for (const w of weeks) {
    if (w.utilization > 1) alerts.push({ kind: 'sobrecarga', weekStart: w.weekStart, message: `Semana de ${w.weekStart}: ${w.hours} h planejadas para ${cap} h faturáveis.` });
    else if (w.utilization >= s.warnUtilization) alerts.push({ kind: 'atencao', weekStart: w.weekStart, message: `Semana de ${w.weekStart} com ${Math.round(w.utilization * 100)}% da capacidade.` });
    if (w.projects.length > s.maxParallelProjects) alerts.push({ kind: 'projetos_simultaneos', weekStart: w.weekStart, message: `Semana de ${w.weekStart} com ${w.projects.length} projetos em paralelo (limite ${s.maxParallelProjects}).` });
  }
  return { weeks, alerts };
}
