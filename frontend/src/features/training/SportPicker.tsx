import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { useSaveSports } from "../../api/mutations";
import { SportIcon } from "../../design/icons";
import { useT } from "../../i18n";
import type { TKey } from "../../i18n/en";
import { cn } from "../../lib/cn";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { SPORT_GROUPS, SPORTS } from "../onboarding/plan";
import { sportTone } from "./SportTab";

/** Which sports the person does; each one outside the gym becomes a tab. */
export function SportPicker({ open, chosen, onClose, onSaved }: { open: boolean; chosen: string[]; onClose: () => void; onSaved: (added: string | null) => void }) {
  const { t } = useT();
  const save = useSaveSports();
  const [picked, setPicked] = useState<string[]>(chosen);

  useEffect(() => {
    if (open) setPicked(chosen);
  }, [open, chosen]);

  const toggle = (sport: string) => setPicked((list) => (list.includes(sport) ? list.filter((item) => item !== sport) : [...list, sport]));

  const submit = () => {
    const ordered = SPORTS.filter((sport) => picked.includes(sport));
    save.mutate(ordered, {
      onSuccess: () => {
        onSaved(ordered.find((sport) => !chosen.includes(sport)) ?? null);
        onClose();
      },
    });
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      size="tall"
      title={t("training.sport.pickTitle")}
      footer={
        <Button variant="primary" size="lg" block busy={save.isPending} onClick={submit}>
          {t("common.save")}
        </Button>
      }
    >
      <p className="mb-4 text-sm text-muted">{t("training.sport.pickNote")}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-2">
        {SPORT_GROUPS.flatMap((group) => [...group.sports]).map((sport) => {
          const selected = picked.includes(sport);
          return (
            <button
              key={sport}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(sport)}
              style={sportTone(sport)}
              className={cn(
                "relative flex min-h-[5.75rem] flex-col items-center gap-1.5 rounded-card border px-1 pb-2 pt-2.5 text-center text-xs font-medium leading-tight transition-colors duration-150",
                selected ? "border-tone bg-paper-3 text-ink" : "border-rule bg-paper-2 text-ink-2 hover:bg-paper-3",
              )}
            >
              <span className="grid size-11 place-items-center rounded-control bg-tone-soft text-tone">
                <SportIcon sport={sport} size={32} />
              </span>
              {t(`sport.${sport}` as TKey)}
              {selected && (
                <span className="absolute right-1.5 top-1.5 grid size-[1.125rem] place-items-center rounded-pill bg-tone text-accent-ink">
                  <Check size={12} strokeWidth={3.2} aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
