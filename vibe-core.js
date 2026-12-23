(() => {
'use strict';

/*
 * Vibe Core 0.1
 * Motor local baseado em regras, intenção e contexto temporário.
 * Não usa APIs externas, não envia mensagens e não guarda dados entre sessões.
 * Não é um modelo generativo de linguagem.
 */
const VERSION = '0.1.0';
const session = { brand: '', audience: '', goal: '', platform: '', tone: '', service: '', topic: '' };

const normalize = value => String(value || '').toLocaleLowerCase('pt-PT')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const has = (text, words) => words.some(word => text.includes(word));
const clean = value => String(value || '').trim().replace(/[\r\n]+/g, ' ').slice(0, 120);

function rememberDetails(prompt) {
  const fields = [
    ['brand', /(?:marca|empresa|negocio)\s*[:=]\s*([^,;.\n]+)/i],
    ['audience', /(?:publico|audiencia|clientes)\s*[:=]\s*([^,;.\n]+)/i],
    ['goal', /(?:objetivo|meta)\s*[:=]\s*([^,;.\n]+)/i],
    ['platform', /(?:plataforma|rede social)\s*[:=]\s*([^,;.\n]+)/i],
    ['tone', /(?:tom|estilo)\s*[:=]\s*([^,;.\n]+)/i],
    ['service', /(?:servico|servico pretendido)\s*[:=]\s*([^,;.\n]+)/i],
    ['topic', /(?:tema|assunto)\s*[:=]\s*([^,;.\n]+)/i]
  ];
  fields.forEach(([key, pattern]) => {
    const match = prompt.match(pattern);
    if (match) session[key] = clean(match[1]);
  });
  const platform = prompt.match(/\b(instagram|facebook|tiktok|linkedin|youtube|site|website)\b/i);
  if (platform) session.platform = clean(platform[1]);
  const tone = prompt.match(/\b(profissional|descontraido|formal|proximo|criativo|minimalista)\b/i);
  if (tone) session.tone = clean(tone[1]);
  const brand = prompt.match(/(?:para a marca|marca chamada|empresa chamada)\s+([^,.!?]+)/i);
  if (brand && !session.brand) session.brand = clean(brand[1]);
}

function contextLine() {
  const known = [];
  if (session.brand) known.push('marca: ' + session.brand);
  if (session.audience) known.push('público: ' + session.audience);
  if (session.goal) known.push('objetivo: ' + session.goal);
  if (session.platform) known.push('plataforma: ' + session.platform);
  if (session.tone) known.push('tom: ' + session.tone);
  return known.length ? 'Contexto desta sessão — ' + known.join(' · ') + '.' : '';
}

function classify(prompt, tool) {
  const p = normalize(prompt);
  if (has(p, ['ola', 'bom dia', 'boa tarde', 'boa noite', 'quem es', 'o que es'])) return 'greeting';
  if (has(p, ['calendario', 'plano semanal', 'plano mensal', 'organizar tarefas', 'prioridades'])) return 'planning';
  if (has(p, ['instagram', 'publicacao', 'post', 'legenda', 'caption', 'reels', 'tiktok', 'linkedin', 'texto para'])) return 'content';
  if (has(p, ['proposta', 'orcamento', 'entregaveis', 'servicos para cliente'])) return 'proposal';
  if (has(p, ['analisa', 'analise', 'resultados', 'metricas', 'alcance', 'interacao', 'conversoes', 'estatisticas'])) return 'analysis';
  if (has(p, ['ideia', 'criativo', 'campanha', 'slogan', 'nome para', 'conceito'])) return 'ideas';
  if (tool === 'content') return 'content';
  if (tool === 'proposal') return 'proposal';
  if (tool === 'analysis') return 'analysis';
  if (tool === 'ideas') return 'ideas';
  return 'general';
}

function contentReply() {
  const brand = session.brand || '[nome da marca]';
  const audience = session.audience || '[público-alvo]';
  const platform = session.platform || 'Instagram';
  const topic = session.topic || session.service || 'a solução que a tua marca oferece';
  const tone = session.tone || 'claro e próximo';
  return 'RASCUNHO DE CONTEÚDO · ' + platform + '\n\n' +
    'Abertura\n' + 'Procuras uma forma mais simples de ' + topic + '?\n\n' +
    'Mensagem\n' + brand + ' ajuda ' + audience + ' a descobrir soluções pensadas para as suas necessidades. ' +
    'Explica aqui o principal benefício, com um exemplo concreto e verdadeiro.\n\n' +
    'Chamada à ação\n' + 'Queres saber mais? Envia-nos uma mensagem.\n\n' +
    'Direção editorial: tom ' + tone + '. Revê os detalhes entre parênteses retos e confirma que todas as afirmações correspondem ao serviço real.';
}

function proposalReply() {
  const service = session.service || '[serviço a prestar]';
  const goal = session.goal || '[objetivo acordado com o cliente]';
  return 'ESTRUTURA DE PROPOSTA · VIBE DIGITAL\n\n' +
    '1. Enquadramento\n' + 'Apresentar o contexto do cliente e a necessidade identificada.\n\n' +
    '2. Objetivo\n' + goal + '.\n\n' +
    '3. Âmbito do serviço\n' + service + ': descrever tarefas, formatos, quantidades e limites incluídos.\n\n' +
    '4. Etapas e calendário\n' + 'Descoberta → planeamento → produção → revisão → entrega. Definir datas após validação do âmbito.\n\n' +
    '5. Investimento e condições\n' + 'Inserir preço, impostos aplicáveis, forma de pagamento, revisões incluídas e validade da proposta. Não inventar valores.\n\n' +
    '6. Aprovação\n' + 'Indicar como o cliente confirma a proposta e autoriza o início.';
}

function analysisReply(prompt) {
  const numbers = (String(prompt).match(/\d+(?:[,.]\d+)?\s*%?/g) || []).slice(0, 12);
  return 'ANÁLISE ESTRUTURADA\n\n' +
    '1. Objetivo: qual era o resultado pretendido?\n' +
    '2. Indicadores: alcance, visualizações, interação, cliques e contactos/conversões.\n' +
    '3. Comparação: confrontar o período com o período anterior equivalente.\n' +
    '4. Interpretação: identificar o que subiu, desceu e possíveis explicações.\n' +
    '5. Próxima experiência: propor uma alteração mensurável e definir quando será avaliada.\n\n' +
    (numbers.length ? 'Valores numéricos detetados na mensagem: ' + numbers.join(', ') + '. Ainda preciso de saber a que indicador e período corresponde cada valor para tirar conclusões.' :
      'Para uma análise factual, envia os dados, o período e o objetivo. Não vou inventar resultados nem conclusões.');
}

function ideasReply(prompt) {
  const subject = session.topic || session.service || 'a marca';
  return 'IDEIAS CRIATIVAS PARA ' + subject.toLocaleUpperCase('pt-PT') + '\n\n' +
    '1. Bastidores: mostrar uma etapa real do processo de trabalho.\n' +
    '2. Antes de escolher: explicar três critérios úteis para o público.\n' +
    '3. Mito ou verdade: esclarecer uma dúvida frequente do setor.\n' +
    '4. Mini caso: apresentar um desafio, a solução aplicada e o resultado comprovado.\n' +
    '5. Pergunta à comunidade: recolher opiniões para orientar o próximo conteúdo.\n\n' +
    'Escolhe uma ideia e adapta-a ao público, aos recursos disponíveis e à identidade da marca.';
}

function planningReply() {
  return 'PLANO DE TRABALHO INICIAL\n\n' +
    '1. Definir o resultado mais importante da semana.\n' +
    '2. Dividir o objetivo em tarefas pequenas e concretas.\n' +
    '3. Marcar primeiro as tarefas com prazo ou dependências.\n' +
    '4. Reservar um bloco para produção e outro para revisão.\n' +
    '5. No final da semana, registar o que ficou concluído e o que passa para a seguinte.\n\n' +
    'Se me indicares o objetivo e as tarefas, organizo-as por prioridade.';
}

function respond(prompt, tool) {
  const original = String(prompt || '').trim();
  if (!original) return { text: 'Escreve uma pergunta ou descreve o trabalho que queres preparar.', intent: 'empty', version: VERSION };
  if (original.length > 3000) return { text: 'A mensagem é demasiado longa. Divide o pedido em partes mais pequenas.', intent: 'limit', version: VERSION };
  rememberDetails(original);
  const intent = classify(original, tool || 'chat');
  let reply;
  switch (intent) {
    case 'greeting':
      reply = 'Olá! Sou o Vibe Core, o motor local experimental da Vibe Digital. Posso ajudar a estruturar conteúdos, propostas, análises, ideias e planos de trabalho. Ainda tenho capacidades limitadas e não sou um modelo de linguagem de grande escala.';
      break;
    case 'content': reply = contentReply(); break;
    case 'proposal': reply = proposalReply(); break;
    case 'analysis': reply = analysisReply(original); break;
    case 'ideas': reply = ideasReply(original); break;
    case 'planning': reply = planningReply(); break;
    default:
      reply = 'Consigo ajudar a transformar esse pedido num plano de trabalho. Para começar, diz-me qual é o objetivo, para quem é o trabalho e qual o resultado que pretendes obter.\n\nPosso também preparar um conteúdo, estruturar uma proposta, organizar uma análise ou sugerir ideias.';
  }
  const context = contextLine();
  if (context && !['greeting', 'empty'].includes(intent)) reply += '\n\n' + context;
  return { text: reply, intent, version: VERSION, context: { ...session } };
}

function reset() {
  Object.keys(session).forEach(key => { session[key] = ''; });
}
window.VibeCore = Object.freeze({ version: VERSION, respond, reset });
})();