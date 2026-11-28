# Simple Call

Chamadas leves pra jogar e transmitir com os amigos. Estilo Meet: você cria a call, manda o link e pronto. Sem servidor, sem canal, sem conta.

Áudio, vídeo e chat vão **direto entre os navegadores** (WebRTC P2P). A hospedagem fica toda no plano grátis da Cloudflare.

**[Site](https://simplecall-site.antonioinaciodev.workers.dev)** · [App no navegador](https://simplecall.antonioinaciodev.workers.dev) · [Novidades](CHANGELOG.md) · [Como funciona](#como-funciona) · [Rodar no PC](#rodando-no-seu-pc) · [Colocar no ar](docs/DEPLOY.md) · [Arquitetura](docs/ARQUITETURA.md) · [Apps](docs/APPS.md) · [Feito com Claude Code](#feito-com-claude-code)

[![CI](https://github.com/antonioinaciodev/simple-call/actions/workflows/ci.yml/badge.svg)](https://github.com/antonioinaciodev/simple-call/actions/workflows/ci.yml)
[![Versão](https://img.shields.io/github/v/release/antonioinaciodev/simple-call?label=vers%C3%A3o)](https://github.com/antonioinaciodev/simple-call/releases/latest)
[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-lightgrey)](LICENSE)

Este README é a parte técnica. A apresentação, as telas e os downloads ficam no [site](https://simplecall-site.antonioinaciodev.workers.dev); os instaladores também estão nas [Releases](https://github.com/antonioinaciodev/simple-call/releases/latest).

## Stack

| Parte | Tecnologia |
| --- | --- |
| App (`apps/web`) | React 19 + TypeScript + Vite, WebRTC nativo do navegador |
| Sinalização (`apps/worker`) | Cloudflare Workers + um Durable Object (SQLite) por sala, WebSocket com hibernação |
| Landing (`apps/landing`) | HTML, CSS e JavaScript puros, servidos como arquivos estáticos por outro Worker |
| App de Windows (`apps/desktop`) | Electron + um programa em C++ que captura o áudio de um processo (WASAPI process loopback) |
| App de Android (`apps/mobile`) | Capacitor + plugins em Java (saída de áudio, call em segundo plano, atualização) |
| CI | GitHub Actions: typecheck e build em todo PR; instaladores nas Releases |

## Recursos técnicos

- **Malha P2P:** cada pessoa tem uma `RTCPeerConnection` com cada uma das outras (até 6 por call). O servidor só troca as mensagens de conexão.
- **Transmissão sob demanda:** a tela só é anexada à conexão de quem clicou em Assistir, até 8 Mbps no 1080p 60.
- **Encoder ajustado pra jogo** (`lib/tuning.ts`): codec escolhido pelo que a placa de vídeo dos dois lados aguenta (H.264, VP9, AV1 ou VP8), prioridade da tela sobre a câmera, `degradationPreference` que reduz a resolução antes de perder quadros, Opus com FEC e DTX na voz e estéreo sem cortes no áudio do jogo.
- **Áudio só do jogo** no app de Windows: o áudio do processo da janela escolhida é capturado em C++ e entra na transmissão sem as vozes da call.
- **Salas fixas** (`/sala/nome`): o nome fica guardado no próprio Durable Object da sala, sem banco à parte. O Worker escreve o nome da sala na prévia do link (Open Graph) com `HTMLRewriter`.
- **Reconexão:** quem cai fica reservado na sala por um tempo e a conexão é renegociada sozinha (troca de Wi-Fi pro 4G, por exemplo).
- **Estatísticas** (`lib/stats.ts`): ping, rota (direta ou via TURN), resolução, FPS, bitrate e perda de pacotes, lidos do `getStats()`.
- **Landing isolada:** outra origem, sem JavaScript de terceiros e com CSP que só deixa carregar arquivos dela mesma. Não divide cookies nem `localStorage` com o app.

## Como funciona

```
navegador ──WebSocket──> Cloudflare Worker ──> só apresenta as pessoas da call
navegador <────────── WebRTC P2P ──────────> amigo
```

O servidor só existe pra apresentar as pessoas: troca as mensagens de conexão e sai do caminho. Cada call é um Durable Object da Cloudflare, e a mídia nunca passa por ele. Por isso ele é leve e cabe no plano grátis.

Cada pessoa tem uma conexão direta com cada uma das outras. Quem transmite manda uma cópia da tela pra cada pessoa assistindo (até 8 Mbps cada no 1080p 60), então o P2P funciona melhor com poucas pessoas assistindo, que é o caso de jogar com os amigos.

Quando a conexão direta não rola (algumas operadoras com CGNAT, redes de empresa ou faculdade), um servidor TURN pode repassar a mídia. Ele é opcional e ainda não está ligado: veja o [guia de deploy](docs/DEPLOY.md#2-turn-opcional).

Os detalhes (sinalização, negociação, ajustes de qualidade) estão em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

## Estrutura do projeto

```
simple-call/
├── apps/
│   ├── desktop/          App de Windows (Electron) que abre o app
│   │   ├── src/              Janela, seletor de tela e captura do áudio do jogo
│   │   └── native/           Programa em C++ que captura o áudio de um processo no Windows
│   ├── landing/          Site de apresentação e downloads: HTML, CSS e JS estáticos (outro Worker)
│   ├── mobile/           App de Android (Capacitor) que abre o app
│   ├── web/              App: React + TypeScript + Vite
│   │   └── src/
│   │       ├── components/   Telas e partes da interface (Home, PreJoin, Call, Chat...)
│   │       ├── hooks/        useSpeaking (quem está falando)
│   │       └── lib/          mesh.ts (malha P2P), tuning.ts (ajuste do encoder), presets, estatísticas, preferências
│   └── worker/           Cloudflare Worker: API, sinalização e servidores STUN/TURN
│       └── src/
│           ├── index.ts      Rotas /api/* e prévia do link das salas
│           ├── room.ts       Durable Object de cada call (WebSocket de sinalização)
│           └── rooms.ts      Código da call e validação do nome
├── docs/                 Deploy, apps e arquitetura
├── CHANGELOG.md          O que mudou em cada versão
├── wrangler.jsonc        Configuração do Worker do app (fica na raiz pro deploy automático achar)
└── .github/workflows/    CI (typecheck e build em cada PR, na dev e na main) e geração dos apps nas Releases
```

É um monorepo com [pnpm workspaces](https://pnpm.io/workspaces): cada pasta em `apps/` é um pacote com o próprio `package.json`.

## Rodando no seu PC

Só precisa do **Node 22+** e do **Git**. Nada é instalado no sistema: o pnpm roda via `npx` e o Wrangler (que simula a Cloudflare no seu PC) fica dentro do projeto.

```bash
git clone https://github.com/antonioinaciodev/simple-call
cd simple-call
npx pnpm@10 install
npx pnpm@10 dev
```

O `dev` sobe o Worker local (porta 3001), o app em http://localhost:5173 e a landing em http://localhost:3002. Clique em **Nova call** e abra o mesmo link em outra aba ou navegador pra simular um amigo.

| Comando | O que faz |
| --- | --- |
| `npx pnpm@10 dev` | Sobe o Worker e o front com recarregamento automático |
| `npx pnpm@10 typecheck` | Confere os tipos do TypeScript em todos os pacotes |
| `npx pnpm@10 build` | Gera o app em `apps/web/dist` e a landing em `apps/landing/dist` |
| `npx pnpm@10 run deploy` | Publica o app na Cloudflare (precisa do `build` antes) |
| `npx pnpm@10 run deploy:site` | Publica a landing na Cloudflare |

Pra testar o TURN no PC, copie `.dev.vars.example` pra `.dev.vars` e preencha. Pra rodar e gerar os apps, veja [docs/APPS.md](docs/APPS.md).

### Fluxo de trabalho

Tem duas branches fixas:

| Branch | Pra quê | Site |
| --- | --- | --- |
| `dev` | Onde as novidades se juntam e são testadas | Site de teste (`simplecall-dev`), [se ligado](docs/DEPLOY.md#site-de-teste-da-dev) |
| `main` | O que está no ar pra todo mundo | https://simplecall.antonioinaciodev.workers.dev (os apps abrem este) |

```
branch da mudança ──PR──> dev ──PR "release"──> main ──tag v*──> Release com os instaladores
```

1. Cada mudança vai numa branch própria e vira um pull request **pra `dev`**, com a mensagem no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/) (`feat:`, `fix:`, `docs:`, `chore:`...). O merge desses PRs é com **Squash and merge**.
2. O CI (GitHub Actions) roda o typecheck e o build no PR e de novo depois do merge. Se o PR mexe nos apps, os instaladores de teste ficam nos Artifacts da execução. Nada vai pro ar ainda, e as novidades se acumulam na seção "Próxima versão" do [CHANGELOG](CHANGELOG.md).
3. Quando quiser lançar, um PR de `dev` pra `main` dá número à versão. O merge desse é com **Create a merge commit** (não squash), pra `dev` e `main` continuarem com o mesmo histórico.
4. Com o merge no `main`, a Cloudflare publica o site novo sozinha em uns 2 minutos (e os apps já abrem ele). Se a versão mexeu na parte nativa dos apps, uma tag `v*` gera a Release com os instaladores ([passo a passo](docs/APPS.md#gerar-uma-release)).

## Limitações conhecidas

- **Até 6 pessoas por call.** Como é P2P, cada pessoa a mais é mais uma conexão pra cada um.
- **Áudio do jogo pelo navegador:** no Windows, só com "Tela inteira" e junto com as vozes da call (o [app de Windows](docs/APPS.md) manda só o áudio do jogo); no Linux o navegador só manda o áudio de uma aba do Chrome.
- **Sem app pra Linux, Mac e iPhone:** os apps de Linux e iOS existiram até a v0.5.1, mas davam trabalho e não funcionavam direito. Nesses sistemas o site no navegador funciona.
- **Push-to-talk com o jogo em foco** não dá pra fazer no navegador, porque ele só recebe teclas com a aba em foco.
- **Sem TURN por enquanto:** quem estiver numa rede que bloqueia conexão direta não vai conectar. Até agora ninguém precisou.

## Roadmap

- [x] MVP web: call por link, mic, câmera, tela, chat, interface em escala de cinza
- [x] Ajustes de áudio, codec e painel de estatísticas
- [x] Troca do servidor de mídia (LiveKit) por P2P direto entre os navegadores
- [x] Tudo hospedado na Cloudflare (Worker + Durable Objects)
- [x] Volume por pessoa, som de entrada e saída
- [x] Apps pra Windows, Linux, Android e iOS (v0.1.0)
- [x] Áudio só do jogo no app desktop, Windows e Linux (v0.2.0)
- [x] Seletor de janelas com miniaturas e ajuste fino do encoder (v0.3.0)
- [x] Página inicial com os downloads e abertura animada nos apps (v0.4.0)
- [x] Link de convite abre direto no app (v0.5.0)
- [x] Branch `dev`, apps só pra Windows e Android, transmissão com "Assistir", página de apresentação e atualização dentro do app (v0.6.0)
- [x] Salas fixas com nome, salas recentes e quem está online (v0.7.0)
- [x] Alfinete pra fixar salas na tela inicial (v0.7.1)
- [x] Landing separada do app, em outra origem
- [ ] TURN, se alguém não conseguir conectar direto
- [ ] Senha ou sala de espera na call

## Feito com Claude Code

O código do Simple Call foi escrito com o [Claude Code](https://claude.com/claude-code), o assistente de programação da Anthropic. Por isso a conta `claude` aparece como autora de boa parte dos commits.

A minha parte:

- **O que o app faz:** cada funcionalidade saiu do que faltava nas calls jogando com os amigos, como transmissão leve em 1080p60, volume por pessoa, áudio só do jogo e salas fixas.
- **Decisões do projeto:** trocar o servidor de mídia (LiveKit) por P2P direto, hospedar tudo no plano grátis da Cloudflare, priorizar desempenho e manter o visual minimalista em escala de cinza, e ficar só com Windows e Android quando os apps de Linux e iOS não funcionaram bem.
- **Testes:** cada versão foi testada em calls de verdade, no PC e no celular.
- **Revisão e lançamento:** revisar e mergear os pull requests, e publicar as versões nas Releases.

## Licença

[MIT](LICENSE)
