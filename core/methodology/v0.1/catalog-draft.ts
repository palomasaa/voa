/**
 * RASCUNHO do catálogo público de serviços — para validação da proprietária.
 * Os preços estão ZERADOS de propósito: preços de referência só serão
 * definidos depois de calcular custos reais com o motor de precificação
 * (regra inegociável: não fixar preços sem validação de custos).
 */
import type { PublicService } from '../../packages/pricing-engine/src/simulator';

export const catalogDraft: PublicService[] = [
  { code: 'CONS-EST', name: 'Consultoria estratégica', description: 'Sessões para definir objetivos, prioridades e organização financeira básica.',
    deliverables: ['Resumo da sessão', 'Plano de prioridades'], referencePriceCents: 0, requires: [] },
  { code: 'WPP-ORG', name: 'Organização de WhatsApp Business', description: 'Configuração de perfil comercial, catálogo, mensagens rápidas, etiquetas e horário.',
    deliverables: ['Perfil configurado', 'Mensagens rápidas', 'Guia de uso'], referencePriceCents: 0, requires: [] },
  { code: 'CARD-DIG', name: 'Cardápio digital', description: 'Cardápio com preços, acessível por link e QR code.',
    deliverables: ['Cardápio publicado', 'QR code', 'Instruções de atualização'], referencePriceCents: 0, requires: [], recommends: ['WPP-ORG'] },
  { code: 'CAT-DIG', name: 'Catálogo digital', description: 'Catálogo de produtos com preços e fotos.',
    deliverables: ['Catálogo publicado', 'Instruções de atualização'], referencePriceCents: 0, requires: ['WPP-ORG'] },
  { code: 'PRES-DIG', name: 'Estruturação de presença digital', description: 'Perfil de empresa no Google e redes principais com informações corretas.',
    deliverables: ['Perfis revisados', 'Checklist de manutenção'], referencePriceCents: 0, requires: [] },
  { code: 'LAND', name: 'Landing page', description: 'Página única com apresentação, produtos e contato.',
    deliverables: ['Página publicada', 'Domínio configurado'], referencePriceCents: 0, requires: ['PRES-DIG'] },
  { code: 'ORG-PROC', name: 'Organização de processos', description: 'Mapeamento e padronização das rotinas principais.',
    deliverables: ['Processos descritos', 'Checklists'], referencePriceCents: 0, requires: [] },
  { code: 'ORG-INFO', name: 'Organização de informações', description: 'Planilhas ou painéis para caixa, vendas e indicadores.',
    deliverables: ['Planilha ou painel configurado', 'Treinamento'], referencePriceCents: 0, requires: [] },
  { code: 'IMPL-FER', name: 'Implantação de ferramentas', description: 'Escolha e configuração de sistema de gestão, PDV ou backup.',
    deliverables: ['Ferramenta configurada', 'Treinamento'], referencePriceCents: 0, requires: ['ORG-PROC'] },
  { code: 'AUTO', name: 'Automação de tarefas', description: 'Automação de tarefas repetitivas entre ferramentas já em uso.',
    deliverables: ['Automação funcionando', 'Documentação'], referencePriceCents: 0, requires: ['IMPL-FER'] },
  { code: 'CRM', name: 'Estruturação de CRM', description: 'Cadastro e acompanhamento de clientes e oportunidades.',
    deliverables: ['CRM configurado', 'Treinamento'], referencePriceCents: 0, requires: ['ORG-INFO'], recommends: ['WPP-ORG'] },
  { code: 'IA-ORI', name: 'Orientação sobre ferramentas de IA', description: 'Orientação prática sobre uso seguro de IA no dia a dia do negócio.',
    deliverables: ['Sessão de orientação', 'Guia de uso'], referencePriceCents: 0, requires: [] },
];
