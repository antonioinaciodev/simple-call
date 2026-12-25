# Novidades

O que mudou em cada versão. As versões valem pros apps (Windows e Android); o
[site](https://simplecall.antonioinaciodev.workers.dev) e os apps já instalados recebem as mudanças
do site sozinhos a cada versão que entra no `main`, sem precisar baixar de novo.

Cada PR que entra na `dev` escreve o que mudou em "Próxima versão". Ao lançar, essa seção vira
`## vX.Y.Z (dia/mês/ano)`.

Os instaladores de cada versão estão nas [Releases](https://github.com/antonioinaciodev/simple-call/releases).
Pra publicar uma versão nova, veja [docs/APPS.md](docs/APPS.md#gerar-uma-release).

## v0.9.0 (25/12/2026)

**Assistir várias transmissões em grade**

- Com duas ou mais transmissões abertas, elas ficam **todas do mesmo tamanho**, e as pessoas viram uma linha embaixo. Clicar numa delas abre em **destaque**; o botão no topo (ou a tecla **G**) alterna entre os dois jeitos.
- Várias pessoas transmitindo viram **um aviso só**, com "Assistir todas" ou o nome de cada uma.
- **Volume separado** pra cada transmissão: dá pra ouvir quantas quiser ao mesmo tempo e mutar só as que atrapalham. O volume fica salvo pelo nome da pessoa; o mudo vale só pra call atual.
- **Mais leve pros dois lados**: na grade, quem transmite manda a imagem do tamanho do quadro em que você vê (uns 540p com duas abertas), e a qualidade cheia volta no destaque e na tela cheia. Precisa que quem transmite também esteja nesta versão.

**Log da call**

- O painel do botão de conexão agora tem duas abas: **Conexão** (os números de sempre) e **Eventos**, com o horário de cada coisa que aconteceu na call: quem entrou, saiu, ligou ou desligou o microfone, o som ou a câmera, começou ou parou de transmitir ou de assistir a sua transmissão, e quando a conexão com alguém (ou com o servidor) caiu e voltou.
- Cada pessoa vê só o que aconteceu **desde que ela entrou**. O log fica no seu aparelho, não é salvo em lugar nenhum e some quando você sai.

**Correção**

- Se a conexão com alguém caísse, voltasse e caísse de novo na mesma call, o app podia não tentar reconectar na segunda vez. Agora tenta sempre.
- Transmissão em 1080p 60 que encolhia por falta de banda não voltava mais pro tamanho cheio. Agora volta quando a banda volta.
- No celular, um aviso de transmissão no topo espremia a faixa das câmeras enquanto você assistia outra.

## v0.8.0 (28/11/2026)

**Landing nova, separada do app**

- A apresentação e os downloads ganharam um **site próprio** ([simplecall-site](https://simplecall-site.antonioinaciodev.workers.dev)), com a call de exemplo, os recursos com o celular mudando de tela, os três passos e as dúvidas. O botão de baixar já oferece o app do seu sistema.
- O site é outro endereço, só com arquivos estáticos: não divide nada com o app e não carrega nada de fora.
- O **app agora fica na raiz** do endereço de sempre. Links antigos com `/app` continuam funcionando.
- O link de uma **sala fixa** mandado no WhatsApp ou no Discord mostra o **nome da sala** na prévia, com imagem.
- O README ficou só com a parte técnica.

**Visual novo no app: preto, linhas finas e azul**

- O azul marca o que está ativo: microfone ligado, quem está falando e o botão principal. Microfone e som desligados ficam num vermelho apagado.
- **Tela inicial nova**: uma barra pra colar link, código ou nome da sala; as salas fixadas viram cartões (o de quem tem gente acende e mostra quem está lá); os recentes ficam numa lista só. A sala fixa nova abre numa janela (no celular, uma folha que sobe de baixo).
- **Na call**: o nome da sala, um ponto por pessoa (acende quem fala) e o botão Convidar ficam no topo. Quem fala ganha um anel azul pulsando em volta do avatar.
- Transmissão que você ainda não abriu vira um **aviso no topo** com o botão Assistir, em vez de ocupar um quadro.
- **Luz ambiente**: as cores da transmissão vazam de leve em volta dela, como numa TV com LED atrás. Custa quase nada: a imagem é lida em 8x4 pixels duas vezes por segundo.
- **No celular**: os botões ficam numa fileira só (estatísticas e ajustes foram pro "mais"), o chat abre na metade de baixo sem esconder a call, os quadros ocupam a tela toda e o volume de cada pessoa aparece ao tocar no quadro dela.
- **Pré-entrada**: uma barrinha mostra se o microfone está pegando a sua voz antes de entrar.
- **Ajustes em abas** (Áudio, Transmissão, Aparência), com chaves no lugar das caixinhas. Em Aparência dá pra escolher o tema (escuro, claro ou do sistema) e desligar a luz ambiente, o anel de quem fala e as animações.
- Ao sair, a tela mostra quanto tempo você ficou e quem continua na call.

**Áudio**

- **Barulho de fundo em três níveis**: Deixar, Normal (o filtro do navegador) e **Forte**, que usa o RNNoise, uma IA pequena que roda no seu aparelho e corta também teclado, cachorro e conversa ao fundo. Os arquivos dele só baixam na primeira vez que você escolhe "Forte".
- **Volume da call** (todas as vozes, transmissões e sons juntos) e **volume do seu microfone** nos ajustes, até 200%, com um medidor pra ver o nível da sua voz. No volume normal o mic vai direto, sem nenhum processamento a mais.
- **Sons novos**: o mic agora faz um clique curto de interruptor ("tic" pra ligar, "tuc" pra desligar), e entrar ou sair da call é um acorde mais longo e macio. Dá pra distinguir sem olhar.
- **Mic bloqueado**: tocar no mic dentro da call pede a permissão de novo. Se o navegador, o Windows ou o Android bloqueou de vez, aparece onde liberar.

## v0.7.1 (13/11/2026)

**Alfinete e seção "Fixos" na tela inicial** ([#34](https://github.com/antonioinaciodev/simple-call/pull/34))

- Cada sala da lista tem um **alfinete**. A sala fixada vai pra uma seção **Fixos** no topo e fica lá até você tirar, sem sumir com o tempo. A seção só aparece depois do primeiro alfinete.
- Os botões **Nova call** e **Nova sala fixa** ficaram lado a lado.

## v0.7.0 (13/11/2026)

**Salas fixas, salas recentes e quem está online** ([#30](https://github.com/antonioinaciodev/simple-call/pull/30))

- Dá pra criar uma **sala fixa com nome**, tipo `/sala/galera-do-lol`. O link vale pra sempre, então o grupo sempre sabe onde entrar, como um canal de voz do Discord, mas sem conta.
- A tela inicial mostra as **salas recentes** (fixas ou calls rápidas), guardadas só no seu aparelho. Um clique e você entra; o X tira da lista.
- Cada sala da lista mostra **quantas pessoas estão na call agora e quem são**. A tela antes de entrar também mostra quem já está lá.
- No campo "Entrar" agora dá pra digitar o nome de uma sala fixa, além do código ou do link.
- Os apps de Windows e Android desta versão abrem os links de sala fixa direto no app (baixe ou atualize pelo botão dentro do app).

## v0.6.0 (08/11/2026)

**Branch dev e apps só pra Windows e Android** ([#24](https://github.com/antonioinaciodev/simple-call/pull/24))

- As novidades agora entram primeiro na branch `dev` e só vão pro ar quando sai uma versão. O CI confere tudo na `dev` também, sem gerar Release.
- A `dev` pode ter um site de teste próprio (`simplecall-dev`), separado do site de todo mundo.
- Os apps de Linux e iOS saíram: não funcionavam direito e deixavam cada versão mais lenta de gerar. No Linux, no Mac e no iPhone o Simple Call segue funcionando no navegador.

**Transmissão só abre com "Assistir"** ([#25](https://github.com/antonioinaciodev/simple-call/pull/25))

- Quando alguém começa a transmitir, aparece um quadro "Fulano está transmitindo" com o botão **Assistir**, e um som curto avisa. Ninguém vê nem ouve nada antes de clicar.
- Quem não clicou não recebe a transmissão, então ela só gasta a internet e a placa de vídeo de quem transmite pra quem está assistindo.
- Dá pra parar de assistir pelo botão no canto da transmissão. Quando ela acaba, a próxima volta a pedir o clique.
- Quem transmite vê quantas pessoas estão assistindo.

**Página de apresentação separada do app** ([#26](https://github.com/antonioinaciodev/simple-call/pull/26))

- No navegador, o endereço principal virou uma página de apresentação, como a de outros apps: o que é o Simple Call, uma imagem dele, o que ele tem e os downloads, com os botões **Baixar** (pro seu sistema) e **Abrir no navegador**.
- O app no navegador fica em `/app`, só com criar e entrar na call. Os links de call continuam iguais, e os apps instalados continuam abrindo direto no app.

**Atualização dentro do app** ([#27](https://github.com/antonioinaciodev/simple-call/pull/27))

- Quando sai uma versão nova, os apps mostram "Versão X disponível" com o botão **Atualizar**.
- Windows: o app baixa, instala e abre de novo sozinho, sem precisar passar pelo instalador.
- Android: o app baixa e abre o instalador do Android. Na primeira vez ele pede pra permitir instalar apps do Simple Call.
- O arquivo baixado é conferido com o hash que o GitHub publica antes de instalar.
- Quem ainda está com o app 0.5 vê o mesmo aviso, que abre o download no navegador. Da 0.6 em diante a atualização é por dentro.

**Animações, sons e celular** ([#28](https://github.com/antonioinaciodev/simple-call/pull/28))

- Animações curtas (até 200 ms, só opacidade e movimento leve): quadros de quem entra, painel do chat e dos ajustes, menus, mensagens novas e botões que afundam de leve no clique. Quem desliga animações no sistema não vê nenhuma.
- Sons novos, curtos e baixos: câmera ligando e desligando, transmissão começando e parando, mensagem nova com o chat fechado e um toque leve nos botões. Tudo desliga junto em Ajustes → Sons.
- Celular em pé: os quadros ficam um embaixo do outro, maiores, em vez de lado a lado.
- Celular: o chat e os ajustes ocupam a tela da call sem ficar por cima dos botões, e o botão de convidar voltou (só o ícone).

## v0.5.1 (31/10/2026)

**Tela cheia de verdade no celular** ([#23](https://github.com/antonioinaciodev/simple-call/pull/23))

- Apps do celular: a barra de cima (hora, bateria) some, e a tela cheia da transmissão ocupa a tela inteira, sem a barra de cima nem a de baixo. Puxando da borda elas aparecem por um instante.
- No Android, o botão voltar sai da tela cheia em vez de sair da call.
- Em todo lugar (PC, celular e navegador): na tela cheia, o volume da transmissão e o botão de sair só aparecem com um clique ou toque na imagem e somem sozinhos depois de 3 segundos. No PC o cursor também some.
- Os botões ficam fora do entalhe da câmera e das bordas arredondadas do celular.
- Esconder as barras já vale pros apps instalados assim que o site atualizar; elas voltarem só por um instante quando puxadas da borda precisa do app 0.5.1.

## v0.5.0 (31/10/2026)

**Link de convite abre direto no app** ([#22](https://github.com/antonioinaciodev/simple-call/pull/22))

- Android: tocar no link da call (no WhatsApp, Discord, onde for) abre direto no app, sem passar pelo navegador.
- Windows, Linux e iPhone: a página da call no navegador ganhou o botão "Abrir no app". O navegador pergunta se pode abrir o Simple Call e o app já entra na call, mesmo se estiver aberto.
- No Linux, o "Abrir no app" funciona com o `.deb` (o AppImage não registra no sistema).

## v0.4.0 (31/10/2026)

**Página inicial com os downloads e abertura animada nos apps** ([#20](https://github.com/antonioinaciodev/simple-call/pull/20))

- No navegador, a página inicial apresenta o Simple Call: começar a call ali mesmo, o que ele tem de diferente e os downloads, com o do seu sistema primeiro.
- Nos apps (PC e celular), uma abertura curta: o ponto "liga" como uma call conectando, o nome aparece e some. Aparece uma vez cada vez que o app abre e respeita quem desliga animações no sistema.
- Dentro dos apps a página inicial continua só com a entrada da call.
- O tema claro já aparece no primeiro quadro, sem piscar o escuro antes.

## v0.3.0 (31/10/2026)

**Seletor de janelas com miniaturas e ajuste fino do encoder** ([#18](https://github.com/antonioinaciodev/simple-call/pull/18))

- App desktop: o seletor de tela ou janela abre na hora com os nomes, e as miniaturas aparecem logo depois (no Wayland o sistema já escolhe, então não tem miniatura).
- Codec da transmissão no automático (novo padrão): AV1 ou VP9 quando a placa de vídeo de quem transmite e a de quem assiste aguentam; senão H.264 pra jogo e VP9 pra texto. A escolha manual continua nos ajustes.
- Voz com redundância (RED) e FEC: aguenta melhor perda de pacote no Wi-Fi e no 4G.
- Voz e transmissão têm prioridade sobre a câmera quando a banda aperta.
- Áudio do jogo em estéreo e sem DTX, sem cortar o fim dos sons.
- Com pouca banda, a imagem do jogo encolhe um degrau em vez de perder quadros.
- Preset de texto avisa o encoder que é texto (letra fina mais legível).

## v0.2.0 (31/10/2026)

**Áudio só do jogo, sem as vozes da call** ([#17](https://github.com/antonioinaciodev/simple-call/pull/17))

- Windows: captura só o som do programa da janela escolhida, ou o PC inteiro menos o Simple Call (Windows 10 2004 ou mais novo).
- Linux: escolhe de qual app vai o áudio (PipeWire ou PulseAudio).
- O seletor de janela ganhou a escolha do áudio: "Só do jogo", "PC inteiro" ou "Sem áudio".
- O site continua funcionando com o app 0.1 instalado.

## v0.1.0 (31/10/2026)

**Primeira versão dos apps** ([#16](https://github.com/antonioinaciodev/simple-call/pull/16))

- Windows e Linux (Electron): seletor próprio de tela ou janela, áudio do PC no Windows e a call não engasga com a janela minimizada.
- Android (Capacitor): alto-falante, ouvido ou fone, e o mic continua com o app em segundo plano.
- iOS: `.ipa` sem assinatura, pra instalar com Sideloadly ou AltStore.
- Os apps abrem o site, então cada deploy do site já atualiza todos eles.

## Antes dos apps (site)

O que o site já tinha quando os apps chegaram:

- Call por link, só com o nome, até 6 pessoas; mic, câmera, transmissão de tela em 1080p/720p a 60 ou 30 fps e chat ([#1](https://github.com/antonioinaciodev/simple-call/pull/1)).
- Transmissão de jogo segura os 60 fps com internet pior ([#5](https://github.com/antonioinaciodev/simple-call/pull/5)); tela cheia e tema claro ([#6](https://github.com/antonioinaciodev/simple-call/pull/6)).
- Áudio, vídeo e chat direto entre os navegadores (P2P), no lugar do LiveKit ([#7](https://github.com/antonioinaciodev/simple-call/pull/7), [#8](https://github.com/antonioinaciodev/simple-call/pull/8)).
- Tudo hospedado no plano grátis da Cloudflare ([#9](https://github.com/antonioinaciodev/simple-call/pull/9)).
- Volume por pessoa e da transmissão, desligar o som da call e sons de entrar, sair e mutar ([#14](https://github.com/antonioinaciodev/simple-call/pull/14)).
- A call não cai quando a internet do celular pisca: reconexão automática com o servidor e com cada pessoa ([#15](https://github.com/antonioinaciodev/simple-call/pull/15)).
