// ReadPro: no Safari do iPhone (site, não o app), tocar no menu da seleção
// desfaz a seleção do livro antes do toque virar clique; o menu sumia e o
// grifo não era feito. O toque no menu fica marcado por um instante para que
// essa desseleção não feche o menu.

const WINDOW_MS = 1000;
let lastPress = 0;

export const markPopupPress = () => {
  lastPress = Date.now();
};

export const recentPopupPress = () => Date.now() - lastPress < WINDOW_MS;
