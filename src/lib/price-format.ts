// Tarifs : « 7.6900 » → « 7,69 » (jusqu'à 4 décimales conservées).
export const formatPrice = (value: string) =>
  value.replace(/(\.\d\d)00$/, "$1").replace(".", ",");
