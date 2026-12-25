// Atalhos de uma tecla só ficam desligados enquanto a pessoa digita ou mexe num controle.
export const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
