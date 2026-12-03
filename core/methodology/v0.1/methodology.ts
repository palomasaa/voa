/**
 * METODOLOGIA DE DIAGNÓSTICO — versão 0.1.0 (PILOTO, RASCUNHO PARA VALIDAÇÃO)
 *
 * Status: piloto. Pesos provisoriamente iguais (1) — não por presumir importância
 * igual, mas por ainda não haver dados para diferenciá-los. O índice geral está
 * DESLIGADO até a validação com empresas reais (ver docs/METODOLOGIA.md §Validação).
 *
 * Base conceitual (referências completas em docs/METODOLOGIA.md):
 *  - Sebrae/ABDI, Índice de Maturidade Digital dos Pequenos Negócios (escala 0–4 por item);
 *  - Cetic.br/CGI.br, TIC Empresas (módulos de uso de TIC, segurança e software);
 *  - ANPD, Guia de segurança da informação para agentes de tratamento de pequeno porte (2021).
 * As perguntas perguntam por PRÁTICAS observáveis ("você registra X?"), não por opinião,
 * para reduzir o viés de autodeclaração e permitir verificação presencial.
 */
import type { Indicator, Methodology, Option, Question } from '../../packages/diagnostic-engine/src/types';

const o = (value: string, label: string, score: number | null): Option => ({ value, label, score });
const NAO_SEI = o('nao_sei', 'Não sei responder', null);

type QIn = Omit<Question, 'scored' | 'weight' | 'usedIn'> & Partial<Pick<Question, 'scored' | 'weight' | 'usedIn'>>;
const ESS_COMP = ['essential', 'complete', 'onsite'] as const;
const ALL = ['free', 'essential', 'complete', 'onsite'] as const;
const q = (x: QIn): Question => ({ scored: true, weight: 1, usedIn: [...ESS_COMP], ...x });
const ind = (code: string, dimension: string, name: string, measures: string, levels: Indicator['levels']): Indicator =>
  ({ code, dimension, name, measures, weight: 1, levels });

const TEM_FUNCIONARIOS = { q: 'CTX-FUNC', in: ['1_5', '6_19', '20_mais'] };

