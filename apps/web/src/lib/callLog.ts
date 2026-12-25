// Log da call: quem entrou, saiu, mutou, transmitiu... Só o que aconteceu desde que você entrou,
// montado neste aparelho com o que o mesh já recebe. Não é salvo nem enviado, e some ao sair.

export type LogKind =
  | 'enter'
  | 'join'
  | 'leave'
  | 'mute'
  | 'unmute'
  | 'deafen'
  | 'undeafen'
  | 'camOn'
  | 'camOff'
  | 'shareOn'
  | 'shareOff'
  | 'watchOn'
  | 'watchOff'
  | 'lost'
  | 'back'
  | 'serverLost'
  | 'serverBack';

export interface LogEvent {
  kind: LogKind;
  // Quem fez; sem nome, foi você.
  who?: string;
  // De quem é a transmissão assistida (sem nome, a sua) ou quem já estava na call quando você entrou.
  detail?: string;
}

export interface LogEntry extends LogEvent {
  id: number;
  at: number;
}

const TEXT: Record<Exclude<LogKind, 'enter' | 'watchOn' | 'watchOff'>, string> = {
  join: 'entrou',
  leave: 'saiu',
  mute: 'desligou o microfone',
  unmute: 'ligou o microfone',
  deafen: 'desligou o som da call',
  undeafen: 'ligou o som da call',
  camOn: 'ligou a câmera',
  camOff: 'desligou a câmera',
  shareOn: 'começou a transmitir',
  shareOff: 'parou de transmitir',
  lost: 'está sem conexão com você',
  back: 'reconectou com você',
  serverLost: 'perdeu a conexão com o servidor',
  serverBack: 'reconectou ao servidor',
};

// O que aconteceu, sem o nome de quem fez (a tela mostra ele em destaque).
export function logText({ kind, detail }: LogEvent) {
  if (kind === 'enter') return detail ? `entrou. Já na call: ${detail}` : 'entrou';
  const stream = detail ? `a transmissão de ${detail}` : 'a sua transmissão';
  if (kind === 'watchOn') return `começou a assistir ${stream}`;
  if (kind === 'watchOff') return `parou de assistir ${stream}`;
  return TEXT[kind];
}
