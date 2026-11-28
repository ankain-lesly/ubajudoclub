import { useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, MapPin, Clock, ShieldCheck } from "lucide-react";
import { VENUE, WEEK } from "@/lib/data/club";
import type { HeroSessionData } from "@/lib/server/public";
import type { PublicStats } from "@/lib/types";
import Aura from "@/components/visual/Aura";
import RingField from "@/components/visual/RingField";
import HeroBackdrop from "@/components/visual/HeroBackdrop";
import heroJudoAction from "@/assets/images/1ea126a4b_generated_image.avif";

interface HeroProps {
  heroSession: HeroSessionData;
  stats: PublicStats | null;
}

const firstSlot = WEEK[0];
const firstWhistle = firstSlot
  ? `${firstSlot.day}s · ${firstSlot.time.split(/[–-]/)[0]?.trim() || "06:00"}`
  : "Mondays · 06:00";

const Hero = ({ heroSession, stats }: HeroProps) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const turnoutSeries = (stats?.turnout_series ?? []).slice(-6);
  const maxTurnout = Math.max(
    ...turnoutSeries.map((p) => Number(p.value) || 0),
    1,
  );
  const hasTurnout = turnoutSeries.length > 0;
  const hoveredPoint =
    hoveredIndex !== null ? turnoutSeries[hoveredIndex] : null;

  return (
    <section className="relative overflow-hidden">
    {/* Cinematic Judo Action Background */}
    <HeroBackdrop
      src={heroJudoAction}
      imageClassName="object-[center_35%]"
      opacityClassName="opacity-50 dark:opacity-60"
    />

    <Aura grid={false} />
    <div className="pointer-events-none absolute -right-40 -top-28 hidden h-[600px] w-[600px] opacity-75 lg:block">
      <RingField />
    </div>
    <div className="pointer-events-none absolute -left-36 bottom-4 hidden h-[360px] w-[360px] opacity-40 lg:block">
      <RingField />
    </div>
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0">
      <div className="rule-fade mx-auto h-px max-w-6xl" />
    </div>

    <div className="relative mx-auto grid max-w-6xl gap-14 px-5 pb-20 pt-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12 lg:px-8 lg:pb-28 lg:pt-24">
      <div className="animate-rise">
        <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.32em] text-primary">
          <span className="h-px w-8 bg-primary" />
          UBa Judo Club · Bambili
        </p>

        <h1 className="mt-7 font-display text-[clamp(2.8rem,7vw,5.3rem)] font-semibold leading-[0.9] tracking-[-0.035em] text-balance">
          Fall soft.
          <br />
          Rise <span className="text-primary">strong.</span>
        </h1>

        <p className="mt-8 max-w-md text-[15px] leading-relaxed text-muted-foreground">
          The University of Bamenda's judo club trains weekly in
          UBa Campus Amphi 100 — ukemi, newaza, and the long
          discipline of grading from white belt to dan.
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-3">
          <Link
            to="/join"
            className="group inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-paper transition-transform hover:-translate-y-0.5">
            Join your first session
            <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
          <Link
            to="/belts"
            className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-6 py-3.5 text-sm font-medium transition-colors hover:border-ink/40 hover:bg-ink/5">
            The belt pathway
          </Link>
        </div>

        <dl className="mt-12 flex flex-wrap gap-x-10 gap-y-5 border-t border-ink/10 pt-6">
          <div>
            <dt className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
              Mat
            </dt>
            <dd className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              {VENUE.name}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
              First whistle
            </dt>
            <dd className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium">
              <Clock className="h-3.5 w-3.5 text-primary" />
              {firstWhistle}
            </dd>
          </div>
        </dl>
      </div>

      <div className="relative animate-rise [animation-delay:150ms]">
        <div className="rounded-lg border border-ink/12 bg-card/90 backdrop-blur-md p-6 shadow-[0_30px_80px_-50px_rgba(20,21,15,0.55)]">
          <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.24em] text-muted-foreground">
            <span>{heroSession.eyebrow}</span>
            <span className="flex items-center gap-1.5 text-accent">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />
              {heroSession.status}
            </span>
          </div>

          <p className="mt-5 font-display text-[28px] font-semibold leading-none tracking-[-0.02em]">
            {heroSession.headline}
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            {heroSession.subtitle}
          </p>

          {heroSession.coordinators.length > 0 && (
            <p className="mt-2.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
              <ShieldCheck className="h-3 w-3 shrink-0 text-primary" />
              <span className="truncate">
                Led by {heroSession.coordinators.join(", ")}
              </span>
            </p>
          )}

          <div
            className="mt-6 flex items-end justify-between gap-1.5"
            onMouseLeave={() => setHoveredIndex(null)}
            aria-hidden={!hasTurnout}>
            {hasTurnout
              ? turnoutSeries.map((point, i) => {
                  const value = Number(point.value) || 0;
                  const heightPx = Math.max(
                    Math.round((value / maxTurnout) * 62),
                    8,
                  );
                  const isHovered = hoveredIndex === i;
                  const opacity = isHovered
                    ? 1
                    : 0.35 + (i / Math.max(turnoutSeries.length - 1, 1)) * 0.55;
                  return (
                    <button
                      key={`${point.label}-${i}`}
                      type="button"
                      onMouseEnter={() => setHoveredIndex(i)}
                      onFocus={() => setHoveredIndex(i)}
                      onBlur={() => setHoveredIndex(null)}
                      title={`${point.label}: ${value} ${value === 1 ? "athlete" : "athletes"}`}
                      aria-label={`${point.label}: ${value} ${value === 1 ? "athlete" : "athletes"}`}
                      className={`flex-1 cursor-pointer rounded-t-[3px] transition-all duration-300 focus:outline-none ${
                        isHovered ? "bg-primary" : "bg-ink/85 hover:bg-primary"
                      }`}
                      style={{ height: `${heightPx}px`, opacity }}
                    />
                  );
                })
              : Array.from({ length: 6 }, (_, i) => (
                  <span
                    key={i}
                    className="flex-1 rounded-t-[3px] bg-ink/40 transition-all duration-500"
                    style={{ height: "8px", opacity: 0.25 }}
                  />
                ))}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.2em] text-muted-foreground">
            <span>
              {hasTurnout
                ? `Attendance · last ${turnoutSeries.length} ${turnoutSeries.length === 1 ? "session" : "sessions"}`
                : "Attendance · no sessions logged yet"}
            </span>
            {hoveredPoint && (
              <span className="shrink-0 font-semibold text-primary tabular-nums">
                {hoveredPoint.label} · {hoveredPoint.value}
              </span>
            )}
          </div>

          <div className="mt-6 border-t border-ink/10 pt-5">
            <p className="text-[13px] leading-relaxed text-muted-foreground">
              Beginners welcome — loaner gis in every size, and no sparring
              until you can fall safely.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <Link
                to="/schedule"
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary">
                See the full training week
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              {heroSession.sessionId && (
                <Link
                  to={`/sessions/${heroSession.sessionId}`}
                  className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground transition-colors hover:text-foreground">
                  View session
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
  );
};

export default Hero;