export const methodology: Methodology = {
  version: '0.1.0',
  status: 'pilot',
  minDimensionCoverage: 0.5,
  overallIndexEnabled: false,
  normalizeTo100: false,
  dimensions: [
    { code: 'EST', name: 'Estratégia e modelo de negócio', weight: 1 },
    { code: 'ADM', name: 'Organização e gestão administrativa', weight: 1 },
    { code: 'FIN', name: 'Gestão financeira', weight: 1 },
    { code: 'OPE', name: 'Processos operacionais', weight: 1 },
    { code: 'COM', name: 'Gestão comercial e vendas', weight: 1 },
    { code: 'ATD', name: 'Atendimento e relacionamento com clientes', weight: 1 },
    { code: 'PES', name: 'Pessoas e organização do trabalho', weight: 1 },
    { code: 'TEC', name: 'Tecnologia e infraestrutura digital', weight: 1 },
    { code: 'DAD', name: 'Dados e indicadores', weight: 1 },
    { code: 'SEG', name: 'Segurança da informação e proteção de dados', weight: 1 },
    { code: 'INO', name: 'Inovação e capacidade de adaptação', weight: 1 },
  ],
  indicators: [
    ind('EST-PLAN', 'EST', 'Objetivos e planejamento', 'Se o negócio tem objetivos definidos e acompanha se está chegando lá.', [
      'Não há objetivos definidos para o negócio.',
      'Há intenções gerais, apenas na cabeça do dono.',
      'Há objetivos escritos, mas sem prazo ou acompanhamento.',
      'Há objetivos escritos com prazo, revisados ocasionalmente.',
      'Há objetivos com metas, prazos e revisão periódica com base em números.',
    ]),
    ind('EST-CLI', 'EST', 'Conhecimento do cliente e do mercado', 'Se o negócio sabe quem é seu cliente principal e quem são os concorrentes.', [
      'Não há clareza sobre quem é o cliente principal.',
      'O dono tem uma ideia intuitiva do cliente, sem nenhuma informação registrada.',
      'O perfil do cliente é conhecido, mas concorrentes e preços não são acompanhados.',
      'Perfil do cliente e principais concorrentes são conhecidos e observados de vez em quando.',
      'Perfil de cliente e concorrência são revisados regularmente e orientam decisões.',
    ]),
    ind('ADM-ROT', 'ADM', 'Rotinas administrativas', 'Se tarefas administrativas recorrentes têm responsável, prazo e registro.', [
      'Tarefas administrativas acontecem quando lembradas.',
      'Algumas tarefas têm dia certo, mas nada é registrado.',
      'Há agenda ou lista para as principais obrigações.',
      'Obrigações têm responsável, prazo e controle em ferramenta.',
      'Rotinas controladas e revisadas, com alertas automáticos de prazos.',
    ]),
    ind('ADM-DOC', 'ADM', 'Organização de documentos', 'Se documentos importantes são encontrados com facilidade e estão guardados com segurança.', [
      'Documentos se perdem ou ficam espalhados.',
      'Documentos em papel ou celular, sem organização definida.',
      'Documentos organizados em pastas, físicas ou digitais.',
      'Documentos digitalizados em pastas padronizadas e acessíveis a quem precisa.',
      'Documentos digitais organizados, com cópia de segurança e controle de acesso.',
    ]),
    ind('FIN-SEP', 'FIN', 'Separação entre finanças pessoais e da empresa', 'Se o dinheiro da empresa é separado do dinheiro pessoal.', [
      'Mesma conta e mesmo caixa para empresa e vida pessoal.',
      'Contas diferentes, mas misturadas no dia a dia.',
      'Contas separadas, com retiradas sem valor definido.',
      'Contas separadas e retirada (pró-labore) com valor definido.',
      'Separação total, pró-labore definido e revisado conforme resultado.',
    ]),
    ind('FIN-CX', 'FIN', 'Controle de caixa', 'Se entradas e saídas são registradas e se o dono sabe quanto pode gastar.', [
      'Entradas e saídas não são registradas.',
      'Registro parcial e irregular.',
      'Registro de entradas e saídas, sem conferência regular.',
      'Registro diário ou semanal, conferido com o banco.',
      'Fluxo de caixa registrado, conferido e projetado para as próximas semanas.',
    ]),
    ind('FIN-PRC', 'FIN', 'Formação de preço', 'Se o preço de venda considera custos, impostos, taxas e margem.', [
      'Preço definido sem nenhum cálculo.',
      'Preço copiado da concorrência.',
      'Preço considera apenas o custo do produto ou insumo.',
      'Preço considera custos, impostos e taxas de pagamento.',
      'Preço calculado com custos completos e margem, revisado periodicamente.',
    ]),
    ind('OPE-PROC', 'OPE', 'Padronização de processos', 'Se as atividades principais são feitas sempre do mesmo jeito, independente de quem faz.', [
      'Cada um faz do seu jeito; resultado varia muito.',
      'Existe um jeito habitual, mas só o dono sabe.',
      'Principais atividades combinadas verbalmente com a equipe.',
      'Principais atividades descritas (checklist, roteiro) e seguidas.',
      'Processos descritos, seguidos e revisados quando surgem problemas.',
    ]),
    ind('OPE-EST', 'OPE', 'Controle de estoque', 'Se o negócio sabe o que tem em estoque e quando repor.', [
      'Não há controle de estoque.',
      'Controle visual, sem registro.',
      'Registro manual (caderno ou planilha), atualizado irregularmente.',
      'Registro atualizado em sistema ou planilha, com contagem periódica.',
      'Estoque integrado às vendas, com ponto de reposição definido.',
    ]),
    ind('OPE-ALIM', 'OPE', 'Controle de produção e perecíveis', 'Se a cozinha controla validade, desperdício e padrão de preparo.', [
      'Não há controle de validade, desperdício ou padrão de preparo.',
      'Controle informal, baseado na memória da equipe.',
      'Validades etiquetadas, mas desperdício não é medido.',
      'Validades controladas e fichas técnicas para os principais itens.',
      'Fichas técnicas, controle de validade e desperdício medido e analisado.',
    ]),
    ind('COM-CAN', 'COM', 'Canais de venda', 'Por quais caminhos o cliente consegue comprar e se esses canais são organizados.', [
      'Vende apenas quando o cliente aparece, sem divulgação.',
      'Vende em um canal, com divulgação ocasional.',
      'Vende em mais de um canal, sem organização entre eles.',
      'Canais organizados, com catálogo ou cardápio atualizado.',
      'Canais integrados, com preços e disponibilidade consistentes entre eles.',
    ]),
    ind('COM-ACOMP', 'COM', 'Acompanhamento de vendas', 'Se o negócio sabe quanto vende, o quê e por qual canal.', [
      'Vendas não são registradas.',
      'Sabe-se só o total aproximado do dia ou mês.',
      'Vendas registradas, sem análise.',
      'Vendas registradas e analisadas por produto ou canal.',
      'Vendas analisadas regularmente e usadas para decidir compras e ações.',
    ]),
    ind('ATD-CAN', 'ATD', 'Organização do atendimento', 'Se o cliente recebe resposta rápida e consistente nos canais de contato.', [
      'Mensagens ficam sem resposta com frequência.',
      'Atende quando dá, pelo celular pessoal.',
      'Canal próprio da empresa, sem horário ou padrão de resposta.',
      'Canal da empresa com horário, respostas-padrão e informações organizadas.',
      'Atendimento organizado, com tempo de resposta acompanhado.',
    ]),
    ind('ATD-POS', 'ATD', 'Pós-venda e reclamações', 'Se o negócio registra reclamações e mantém contato depois da venda.', [
      'Reclamações não são tratadas.',
      'Reclamações resolvidas caso a caso, sem registro.',
      'Reclamações registradas, sem análise de causas.',
      'Reclamações registradas e causas corrigidas; algum contato pós-venda.',
      'Pós-venda planejado e reclamações analisadas para melhorar o negócio.',
    ]),
    ind('PES-FUN', 'PES', 'Funções e preparo da equipe', 'Se cada pessoa sabe o que deve fazer e recebe orientação para isso.', [
      'Funções indefinidas; todos fazem tudo sem orientação.',
      'Funções combinadas informalmente.',
      'Funções definidas, sem treinamento estruturado.',
      'Funções definidas e treinamento na entrada.',
      'Funções definidas, treinamento contínuo e conversa periódica de desempenho.',
    ]),
    ind('TEC-FER', 'TEC', 'Ferramentas de gestão', 'Que ferramentas digitais apoiam a gestão (vendas, estoque, finanças, agenda).', [
      'Nenhuma ferramenta; tudo de memória.',
      'Caderno ou papel.',
      'Planilhas ou aplicativos isolados.',
      'Sistema de gestão para as áreas principais.',
      'Sistemas integrados entre si (vendas, estoque, financeiro).',
    ]),
    ind('TEC-PRES', 'TEC', 'Presença digital', 'Se o cliente encontra informações corretas do negócio na internet.', [
      'O negócio não aparece na internet.',
      'Perfil em rede social com informações desatualizadas.',
      'Perfil ativo em pelo menos um canal, atualizado de vez em quando.',
      'Informações corretas e atualizadas (endereço, horário, catálogo) nos canais principais.',
      'Presença digital consistente, com resultados acompanhados.',
    ]),
    ind('DAD-IND', 'DAD', 'Uso de indicadores', 'Se números do negócio são acompanhados e usados para decidir.', [
      'Nenhum número é acompanhado.',
      'Só o saldo bancário é olhado.',
      'Alguns números acompanhados de forma irregular.',
      'Indicadores definidos e acompanhados mensalmente.',
      'Indicadores acompanhados com meta e usados para decisões.',
    ]),
    ind('DAD-CLI', 'DAD', 'Cadastro de clientes', 'Se o negócio guarda informações de clientes de forma organizada e permitida.', [
      'Não há cadastro de clientes.',
      'Contatos apenas no celular.',
      'Lista de clientes em planilha ou caderno.',
      'Cadastro em sistema, com histórico de compras.',
      'Cadastro com histórico, consentimento registrado e uso para relacionamento.',
    ]),
    ind('SEG-BKP', 'SEG', 'Cópias de segurança e acessos', 'Se os dados do negócio sobreviveriam à perda de um celular ou computador.', [
      'Não há cópia de segurança; senhas compartilhadas livremente.',
      'Cópia ocasional e manual.',
      'Cópia automática de parte dos dados.',
      'Cópia automática dos dados importantes e senhas individuais.',
      'Cópias testadas, senhas individuais com verificação em duas etapas.',
    ]),
    ind('SEG-LGPD', 'SEG', 'Proteção de dados pessoais', 'Se dados de clientes e funcionários são coletados e guardados com cuidado (LGPD).', [
      'Não sabe quais dados pessoais coleta.',
      'Coleta dados sem informar a finalidade.',
      'Sabe quais dados coleta, sem regras de acesso ou descarte.',
      'Informa a finalidade e restringe o acesso aos dados.',
      'Finalidade informada, acesso restrito, descarte definido e canal para o titular.',
    ]),
    ind('INO-ADAP', 'INO', 'Melhoria e adaptação', 'Se o negócio testa mudanças e aprende com elas.', [
      'Nada mudou nos últimos 12 meses.',
      'Mudanças só quando forçadas por problema.',
      'Algumas mudanças por iniciativa própria, sem avaliar resultado.',
      'Mudanças planejadas e avaliadas depois.',
      'Testes frequentes de melhorias, com resultado medido.',
    ]),
  ],
  questions: [
    // ---------------- Contexto (não pontuam) ----------------
    q({ code: 'CTX-SEG', text: 'Qual é o ramo principal do seu negócio?', dimension: 'EST', indicator: 'EST-CLI', type: 'single', scored: false, usedIn: [...ALL],
      objective: 'Direcionar o questionário ao segmento.', justification: 'Perguntas operacionais mudam conforme o ramo.',
      options: [o('comercio', 'Comércio / loja', null), o('alimentacao', 'Alimentação (restaurante, lanchonete, café)', null), o('servicos', 'Serviços', null), o('outro', 'Outro', null)] }),
    q({ code: 'CTX-FUNC', text: 'Quantas pessoas trabalham no negócio além de você?', dimension: 'PES', indicator: 'PES-FUN', type: 'single', scored: false, usedIn: [...ALL],
      objective: 'Identificar o porte e a aplicabilidade das perguntas sobre equipe.', justification: 'Sem equipe, perguntas sobre funções e treinamento não se aplicam.',
      options: [o('0', 'Nenhuma, trabalho sozinho(a)', null), o('1_5', '1 a 5', null), o('6_19', '6 a 19', null), o('20_mais', '20 ou mais', null)] }),
    q({ code: 'CTX-TEMPO', text: 'Há quanto tempo o negócio funciona?', dimension: 'EST', indicator: 'EST-PLAN', type: 'single', scored: false, usedIn: [...ALL],
      objective: 'Contextualizar o estágio do negócio.', justification: 'Negócios novos e antigos têm prioridades diferentes.',
      options: [o('menos_1', 'Menos de 1 ano', null), o('1_3', '1 a 3 anos', null), o('3_10', '3 a 10 anos', null), o('mais_10', 'Mais de 10 anos', null)] }),
    q({ code: 'CTX-DIF', text: 'Quais são hoje as maiores dificuldades do negócio? (marque até 3)', dimension: 'EST', indicator: 'EST-PLAN', type: 'multi', scored: false, usedIn: [...ALL],
      objective: 'Registrar a percepção do dono sobre os problemas.', justification: 'Confrontar percepção com evidências evita recomendar o que não é prioridade.',
      options: [o('vendas', 'Vender mais / atrair clientes', null), o('caixa', 'Falta de dinheiro em caixa', null), o('tempo', 'Falta de tempo / sobrecarga', null), o('equipe', 'Equipe', null),
        o('organizacao', 'Desorganização', null), o('precos', 'Definir preços', null), o('atendimento', 'Atendimento / mensagens', null), o('tecnologia', 'Usar tecnologia', null)] }),

    // ---------------- Estratégia ----------------
    q({ code: 'EST-01', text: 'O negócio tem objetivos para os próximos 12 meses escritos em algum lugar?', dimension: 'EST', indicator: 'EST-PLAN', type: 'single', usedIn: [...ALL],
      objective: 'Verificar se há direção definida.', justification: 'Sem objetivo, não há como priorizar melhorias.', relatedRules: ['R-EST-01'],
      options: [o('nao', 'Não', 0), o('cabeca', 'Tenho na cabeça, não escritos', 1), o('escritos', 'Escritos, sem prazo', 2), o('prazo', 'Escritos e com prazo', 3), o('acompanho', 'Escritos, com prazo, e acompanho com números', 4)] }),
    q({ code: 'EST-02', text: 'Você sabe descrever quem é o cliente que mais compra de você e quais são seus 3 principais concorrentes?', dimension: 'EST', indicator: 'EST-CLI', type: 'single',
      objective: 'Avaliar o conhecimento de público e concorrência.', justification: 'Ações de venda e comunicação dependem de saber para quem vender.',
      options: [o('nao', 'Não', 0), o('intuicao', 'Tenho uma ideia, mas nunca parei para pensar', 1), o('cliente', 'Sei o cliente, não acompanho concorrentes', 2), o('ambos', 'Sei os dois e observo de vez em quando', 3), o('reviso', 'Sei os dois e reviso regularmente', 4), NAO_SEI] }),

    // ---------------- Administração ----------------
    q({ code: 'ADM-01', text: 'Como você controla prazos de pagamentos, impostos e obrigações do negócio?', dimension: 'ADM', indicator: 'ADM-ROT', type: 'single', usedIn: [...ALL],
      objective: 'Avaliar rotinas administrativas.', justification: 'Esquecimentos geram multas e juros evitáveis.', relatedRules: ['R-ADM-01'],
      options: [o('memoria', 'De memória', 0), o('lembro', 'Tenho dias certos, sem anotação', 1), o('agenda', 'Agenda ou lista', 2), o('ferramenta', 'Ferramenta com responsável e prazo', 3), o('alertas', 'Ferramenta com alertas automáticos', 4)] }),
    q({ code: 'ADM-02', text: 'Se você precisasse hoje do contrato de aluguel ou de uma nota de compra de 6 meses atrás, em quanto tempo encontraria?', dimension: 'ADM', indicator: 'ADM-DOC', type: 'single',
      objective: 'Medir a organização documental por um teste prático.', justification: 'Tempo de busca revela o nível real de organização.',
      options: [o('nao_acharia', 'Provavelmente não encontraria', 0), o('horas', 'Levaria horas', 1), o('minutos_papel', 'Alguns minutos, em pastas de papel', 2), o('minutos_digital', 'Alguns minutos, em pastas digitais', 3), o('imediato', 'Na hora, digital e com cópia de segurança', 4)] }),

    // ---------------- Finanças ----------------
    q({ code: 'FIN-01', text: 'O dinheiro da empresa fica separado do seu dinheiro pessoal?', dimension: 'FIN', indicator: 'FIN-SEP', type: 'single', usedIn: [...ALL],
      objective: 'Verificar separação patrimonial.', justification: 'Mistura impede saber se o negócio dá lucro.', relatedRules: ['R-FIN-01'],
      options: [o('mesma', 'Uso a mesma conta para tudo', 0), o('misturo', 'Tenho contas separadas, mas misturo', 1), o('separado', 'Separado; retiro quando preciso', 2), o('prolabore', 'Separado, com retirada fixa (pró-labore)', 3), o('revisado', 'Separado, pró-labore fixo e revisado conforme resultado', 4)] }),
    q({ code: 'FIN-02', text: 'Como você registra o que entra e sai de dinheiro?', dimension: 'FIN', indicator: 'FIN-CX', type: 'single', usedIn: [...ALL],
      objective: 'Avaliar o controle de caixa.', justification: 'Sem registro não há como prever falta de dinheiro.', relatedRules: ['R-FIN-02'],
      options: [o('nao', 'Não registro', 0), o('as_vezes', 'Registro às vezes', 1), o('registro', 'Registro tudo, sem conferir', 2), o('confiro', 'Registro e confiro com o banco toda semana', 3), o('projeto', 'Registro, confiro e projeto as próximas semanas', 4)] }),
    q({ code: 'FIN-03', text: 'Como você define o preço do que vende?', dimension: 'FIN', indicator: 'FIN-PRC', type: 'single',
      objective: 'Avaliar a formação de preço.', justification: 'Preço sem custo completo pode gerar prejuízo a cada venda.', relatedRules: ['R-FIN-03'],
      options: [o('intuicao', 'Pela intuição', 0), o('concorrencia', 'Pelo preço da concorrência', 1), o('custo_produto', 'Custo do produto mais um percentual', 2), o('custos_taxas', 'Custos, impostos e taxas de cartão', 3), o('completo', 'Custos completos, margem e revisão periódica', 4), NAO_SEI] }),

    // ---------------- Operações (comum + segmento) ----------------
    q({ code: 'OPE-01', text: 'As tarefas principais do dia a dia têm um passo a passo que qualquer pessoa da equipe consegue seguir?', dimension: 'OPE', indicator: 'OPE-PROC', type: 'single',
      objective: 'Avaliar padronização.', justification: 'Sem padrão, a qualidade depende de quem está trabalhando no dia.',
      options: [o('nao', 'Não, cada um faz do seu jeito', 0), o('so_eu', 'Existe, mas só eu sei', 1), o('verbal', 'Combinado verbalmente', 2), o('escrito', 'Escrito (checklist ou roteiro)', 3), o('revisado', 'Escrito e revisado quando há problema', 4)] }),
    q({ code: 'COM-EST-01', text: 'Como você controla o estoque de produtos?', dimension: 'OPE', indicator: 'OPE-EST', type: 'single', showIf: { segment: 'comercio' }, allowNotApplicable: true,
      objective: 'Avaliar controle de estoque no varejo.', justification: 'Ruptura e excesso de estoque são causas comuns de perda no comércio.', relatedRules: ['R-OPE-EST'],
      options: [o('nao', 'Não controlo', 0), o('olho', 'Olhando as prateleiras', 1), o('planilha', 'Caderno ou planilha, atualizado às vezes', 2), o('sistema', 'Sistema ou planilha atualizada, com contagem periódica', 3), o('integrado', 'Integrado às vendas, com ponto de reposição', 4)] }),
    q({ code: 'COM-EST-02', text: 'Com que frequência falta um produto que o cliente procura?', dimension: 'OPE', indicator: 'OPE-EST', type: 'single', showIf: { segment: 'comercio' }, usedIn: ['complete', 'onsite'],
      objective: 'Medir efeito do controle de estoque.', justification: 'Ruptura é venda perdida.',
      options: [o('sempre', 'Quase toda semana', 0), o('frequente', 'Algumas vezes por mês', 1), o('as_vezes', 'Algumas vezes por trimestre', 2), o('raro', 'Raramente', 3), o('nunca', 'Praticamente nunca, e eu monitoro', 4), NAO_SEI] }),
    q({ code: 'COM-TROCA', text: 'Existe uma política de trocas e devoluções informada ao cliente?', dimension: 'ATD', indicator: 'ATD-POS', type: 'single', showIf: { segment: 'comercio' },
      objective: 'Avaliar regras de pós-venda no varejo.', justification: 'Regras claras evitam conflito e cumprem o Código de Defesa do Consumidor.',
      options: [o('nao', 'Não', 0), o('caso', 'Decido caso a caso', 1), o('verbal', 'Existe, informada verbalmente', 2), o('escrita', 'Escrita e visível ao cliente', 3), o('registrada', 'Escrita, visível e trocas registradas para análise', 4)] }),
    q({ code: 'ALI-01', text: 'Os pratos ou produtos principais têm ficha técnica (ingredientes, quantidades e modo de preparo)?', dimension: 'OPE', indicator: 'OPE-ALIM', type: 'single', showIf: { segment: 'alimentacao' },
      objective: 'Avaliar padronização de preparo e base de custo.', justification: 'Ficha técnica é a base do custo do prato e do padrão de qualidade.', relatedRules: ['R-OPE-ALIM'],
      options: [o('nao', 'Não', 0), o('cabeca', 'Na cabeça do cozinheiro', 1), o('alguns', 'Alguns itens, sem quantidades exatas', 2), o('principais', 'Itens principais com quantidades', 3), o('todos_custo', 'Todos os itens, com custo calculado e atualizado', 4)] }),
    q({ code: 'ALI-02', text: 'Como é controlada a validade dos insumos?', dimension: 'OPE', indicator: 'OPE-ALIM', type: 'single', showIf: { segment: 'alimentacao' },
      objective: 'Avaliar controle de perecíveis.', justification: 'Afeta desperdício e segurança alimentar.',
      options: [o('nao', 'Não há controle', 0), o('memoria', 'A equipe lembra', 1), o('etiqueta', 'Etiquetas de validade', 2), o('etiqueta_peps', 'Etiquetas e regra de uso do mais antigo primeiro', 3), o('registro', 'Etiquetas, regra e registro do que foi descartado', 4)] }),
    q({ code: 'ALI-03', text: 'Você sabe quanto é desperdiçado (comida descartada) por semana?', dimension: 'OPE', indicator: 'OPE-ALIM', type: 'single', showIf: { segment: 'alimentacao' }, usedIn: ['complete', 'onsite'],
      objective: 'Medir controle de desperdício.', justification: 'Desperdício não medido é custo invisível.',
      options: [o('nao', 'Não faço ideia', 0), o('impressao', 'Tenho uma impressão', 1), o('estimo', 'Estimo de vez em quando', 2), o('registro', 'Registro o descarte', 3), o('analiso', 'Registro e uso para ajustar compras e porções', 4)] }),
    q({ code: 'ALI-04', text: 'Quais canais de pedido você usa?', dimension: 'COM', indicator: 'COM-CAN', type: 'multi', showIf: { segment: 'alimentacao' }, scored: false,
      objective: 'Mapear canais de pedido.', justification: 'Define recomendações de cardápio digital e integração.',
      options: [o('balcao', 'Balcão / salão', null), o('whatsapp', 'WhatsApp', null), o('telefone', 'Telefone', null), o('app', 'Aplicativo de delivery', null), o('site', 'Cardápio digital próprio', null)] }),

    // ---------------- Comercial ----------------
    q({ code: 'COM-01', text: 'Onde o cliente consegue ver o que você vende e os preços sem precisar perguntar?', dimension: 'COM', indicator: 'COM-CAN', type: 'single', usedIn: [...ALL],
      objective: 'Avaliar organização dos canais de venda.', justification: 'Catálogo ou cardápio acessível reduz perguntas repetidas e perda de vendas.', relatedRules: ['R-COM-01'],
      options: [o('nenhum', 'Em lugar nenhum', 0), o('fotos', 'Fotos soltas em rede social', 1), o('desatualizado', 'Catálogo ou cardápio, mas desatualizado', 2), o('atualizado', 'Catálogo ou cardápio digital atualizado', 3), o('integrado', 'Catálogo atualizado e consistente em todos os canais', 4)] }),
    q({ code: 'COM-02', text: 'Você consegue dizer quais foram os 5 produtos mais vendidos no último mês?', dimension: 'COM', indicator: 'COM-ACOMP', type: 'single',
      objective: 'Avaliar acompanhamento de vendas.', justification: 'Saber o que vende orienta compras, divulgação e preço.', relatedRules: ['R-COM-02'],
      options: [o('nao', 'Não, vendas não são registradas', 0), o('total', 'Só sei o total aproximado', 1), o('registro', 'Está registrado, mas teria que levantar', 2), o('sei', 'Sim, acompanho por produto ou canal', 3), o('uso', 'Sim, e uso isso para decidir compras e ações', 4)] }),

    // ---------------- Atendimento ----------------
    q({ code: 'ATD-01', text: 'Como são respondidas as mensagens de clientes (WhatsApp, redes sociais)?', dimension: 'ATD', indicator: 'ATD-CAN', type: 'single', usedIn: [...ALL],
      objective: 'Avaliar organização do atendimento.', justification: 'Demora ou falta de resposta é perda direta de venda.', relatedRules: ['R-ATD-01'],
      options: [o('sem_resposta', 'Muitas ficam sem resposta', 0), o('pessoal', 'Pelo meu celular pessoal, quando dá', 1), o('canal_empresa', 'Número/conta da empresa, sem padrão', 2), o('padrao', 'Conta da empresa, horário definido e respostas prontas', 3), o('medido', 'Organizado e com tempo de resposta acompanhado', 4)] }),
    q({ code: 'ATD-02', text: 'O que acontece quando um cliente reclama?', dimension: 'ATD', indicator: 'ATD-POS', type: 'single',
      objective: 'Avaliar tratamento de reclamações.', justification: 'Reclamação registrada é informação gratuita sobre o que melhorar.',
      options: [o('nada', 'Normalmente nada', 0), o('resolvo', 'Resolvo na hora, sem registrar', 1), o('registro', 'Registro', 2), o('corrijo', 'Registro e corrijo a causa', 3), o('analiso', 'Registro, corrijo e analiso periodicamente', 4)] }),

    // ---------------- Pessoas ----------------
    q({ code: 'PES-01', text: 'Cada pessoa da equipe sabe exatamente quais são suas responsabilidades e recebeu orientação para elas?', dimension: 'PES', indicator: 'PES-FUN', type: 'single',
      applicableIf: TEM_FUNCIONARIOS,
      objective: 'Avaliar organização do trabalho.', justification: 'Funções indefinidas causam retrabalho e sobrecarga do dono.',
      options: [o('nao', 'Não, todos fazem tudo', 0), o('informal', 'Combinado informalmente', 1), o('definido', 'Definido, sem treinamento', 2), o('treinamento', 'Definido, com treinamento na entrada', 3), o('continuo', 'Definido, treinamento contínuo e conversa de desempenho', 4)] }),

    // ---------------- Tecnologia ----------------
    q({ code: 'TEC-01', text: 'Que ferramenta você usa para controlar vendas, estoque e finanças?', dimension: 'TEC', indicator: 'TEC-FER', type: 'single', usedIn: [...ALL],
      objective: 'Avaliar ferramentas de gestão.', justification: 'Indica a base disponível antes de recomendar qualquer nova ferramenta.', relatedRules: ['R-TEC-01'],
      options: [o('nenhuma', 'Nenhuma', 0), o('papel', 'Caderno / papel', 1), o('planilha', 'Planilhas ou apps separados', 2), o('sistema', 'Sistema de gestão', 3), o('integrado', 'Sistemas integrados', 4)] }),
    q({ code: 'TEC-02', text: 'Se alguém pesquisar seu negócio no Google ou no Instagram hoje, encontra endereço, horário e o que você vende corretos?', dimension: 'TEC', indicator: 'TEC-PRES', type: 'single', usedIn: [...ALL],
      objective: 'Avaliar presença digital básica.', justification: 'Informação errada afasta clientes antes do primeiro contato.', relatedRules: ['R-TEC-02'],
      options: [o('nao_aparece', 'Não aparece', 0), o('desatualizado', 'Aparece, com dados desatualizados', 1), o('parcial', 'Correto em um canal', 2), o('correto', 'Correto nos canais principais', 3), o('acompanho', 'Correto e acompanho os resultados', 4), NAO_SEI] }),

    // ---------------- Dados ----------------
    q({ code: 'DAD-01', text: 'Quais números do negócio você acompanha todo mês? (marque todos)', dimension: 'DAD', indicator: 'DAD-IND', type: 'multi', multiScore: [0, 1, 2, 3, 3, 4],
      objective: 'Avaliar uso de indicadores.', justification: 'Decisões sem números tendem a repetir erros.', relatedRules: ['R-DAD-01'],
      options: [o('faturamento', 'Faturamento', 1), o('lucro', 'Lucro / resultado', 1), o('ticket', 'Ticket médio', 1), o('custos', 'Custos', 1), o('clientes', 'Número de clientes', 1)] }),
    q({ code: 'DAD-02', text: 'Você guarda nome e contato dos clientes que compram?', dimension: 'DAD', indicator: 'DAD-CLI', type: 'single',
      objective: 'Avaliar a base de clientes.', justification: 'Sem cadastro não há pós-venda nem recompra ativa.',
      options: [o('nao', 'Não', 0), o('celular', 'Só no celular', 1), o('lista', 'Lista em planilha ou caderno', 2), o('sistema', 'Em sistema, com histórico', 3), o('consentimento', 'Em sistema, com histórico e autorização do cliente registrada', 4)] }),

    // ---------------- Segurança ----------------
    q({ code: 'SEG-01', text: 'Se seu celular ou computador fosse roubado hoje, o que aconteceria com os dados do negócio?', dimension: 'SEG', indicator: 'SEG-BKP', type: 'single',
      objective: 'Avaliar cópia de segurança.', justification: 'Perda de dados pode parar o negócio (ANPD, guia para pequeno porte).', relatedRules: ['R-SEG-01'],
      options: [o('perderia', 'Perderia quase tudo', 0), o('parte', 'Perderia parte; faço cópias às vezes', 1), o('nuvem_parcial', 'Parte está na nuvem automaticamente', 2), o('nuvem', 'Tudo importante tem cópia automática', 3), o('testado', 'Cópia automática testada e acesso com verificação em duas etapas', 4)] }),
    q({ code: 'SEG-02', text: 'Os clientes são informados sobre para que você usa os dados deles (nome, telefone, CPF)?', dimension: 'SEG', indicator: 'SEG-LGPD', type: 'single',
      objective: 'Avaliar práticas básicas de LGPD.', justification: 'A LGPD exige finalidade informada e cuidado com dados pessoais.', relatedRules: ['R-SEG-02'],
      options: [o('nao_sei', 'Não sei quais dados coleto', 0), o('nao', 'Não informo', 1), o('sei', 'Sei o que coleto, sem regras de acesso', 2), o('informo', 'Informo a finalidade e limito quem acessa', 3), o('completo', 'Informo, limito acesso, defino descarte e tenho canal para o titular', 4)] }),

    // ---------------- Inovação ----------------
    q({ code: 'INO-01', text: 'Nos últimos 12 meses, o negócio testou alguma mudança (produto, processo, canal) e avaliou se deu certo?', dimension: 'INO', indicator: 'INO-ADAP', type: 'single',
      objective: 'Avaliar capacidade de adaptação.', justification: 'Negócios que testam e medem aprendem mais rápido.',
      options: [o('nada', 'Nada mudou', 0), o('forcado', 'Só mudou por necessidade', 1), o('mudou', 'Mudou por iniciativa, sem avaliar', 2), o('avaliou', 'Mudou de forma planejada e avaliou', 3), o('frequente', 'Testa melhorias com frequência e mede', 4)] }),
  ],
};
