# Motor próprio da Vibe IA

## Arquitetura

A Vibe IA executa o modelo de linguagem Qwen 3 diretamente no navegador através de WebLLM e WebGPU.

- Não precisa de servidor GPU contratado.
- Não precisa de chave de API.
- As mensagens da conversa são processadas no dispositivo e não são enviadas a um serviço de inferência.
- O modelo é descarregado do repositório público de modelos na primeira utilização e fica guardado na cache do navegador, quando o armazenamento permite.
- A autenticação do portal continua a ser necessária para entrar na área reservada.

## Modelo

Modelo preferencial: `Qwen3-1.7B-q4f16_1-MLC`, carregado através do pacote `@mlc-ai/web-llm`.

A execução exige um navegador com WebGPU e hardware compatível. O desempenho depende da GPU, memória disponível, navegador e temperatura/limites do dispositivo. O primeiro carregamento pode demorar e descarregar aproximadamente 1–2 GB. O modelo não é executado em dispositivos sem WebGPU; nesses casos a interface apresenta uma mensagem explicativa.

## Limitações

- É um modelo aberto executado localmente, não um modelo treinado de raiz pela Vibe Digital.
- Um modelo local de 1,7 mil milhões de parâmetros é mais limitado do que modelos grandes alojados em centros de dados.
- A primeira utilização exige ligação à Internet para descarregar o motor e os pesos.
- A cache pode ser apagada pelo navegador, obrigando a descarregar novamente.
- Não há sincronização automática das conversas entre dispositivos.
- A prompt de segurança não substitui moderação independente nem revisão antes de disponibilizar a ferramenta a clientes.

## Desenvolvimento

O frontend chama `window.VibeLocalAI.ask(messages, onProgress)`, implementado em `vibe-ai-local.js`. O motor é inicializado apenas quando o utilizador envia a primeira mensagem. A interface mostra o progresso de carregamento.
