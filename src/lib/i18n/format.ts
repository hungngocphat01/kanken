export function format(locale: string) {
  const { format: number } = new Intl.NumberFormat(locale);
  const { format: percent } = new Intl.NumberFormat(locale, {
    style: "percent",
  });
  const lists = new Intl.ListFormat(locale);
  const plurals = new Intl.PluralRules(locale);
  return {
    number,
    percent,
    list: (values: string[]) => lists.format(values),
    fraction: (value: number, total: number) =>
      `${number(value)}/${number(total)}`,
    plural: (value: number, one: string, other: string) =>
      plurals.select(value) === "one" ? one : other,
  };
}

export type Format = ReturnType<typeof format>;
