import { useT } from "../../i18n";
import { parseDecimal } from "../../lib/format";
import { Stepper } from "../../ui/Field";

const MIN_KG = 20;
const MAX_KG = 400;

/** The typed kilograms, or null while they are not a body weight the server accepts. */
export function parseKg(text: string): number | null {
  const kg = parseDecimal(text);
  return kg !== null && kg >= MIN_KG && kg <= MAX_KG ? kg : null;
}

export function WeightField({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const { t } = useT();
  return <Stepper label={t("weight.field")} value={value} onChange={onChange} step={0.1} min={MIN_KG} max={MAX_KG} decimals={1} unit={t("unit.kg")} autoFocus />;
}
