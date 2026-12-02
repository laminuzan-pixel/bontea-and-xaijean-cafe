// Money is always integer centavos; format only at the edge.
const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const wholePeso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });

// Whole pesos ("₱145"); centavos show only when there are some (a Senior/PWD discount can make ₱34.29).
export const formatPeso = (centavos: number) => (centavos % 100 === 0 ? wholePeso : peso).format(centavos / 100);

/** A typed peso amount ("145", "19.99") as centavos; null when blank, NaN when not a number. */
export const parsePeso = (typed: string): number | null =>
  typed.trim() === "" ? null : Math.round(Number(typed.trim()) * 100);

/** Centavos as the value of a peso <input>: "145", or "19.99" when there are centavos. */
export const pesoInput = (centavos: number) => (centavos % 100 === 0 ? String(centavos / 100) : (centavos / 100).toFixed(2));
