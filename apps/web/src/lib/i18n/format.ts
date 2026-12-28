const numberFormatter = new Intl.NumberFormat("ar-LY", {
  numberingSystem: "latn",
});

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}
