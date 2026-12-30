// Подпись выбранной модели-промптографа для интерфейса.
// Для стандартной Gemma 4 оставляем короткое имя, остальные показываем точно.

export function promptModelLabel(model) {
  const name = String(model || '').trim();
  if (!name) return 'Модель';
  return /^gemma4(?:[:@]|$)/i.test(name) ? 'Gemma 4' : name;
}
