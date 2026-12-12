const integers = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 });
const decimals = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 1 });
export const numberText = value => integers.format(Math.abs(value) < 1e-7 ? 0 : value);
export const moneyText = value => `NT$ ${numberText(value)}`;
export const percentText = value => `${decimals.format(value)}%`;
export function compactMoney(value) {
  if (Math.abs(value) >= 1e8) return `${decimals.format(value / 1e8)} 億元`;
  if (Math.abs(value) >= 1e4) return `${decimals.format(value / 1e4)} 萬元`;
  return `${numberText(value)} 元`;
}
export function shortfallText(result, currentAge) {
  return result.firstShortfallMonth === null ? '期間內無不足' : `${currentAge + Math.floor(result.firstShortfallMonth / 12)} 歲 ${result.firstShortfallMonth % 12} 個月`;
}
