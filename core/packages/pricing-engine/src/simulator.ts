/**
 * Simulador de serviços para o CLIENTE.
 * Recebe apenas campos públicos e devolve uma estimativa NÃO VINCULANTE.
 * Mesmo que o objeto de entrada contenha campos internos, a saída é montada
 * por lista branca: custos, horas e margens nunca aparecem no resultado.
 */

export interface PublicService {
  code: string;
  name: string;
  description: string;
  deliverables: string[];
  referencePriceCents: number;
  requires: string[];       // dependências obrigatórias
  recommends?: string[];    // dependências sugeridas
}

export interface QuoteLine { code: string; name: string; deliverables: string[]; referencePriceCents: number; addedBecause?: string }

export interface PublicQuote {
  lines: QuoteLine[];
  suggestions: { code: string; name: string; reason: string }[];
  estimatedTotalCents: number;
  disclaimer: string;
}

export const DISCLAIMER =
  'Estimativa de referência, não vinculante. O valor final depende da validação do escopo pela Consultoria Inteligente e será apresentado em proposta formal.';

export function simulateQuote(catalog: PublicService[], selectedCodes: string[]): PublicQuote {
  const byCode = new Map(catalog.map((s) => [s.code, s]));
  for (const c of selectedCodes) if (!byCode.has(c)) throw new Error(`serviço indisponível: ${c}`);

  const ordered: string[] = [];
  const reason = new Map<string, string>();
  const state = new Map<string, 'visiting' | 'done'>();

  const visit = (code: string, path: string[]) => {
    const s = byCode.get(code);
    if (!s) throw new Error(`dependência ${code} (exigida por ${path.at(-1)}) não está no catálogo ativo`);
    if (state.get(code) === 'done') return;
    if (state.get(code) === 'visiting') throw new Error(`dependência circular: ${[...path, code].join(' → ')}`);
    state.set(code, 'visiting');
    for (const dep of s.requires) {
      if (!selectedCodes.includes(dep) && !reason.has(dep)) reason.set(dep, `necessário para "${s.name}"`);
      visit(dep, [...path, code]);
    }
    state.set(code, 'done');
    ordered.push(code); // ordem topológica: pré-requisitos primeiro
  };
  for (const c of selectedCodes) visit(c, []);

  const lines: QuoteLine[] = ordered.map((code) => {
    const s = byCode.get(code)!;
    const line: QuoteLine = { code: s.code, name: s.name, deliverables: [...s.deliverables], referencePriceCents: s.referencePriceCents };
    if (reason.has(code)) line.addedBecause = reason.get(code);
    return line;
  });

  const inQuote = new Set(ordered);
  const suggestions = ordered.flatMap((code) => (byCode.get(code)!.recommends ?? [])
    .filter((r) => !inQuote.has(r) && byCode.has(r))
    .map((r) => ({ code: r, name: byCode.get(r)!.name, reason: `complementa "${byCode.get(code)!.name}"` })));
  const uniqueSuggestions = [...new Map(suggestions.map((s) => [s.code, s])).values()];

  return {
    lines,
    suggestions: uniqueSuggestions,
    estimatedTotalCents: lines.reduce((t, l) => t + l.referencePriceCents, 0),
    disclaimer: DISCLAIMER,
  };
}
