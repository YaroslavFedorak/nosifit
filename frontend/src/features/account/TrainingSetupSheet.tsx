import { useState } from "react";
import { useSaveTrainingSetup } from "../../api/mutations";
import type { InjuryArea, TrainingSetup } from "../../api/types";
import { useT } from "../../i18n";
import { useServerText } from "../../i18n/server";
import { Button } from "../../ui/Button";
import { MultiChips, type Option } from "../../ui/Choice";
import { Sheet } from "../../ui/Sheet";

export function useEquipmentName(): (slug: string) => string {
  const text = useServerText();
  return (slug) => text.text(`plan.equipmentNames.${slug}`) ?? slug.replace(/-/g, " ");
}

/** What a generated plan may use at home or outdoors, and which body areas it spares. */
export function TrainingSetupSheet({ setup, onClose }: { setup: TrainingSetup; onClose: () => void }) {
  const { t } = useT();
  const equipmentName = useEquipmentName();
  const save = useSaveTrainingSetup();
  const [equipment, setEquipment] = useState<string[]>(setup.equipment);
  const [injuries, setInjuries] = useState<InjuryArea[]>(setup.injuries);

  const equipmentOptions: Option<string>[] = setup.options.equipment
    .map((slug) => ({ id: slug, label: equipmentName(slug) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const injuryOptions: Option<InjuryArea>[] = setup.options.injuries.map((area) => ({ id: area, label: t(`injury.${area}`) }));

  return (
    <Sheet
      open
      size="lg"
      onClose={onClose}
      title={t("profile.trainingEdit")}
      footer={
        <Button variant="primary" size="lg" block busy={save.isPending} onClick={() => save.mutate({ equipment, injuries }, { onSuccess: onClose })}>
          {t("common.save")}
        </Button>
      }
    >
      <div className="space-y-6">
        <section>
          <h3 className="font-medium">{t("profile.equipment")}</h3>
          <p className="mb-3 mt-0.5 text-sm text-muted">{t("profile.equipmentHint")}</p>
          <MultiChips label={t("profile.equipment")} options={equipmentOptions} value={equipment} onChange={setEquipment} />
        </section>
        <section>
          <h3 className="font-medium">{t("profile.injuries")}</h3>
          <p className="mb-3 mt-0.5 text-sm text-muted">{t("profile.injuriesHint")}</p>
          <MultiChips label={t("profile.injuries")} options={injuryOptions} value={injuries} onChange={setInjuries} />
        </section>
      </div>
    </Sheet>
  );
}
