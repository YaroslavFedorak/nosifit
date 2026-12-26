import { useQuery } from "@tanstack/react-query";
import { Check, Plus, Search, X } from "lucide-react";
import { useRef, useState } from "react";
import { useExerciseOptions } from "../../api/queries";
import type { ExerciseOption, Measurement } from "../../api/types";
import { useT } from "../../i18n";
import { useServerText } from "../../i18n/server";
import { api } from "../../lib/api";
import { cn } from "../../lib/cn";
import { num } from "../../lib/format";
import { useDebounced } from "../../lib/useDebounced";
import { Button, IconButton } from "../../ui/Button";
import { Chips, type Option } from "../../ui/Choice";
import { Empty, ErrorNote, OutdatedNote, SkeletonRows } from "../../ui/Feedback";
import { controlClass } from "../../ui/Field";
import { Sheet } from "../../ui/Sheet";
import { ExerciseBadge } from "./ExerciseBadge";

/** The groups people look for exercises by; the catalog knows more muscles than a filter needs. */
const GROUPS = ["chest", "lats", "upper-back", "shoulders", "biceps", "triceps", "abs", "glutes", "quads", "hamstrings", "calves"] as const;
type Group = (typeof GROUPS)[number];
type Filter = "recent" | Group;

interface CatalogExercise {
  id: string;
  slug: string | null;
  name: string;
  measurement_type: Measurement;
  load_type?: string | null;
}

const useGroupExercises = (group: Group | null) =>
  useQuery({
    queryKey: ["training", "catalog", group],
    queryFn: async () =>
      (await api.get<{ items: CatalogExercise[] }>(`/api/training/exercises?muscle=${group}&per_page=60`)).items.map<ExerciseOption>((item) => ({
        id: item.id,
        slug: item.slug,
        name: item.name,
        measurement_type: item.measurement_type,
      })),
    enabled: group !== null,
    staleTime: 10 * 60_000,
  });

/**
 * Finds an exercise: by name, among the ones done recently, or by muscle
 * group. The sheet stays open while several are picked, and a pick made by
 * mistake is taken back by tapping it again.
 */
export function ExercisePicker({
  title,
  taken,
  busy = false,
  onPick,
  onUnpick,
  onClose,
}: {
  title: string;
  /** Ids already in the list being built. */
  taken: Set<string>;
  busy?: boolean;
  /** A rejected promise means that the change was not saved. */
  onPick: (option: ExerciseOption) => Promise<void> | void;
  onUnpick?: (id: string) => Promise<void> | void;
  onClose: () => void;
}) {
  const { t } = useT();
  const text = useServerText();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("recent");
  // Only picks made in this sheet can be undone here: an exercise that was in
  // the list before may already hold logged sets. A pick that failed to save is
  // not one of them: it may be stored after all, and the next try would undo it.
  const [pickedHere, setPickedHere] = useState<ReadonlySet<string>>(() => new Set());
  const input = useRef<HTMLInputElement>(null);
  const search = useDebounced(query.trim());
  const searching = search.length > 0;
  const group = !searching && filter !== "recent" ? filter : null;

  const found = useExerciseOptions(search, searching || filter === "recent");
  const grouped = useGroupExercises(group);
  const source = group ? grouped : found;
  const options = source.data ?? [];

  const filters: Option<Filter>[] = [{ id: "recent", label: t("exercise.recent") }, ...GROUPS.map((id) => ({ id, label: text.muscle(id) }))];

  const toggle = async (option: ExerciseOption, id: string, undo: boolean) => {
    try {
      await (undo ? onUnpick?.(id) : onPick({ ...option, id }));
    } catch {
      return;
    }
    setPickedHere((set) => new Set(undo ? [...set].filter((item) => item !== id) : [...set, id]));
  };

  const lastTime = (option: ExerciseOption): string | null => {
    const last = option.last;
    if (!last) return null;
    const first = last.set_entries?.[0];
    const value = first?.reps ?? last.reps ?? (last.duration_sec ? `${last.duration_sec} ${t("unit.s")}` : "");
    const load = first?.load ?? last.load;
    return t("exercise.last", { sets: `${last.sets} × ${value}${load ? ` × ${num(load)} ${t("unit.kg")}` : ""}` });
  };

  return (
    <Sheet
      open
      size="tall"
      onClose={onClose}
      title={title}
      footer={
        taken.size > 0 ? (
          <Button variant="primary" size="lg" block onClick={onClose}>
            {t("common.done")}
          </Button>
        ) : undefined
      }
    >
      <div data-tone="training" className="space-y-3">
        <div className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            ref={input}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoFocus
            autoComplete="off"
            aria-label={t("exercise.search")}
            placeholder={t("exercise.search")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className={cn(controlClass, "px-10")}
          />
          {query && (
            <IconButton
              label={t("food.clear")}
              className="absolute right-1 top-1/2 -translate-y-1/2"
              onClick={() => {
                setQuery("");
                input.current?.focus();
              }}
            >
              <X size={18} />
            </IconButton>
          )}
        </div>

        {!searching && <Chips label={t("exercise.groups")} options={filters} value={filter} onChange={setFilter} />}

        <OutdatedNote of={[source]} />
        {source.isLoadingError ? (
          <ErrorNote onRetry={() => void source.refetch()} />
        ) : source.isPending || (source.isPlaceholderData && options.length === 0) ? (
          <SkeletonRows rows={6} />
        ) : options.length === 0 ? (
          <Empty
            title={searching ? t("exercise.none", { query: search }) : t("exercise.recentEmpty")}
            text={searching ? t("exercise.noneText") : t("exercise.recentEmptyText")}
          />
        ) : (
          <ul className="-mx-4 divide-y divide-rule border-y border-rule">
            {options.map((option) => {
              const id = String(option.id);
              const added = taken.has(id);
              const undoable = added && Boolean(onUnpick) && pickedHere.has(id);
              const last = lastTime(option);
              return (
                <li key={option.id} className="flex items-center pl-4">
                  <ExerciseBadge slug={option.slug} name={text.exercise(option.slug, option.name)} />
                  <button
                    type="button"
                    disabled={(added && !undoable) || busy}
                    aria-pressed={undoable || undefined}
                    title={undoable ? t("exercise.undoPick") : undefined}
                    onClick={() => void toggle(option, id, undoable)}
                    className="flex min-h-[3.25rem] min-w-0 flex-1 items-center gap-3 py-2 pl-3 pr-4 text-left transition-colors duration-200 ease-out hover:bg-paper-3 disabled:cursor-not-allowed"
                  >
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate font-medium", added && !undoable && "text-muted")}>{text.exercise(option.slug, option.name)}</span>
                      {last && <span className="block truncate text-sm text-muted">{last}</span>}
                    </span>
                    {added ? (
                      <Check size={18} className="anim-tick text-tone" aria-label={t(undoable ? "exercise.undoPick" : "exercise.added")} />
                    ) : (
                      <Plus size={18} className="text-muted" aria-hidden="true" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
