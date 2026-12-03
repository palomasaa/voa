/** Tipos da metodologia de diagnóstico. Ver docs/METODOLOGIA.md. */

export type AnswerValue = string | string[] | number | boolean | null;

/** Condição de exibição ou de aplicabilidade de uma pergunta. */
export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { segment: string | string[] }
  | { diagnosticType: DiagnosticType | DiagnosticType[] }
  | { q: string; eq?: AnswerValue; in?: AnswerValue[]; includes?: string; gte?: number; lte?: number; answered?: boolean };

export type DiagnosticType = 'free' | 'essential' | 'complete' | 'onsite';
export type AnswerSource = 'declared' | 'verified';

export interface Option {
  value: string;
  label: string;
  /** Pontuação 0–4 na escala de maturidade. null = opção não pontua (ex.: "não sei"). */
  score: number | null;
}

export interface Question {
  code: string;
  text: string;
  dimension: string;
  indicator: string;
  objective: string;
  justification: string;
  type: 'single' | 'multi' | 'boolean' | 'number' | 'text';
  options?: Option[];
  /** Para 'multi': pontuação = mapeamento por quantidade de itens marcados (índice = qtd, valor máx. 4). */
  multiScore?: number[];
  /** Se false, a pergunta é apenas de contexto (não entra no cálculo). */
  scored: boolean;
  weight: number;
  /** Em quais diagnósticos a pergunta aparece. */
  usedIn: DiagnosticType[];
  showIf?: Condition;
  applicableIf?: Condition;
  /** Pode o respondente marcar "não se aplica"? */
  allowNotApplicable?: boolean;
  relatedRules?: string[];
}

export interface Indicator {
  code: string;
  dimension: string;
  name: string;
  /** Explicação em linguagem simples do que está sendo medido. */
  measures: string;
  weight: number;
  /** Descritores objetivos para os níveis 0 a 4 (índice = nível). */
  levels: [string, string, string, string, string];
}

export interface Dimension {
  code: string;
  name: string;
  weight: number;
}

export interface Methodology {
  version: string;
  status: 'pilot' | 'validated';
  /** Fração mínima de indicadores com dados para publicar o resultado de uma dimensão. */
  minDimensionCoverage: number;
  /** Índice geral só é calculado se a metodologia o habilitar após validação. */
  overallIndexEnabled: boolean;
  /** Normalização 0–100 exibida apenas se habilitada. */
  normalizeTo100: boolean;
  dimensions: Dimension[];
  indicators: Indicator[];
  questions: Question[];
}

export interface Answer {
  value: AnswerValue;
  notApplicable?: boolean;
  source: AnswerSource;
}

/** Respostas por código de pergunta. Pode haver versão declarada e verificada. */
export type AnswerSet = Record<string, { declared?: Answer; verified?: Answer }>;

export interface DiagnosticContext {
  type: DiagnosticType;
  segment: string;
}

export type ItemStatus = 'scored' | 'missing' | 'not_applicable' | 'hidden' | 'unscored_option';

export interface QuestionOutcome {
  code: string;
  status: ItemStatus;
  score: number | null;
  source: AnswerSource | null;
  weight: number;
}

export interface IndicatorResult {
  code: string;
  dimension: string;
  name: string;
  measures: string;
  /** Média ponderada 0–4 ou null se não há dados suficientes. */
  score: number | null;
  level: number | null;
  levelDescriptor: string | null;
  answered: number;
  applicable: number;
  verifiedShare: number;
}

export interface DimensionResult {
  code: string;
  name: string;
  status: 'ok' | 'insufficient_data' | 'not_assessed';
  score: number | null;
  score100: number | null;
  level: number | null;
  coverage: number;
  indicators: IndicatorResult[];
}

export interface DiagnosticResult {
  engineVersion: string;
  methodologyVersion: string;
  methodologyStatus: 'pilot' | 'validated';
  dimensions: DimensionResult[];
  overall: { score: number | null; reason: string };
  completeness: {
    applicableQuestions: number;
    answered: number;
    missing: string[];
    notApplicable: number;
    answeredPct: number;
    verifiedPct: number;
  };
  limitations: string[];
  questionOutcomes: QuestionOutcome[];
}
