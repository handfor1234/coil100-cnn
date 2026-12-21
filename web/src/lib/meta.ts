export const percent = (x: number, digits = 1) => `${(x * 100).toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`
export const millions = (n: number) => `${(n / 1e6).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} M`
export const seconds = (s: number) => (s >= 90 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`)

/** Short description of each architecture, in the order they are compared. */
export const FAMILY: Record<string, string> = {
  SimpleCNN: 'Base',
  VGGMini: 'Blocs 3×3',
  ResNetMini: 'Résiduel',
  ResNet18: 'Résiduel',
  MobileNetV3: 'Léger',
}
