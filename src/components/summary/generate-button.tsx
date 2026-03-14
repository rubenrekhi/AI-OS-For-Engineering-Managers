import { t } from "@/lib/i18n";

const i = t();

export function GenerateButton() {
  return <button>{i.summary.generate}</button>;
}
