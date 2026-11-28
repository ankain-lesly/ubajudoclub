import { useEffect, useMemo, useState } from "react";
import { ChevronDown, History } from "lucide-react";
import type {
  BeltSlug,
  ResolvedBeltView,
  Technique,
  TechniqueGroup,
} from "@/lib/types/syllabus";
import TechniqueSheet from "./TechniqueSheet";
import BeltBar from "@/components/visual/BeltBar";
import Reveal from "@/components/visual/Reveal";
import { cn } from "@/lib/utils";

interface TechniqueGridProps {
  beltSlug?: BeltSlug;
  throws: Technique[];
  groundwork: Technique[];
  ukemi: Technique[];
  combinations?: ResolvedBeltView["combinations"];
  counters?: ResolvedBeltView["counters"];
  cumulativeReviewThrows: ResolvedBeltView["cumulativeReviewThrows"];
  cumulativeReviewGroundwork: ResolvedBeltView["cumulativeReviewGroundwork"];
}

export type GateKey = "ukemi" | "throws" | "groundwork" | "combinations";

interface GateRow {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  kanji?: string;
  groupLabel: string;
  gokyoLabel?: string;
  shiaiWarning?: string;
  technique?: Technique;
}

interface GateSection {
  key: GateKey;
  gateNumber: number;
  eyebrow: string;
  title: string;
  description: string;
  rows: GateRow[];
}

function formatGroupBadge(group: TechniqueGroup): string {
  if (group === "osaekomi-waza") return "OSAEKOMI";
  if (group === "shime-waza") return "SHIME";
  if (group === "kansetsu-waza") return "KANSETSU";
  return group.toUpperCase();
}

function padTwo(n: number): string {
  return String(n).padStart(2, "0");
}

export default function TechniqueGrid({
  beltSlug = "white",
  throws,
  groundwork,
  ukemi,
  combinations = [],
  counters = [],
  cumulativeReviewThrows,
  cumulativeReviewGroundwork,
}: TechniqueGridProps) {
  const [selectedTechnique, setSelectedTechnique] = useState<Technique | null>(
    null,
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [drilledIds, setDrilledIds] = useState<Set<string>>(() => new Set());

  const storageKey = `ubajudo:belt-drilled:${beltSlug}`;

  // Hydrate drilled state from localStorage on client mount / belt change (SSR-safe)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setDrilledIds(new Set(parsed.filter((v) => typeof v === "string")));
          return;
        }
      }
    } catch {
      // Ignore storage errors
    }
    setDrilledIds(new Set());
  }, [storageKey]);

  const toggleDrilledById = (id: string) => {
    setDrilledIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      try {
        window.localStorage.setItem(storageKey, JSON.stringify([...next]));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleToggleDrilledClick = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    toggleDrilledById(id);
  };

  const handleSelectTechnique = (t: Technique) => {
    setSelectedTechnique(t);
    setSheetOpen(true);
  };

  // Build sequential gates & globally numbered rows (01, 02, 03...)
  const gates = useMemo<GateSection[]>(() => {
    const sections: GateSection[] = [];
    let runningIndex = 1;
    let gateNum = 1;

    const toTechniqueRows = (items: Technique[]): GateRow[] =>
      items.map((t) => {
        const cue = t.cues?.[0];
        const subtitle = cue ? `${t.translation} · ${cue}` : t.translation;
        return {
          id: t.id,
          index: runningIndex++,
          name: t.name,
          subtitle,
          kanji: t.kanji,
          groupLabel: formatGroupBadge(t.group),
          gokyoLabel: t.gokyoGroup ? `GOKYO ${t.gokyoGroup}` : undefined,
          shiaiWarning:
            t.shiaiStatus === "banned_leg_grab" ? "KATA / TRAD" : undefined,
          technique: t,
        };
      });

    if (ukemi.length > 0) {
      sections.push({
        key: "ukemi",
        gateNumber: gateNum++,
        eyebrow: "UKEMI-WAZA",
        title: "Breakfall Foundations",
        description:
          "Prerequisite safety · Required before live throwing drills",
        rows: toTechniqueRows(ukemi),
      });
    }

    if (throws.length > 0) {
      sections.push({
        key: "throws",
        gateNumber: gateNum++,
        eyebrow: "TACHI-WAZA",
        title: "Standing Throws",
        description:
          "Standing progression (Ashi → Koshi → Te) · Ordered from footwork timing to hip & shoulder entry",
        rows: toTechniqueRows(throws),
      });
    }

    if (groundwork.length > 0) {
      const hasSubmissions = groundwork.some(
        (g) => g.group === "shime-waza" || g.group === "kansetsu-waza",
      );
      sections.push({
        key: "groundwork",
        gateNumber: gateNum++,
        eyebrow: "NE-WAZA",
        title: hasSubmissions ? "Pins & Submissions" : "Pins & Escapes",
        description: hasSubmissions
          ? "Ground control & submissions · Drilled with controlled tap-out safety & escapes"
          : "Ground control & escapes · Drilled as 20-second Osaekomi holds vs. Ebi escapes",
        rows: toTechniqueRows(groundwork),
      });
    }

    const comboCount = combinations.length + counters.length;
    if (comboCount > 0) {
      const comboRows: GateRow[] = [
        ...combinations.map((c) => ({
          id: c.id,
          index: runningIndex++,
          name: `${c.fromTechnique.name} → ${c.toTechnique.name}`,
          subtitle: c.cue,
          groupLabel: "RENRAKU",
        })),
        ...counters.map((k) => ({
          id: k.id,
          index: runningIndex++,
          name: `Against ${k.againstTechnique.name} → ${k.counterTechnique.name}`,
          subtitle: k.cue,
          groupLabel: "KAESHI",
        })),
      ];

      sections.push({
        key: "combinations",
        gateNumber: gateNum++,
        eyebrow: "RENRAKU & KAESHI",
        title: "Combinations & Counters",
        description:
          "Tactical chains & reversals · Chained attacks and counter-throw timing",
        rows: comboRows,
      });
    }

    return sections;
  }, [ukemi, throws, groundwork, combinations, counters]);

  const allRowIds = useMemo(
    () => gates.flatMap((g) => g.rows.map((r) => r.id)),
    [gates],
  );
  const totalGatesItems = allRowIds.length;
  const drilledCount = useMemo(
    () => allRowIds.filter((id) => drilledIds.has(id)).length,
    [allRowIds, drilledIds],
  );
  const readinessPct =
    totalGatesItems > 0 ? Math.round((drilledCount / totalGatesItems) * 100) : 0;

  const totalReviewCount =
    cumulativeReviewThrows.length + cumulativeReviewGroundwork.length;

  return (
    <div id="gates-top" className="space-y-10 scroll-mt-40 sm:scroll-mt-32">
      {/* Mat Readiness Progress Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 pb-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
          {gates.length} {gates.length === 1 ? "Gate" : "Gates"} ·{" "}
          {totalGatesItems} Techniques
        </p>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-muted-foreground">
            Mat Readiness
          </span>
          <div
            className="h-1.5 w-28 sm:w-36 overflow-hidden rounded-full bg-ink/12"
            role="progressbar"
            aria-valuenow={drilledCount}
            aria-valuemin={0}
            aria-valuemax={totalGatesItems}
            aria-label="Mat readiness progress">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${readinessPct}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-semibold tabular-nums text-foreground">
            {drilledCount} / {totalGatesItems}
          </span>
        </div>
      </div>

      {/* Vertical Gate Timeline & Numbered Technique Rows */}
      <div className="relative pl-6 sm:pl-9">
        {/* Continuous vertical rail */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-[4.5px] top-2 bottom-2 w-px bg-ink/12"
        />

        <div className="space-y-12">
          {gates.map((gate) => {
            const gateDrilledCount = gate.rows.filter((r) =>
              drilledIds.has(r.id),
            ).length;
            const gateComplete =
              gate.rows.length > 0 && gateDrilledCount === gate.rows.length;
            const gateStarted = gateDrilledCount > 0;

            return (
              <Reveal key={gate.key}>
                <div
                  id={`gate-${gate.key}`}
                  className="relative scroll-mt-40 sm:scroll-mt-32">
                  {/* Gate status node on the vertical timeline rail */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute -left-6 sm:-left-9 top-1.5 h-2.5 w-2.5 rounded-full transition-colors duration-300",
                      gateComplete
                        ? "bg-primary ring-4 ring-primary/15"
                        : gateStarted
                          ? "border-2 border-primary bg-background"
                          : "border border-ink/25 bg-background",
                    )}
                  />

                  {/* Gate Header: Brief Eyebrow & Short Title + Contextual Description */}
                  <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
                    <div className="shrink-0">
                      <p className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-primary">
                        GATE {padTwo(gate.gateNumber)} · {gate.eyebrow}
                      </p>
                      <h3 className="mt-1 font-display text-xl sm:text-[22px] font-semibold tracking-[-0.02em] text-foreground">
                        {gate.title}
                      </h3>
                    </div>
                    <p className="text-[11.5px] leading-relaxed text-muted-foreground sm:text-right sm:max-w-md">
                      {gate.description}
                    </p>
                  </div>

                  {/* Numbered Technique List Rows */}
                  <div className="mt-5 divide-y divide-ink/10 border-t border-ink/10">
                    {gate.rows.map((row) => {
                      const isDrilled = drilledIds.has(row.id);
                      const isClickable = Boolean(row.technique);

                      return (
                        <div
                          key={row.id}
                          onClick={
                            row.technique
                              ? () => handleSelectTechnique(row.technique!)
                              : undefined
                          }
                          role={isClickable ? "button" : undefined}
                          tabIndex={isClickable ? 0 : undefined}
                          onKeyDown={
                            row.technique
                              ? (e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    handleSelectTechnique(row.technique!);
                                  }
                                }
                              : undefined
                          }
                          className={cn(
                            "group flex flex-col justify-between gap-2.5 py-4 px-2 -mx-2 rounded-lg transition-colors sm:flex-row sm:items-center sm:gap-6",
                            isClickable &&
                              "cursor-pointer hover:bg-ink/[0.03] focus:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                          )}>
                          {/* Left: Number + Technique Name & Cue Subtitle */}
                          <div className="flex items-baseline gap-3.5 min-w-0 flex-1">
                            <span className="w-6 shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground/55">
                              {padTwo(row.index)}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <h4
                                  className={cn(
                                    "font-display text-[15px] font-semibold tracking-[-0.01em] text-foreground transition-colors",
                                    isClickable && "group-hover:text-primary",
                                  )}>
                                  {row.name}
                                </h4>
                                {isDrilled && (
                                  <span
                                    className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500 sm:hidden"
                                    title="Drilled"
                                    aria-label="Drilled"
                                  />
                                )}
                              </div>
                              <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground line-clamp-2 sm:line-clamp-1">
                                {row.subtitle}
                              </p>
                            </div>
                          </div>

                          {/* Right: Kanji + Taxonomy Badges + Desktop Drilled Toggle */}
                          <div className="flex flex-wrap items-center gap-2 pl-9 sm:flex-nowrap sm:justify-end sm:pl-0 shrink-0">
                            {row.kanji && (
                              <span className="mr-1 font-mono text-[12px] tracking-wider text-muted-foreground/70 select-none">
                                {row.kanji}
                              </span>
                            )}

                            <span className="rounded border border-ink/10 bg-secondary/70 px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                              {row.groupLabel}
                            </span>

                            {row.gokyoLabel && (
                              <span className="rounded border border-primary/25 bg-primary/8 px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.12em] text-primary">
                                {row.gokyoLabel}
                              </span>
                            )}

                            {row.shiaiWarning && (
                              <span className="rounded border border-destructive/25 bg-destructive/8 px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.12em] text-destructive">
                                {row.shiaiWarning}
                              </span>
                            )}

                            {/* Hidden on mobile — shown in TechniqueSheet footer on mobile */}
                            <button
                              type="button"
                              onClick={(e) =>
                                handleToggleDrilledClick(row.id, e)
                              }
                              aria-pressed={isDrilled}
                              className={cn(
                                "hidden sm:inline-flex ml-0.5 rounded-full px-3 py-1 font-mono text-[9px] uppercase tracking-[0.14em] transition-all cursor-pointer",
                                isDrilled
                                  ? "border border-emerald-500/40 bg-emerald-500/12 font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
                                  : "border border-ink/15 bg-transparent font-medium text-muted-foreground hover:border-ink/35 hover:text-foreground",
                              )}>
                              {isDrilled ? "Drilled" : "Mark Drilled"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>

      {/* Cumulative Review Accordion */}
      {totalReviewCount > 0 && (
        <Reveal>
          <div className="rounded-xl border border-ink/10 bg-secondary/20 p-4 sm:p-5">
            <button
              type="button"
              onClick={() => setReviewOpen((prev) => !prev)}
              className="flex w-full items-center justify-between text-left cursor-pointer">
              <div className="flex items-center gap-2.5">
                <History className="h-4 w-4 text-primary" />
                <div>
                  <h4 className="font-display text-base font-semibold">
                    Cumulative Review from Earlier Grades ({totalReviewCount}{" "}
                    techniques)
                  </h4>
                  <p className="text-[12px] text-muted-foreground">
                    Exams test mastery across all prior ranks. Click to review
                    previous curriculum.
                  </p>
                </div>
              </div>
              <ChevronDown
                className={cn(
                  "h-4 w-4 text-muted-foreground transition-transform duration-200",
                  reviewOpen && "rotate-180",
                )}
              />
            </button>

            {reviewOpen && (
              <div className="mt-5 space-y-5 border-t border-ink/10 pt-4 animate-rise">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                    Previously Studied Throws ({cumulativeReviewThrows.length})
                  </p>
                  <div className="mt-2.5 divide-y divide-ink/8 border-t border-ink/8">
                    {cumulativeReviewThrows.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-4 py-2.5 text-[12.5px]">
                        <div className="flex items-baseline gap-3 min-w-0">
                          <span className="w-5 shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground/50">
                            {padTwo(idx + 1)}
                          </span>
                          <span className="font-semibold text-foreground truncate">
                            {item.name}
                          </span>
                          <span className="hidden sm:inline text-muted-foreground truncate">
                            · {item.translation}
                          </span>
                        </div>
                        <span className="flex items-center gap-1.5 shrink-0 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                          <BeltBar rank={item.beltRank} className="h-3 w-auto" />
                          {item.beltRank}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {cumulativeReviewGroundwork.length > 0 && (
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                      Previously Studied Groundwork (
                      {cumulativeReviewGroundwork.length})
                    </p>
                    <div className="mt-2.5 divide-y divide-ink/8 border-t border-ink/8">
                      {cumulativeReviewGroundwork.map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-4 py-2.5 text-[12.5px]">
                          <div className="flex items-baseline gap-3 min-w-0">
                            <span className="w-5 shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground/50">
                              {padTwo(idx + 1)}
                            </span>
                            <span className="font-semibold text-foreground truncate">
                              {item.name}
                            </span>
                            <span className="hidden sm:inline text-muted-foreground truncate">
                              · {item.translation}
                            </span>
                          </div>
                          <span className="flex items-center gap-1.5 shrink-0 font-mono text-[9px] uppercase tracking-[0.14em] text-muted-foreground">
                            <BeltBar
                              rank={item.beltRank}
                              className="h-3 w-auto"
                            />
                            {item.beltRank}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Reveal>
      )}

      {/* Slide-out Sheet for Technique Details (with bottom Mark as Drilled CTA) */}
      <TechniqueSheet
        technique={selectedTechnique}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        isDrilled={
          selectedTechnique ? drilledIds.has(selectedTechnique.id) : false
        }
        onToggleDrilled={toggleDrilledById}
      />
    </div>
  );
}
