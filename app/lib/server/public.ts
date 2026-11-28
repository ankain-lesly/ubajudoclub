import { getSupabaseServerClient } from "@/lib/supabase/server";
import { getMockMembers } from "@/lib/data/members";
import { getMockSessions, getMockSessionById } from "@/lib/data/sessions";
import { GALLERY } from "@/lib/data/gallery";
import { WEEK } from "@/lib/data/club";
import type {
  ClubEvent,
  GalleryItem,
  Member,
  PublicStats,
  SessionCoordinator,
  SessionMedia,
  TrainingSession,
  TurnoutPoint,
} from "@/lib/types";

/**
 * Format ISO datetime into HH:mm (e.g. "17:00")
 */
function formatTimeHHmm(isoString?: string | null, fallback = "17:00"): string {
  if (!isoString) return fallback;
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  } catch {
    return fallback;
  }
}

/**
 * Fetch all members from Supabase view `members_with_stats`.
 * Falls back to mock data if no database records exist yet.
 */
export async function getPublicMembers(request?: Request): Promise<Member[]> {
  try {
    const { supabase } = getSupabaseServerClient(request);
    const { data, error } = await supabase
      .from("members_with_stats")
      .select("*")
      .order("full_name", { ascending: true });

    if (error) {
      console.warn("Supabase public members query error:", error.message);
      return getMockMembers();
    }

    if (!data || data.length === 0) {
      return getMockMembers();
    }

    return data as Member[];
  } catch (err) {
    console.warn("Failed to fetch public members from Supabase:", err);
    return getMockMembers();
  }
}

/**
 * Fetch all training sessions with live turnout, assigned coordinators, and media captures.
 * Falls back to mock data if no database records exist yet.
 */
export async function getPublicSessions(request?: Request): Promise<TrainingSession[]> {
  try {
    const { supabase } = getSupabaseServerClient(request);

    const [sessionsRes, coordinatorsRes, mediaRes, membersRes] = await Promise.all([
      supabase.from("sessions_with_turnout").select("*").order("start_time", { ascending: false }),
      supabase.from("session_coordinators").select("*"),
      supabase.from("session_media").select("*").order("created_at", { ascending: false }),
      supabase.from("members").select("id, full_name, belt_rank"),
    ]);

    if (sessionsRes.error) {
      console.warn("Supabase public sessions query error:", sessionsRes.error.message);
      return getMockSessions();
    }

    const rawSessions = sessionsRes.data || [];
    if (rawSessions.length === 0) {
      return getMockSessions();
    }

    const membersMap = new Map((membersRes.data || []).map((m) => [m.id, m]));
    const rawCoordinators = (coordinatorsRes.data || []).map((c) => ({
      ...c,
      member: membersMap.get(c.member_id) || null,
    }));
    const rawMedia = mediaRes.data || [];

    const enriched: TrainingSession[] = rawSessions.map((s: any) => {
      const sessionCoords = rawCoordinators.filter((c) => c.session_id === s.id);
      const sessionMedia = rawMedia.filter((m) => m.session_id === s.id);
      const leadCoordinator = sessionCoords[0]?.member?.full_name;

      const datePart = (s as any).session_date || (s.start_time ? s.start_time.split("T")[0] : "");
      const startFormatted = formatTimeHHmm(s.start_time, "17:00");
      const endFormatted = formatTimeHHmm(s.end_time, "19:00");

      return {
        id: s.id || "",
        session_date: datePart,
        start_time: startFormatted,
        end_time: endFormatted,
        focus: s.focus || "Open Mat & Randori",
        notes: s.notes || null,
        coach: leadCoordinator || "Sensei Roland",
        attended_count: Number(s.attended_count) || 0,
        coordinators: sessionCoords as SessionCoordinator[],
        media: sessionMedia as SessionMedia[],
        created_at: s.created_at ?? undefined,
        updated_at: s.updated_at ?? undefined,
      };
    });

    return enriched;
  } catch (err) {
    console.warn("Failed to fetch public sessions from Supabase:", err);
    return getMockSessions();
  }
}

/**
 * Fetch a single public session by ID along with its coordinators, media, and 2 other sessions.
 */
export async function getPublicSessionById(
  id: string,
  request?: Request,
): Promise<{ session: TrainingSession | null; others: TrainingSession[] }> {
  // If it's a mock identifier, return from mock data
  if (id.startsWith("sess-")) {
    const mock = getMockSessionById(id);
    const allMocks = getMockSessions();
    const others = allMocks.filter((s) => s.id !== id).slice(0, 2);
    return { session: mock ?? null, others };
  }

  try {
    const { supabase } = getSupabaseServerClient(request);

    const [sessionRes, coordinatorsRes, mediaRes, membersRes, otherSessionsRes] = await Promise.all([
      supabase.from("sessions_with_turnout").select("*").eq("id", id).maybeSingle(),
      supabase.from("session_coordinators").select("*").eq("session_id", id),
      supabase.from("session_media").select("*").eq("session_id", id).order("created_at", { ascending: false }),
      supabase.from("members").select("id, full_name, belt_rank"),
      supabase.from("sessions_with_turnout").select("*").neq("id", id).order("start_time", { ascending: false }).limit(3),
    ]);

    if (sessionRes.error || !sessionRes.data) {
      // Fallback check against mock data
      const mock = getMockSessionById(id);
      const allMocks = getMockSessions();
      const others = allMocks.filter((s) => s.id !== id).slice(0, 3);
      return { session: mock ?? null, others };
    }

    const s = sessionRes.data;
    const membersMap = new Map((membersRes.data || []).map((m) => [m.id, m]));
    const coordinators = (coordinatorsRes.data || []).map((c) => ({
      ...c,
      member: membersMap.get(c.member_id) || null,
    }));
    const media = mediaRes.data || [];

    const leadCoordinator = coordinators[0]?.member?.full_name;
    const datePart = (s as any).session_date || (s.start_time ? s.start_time.split("T")[0] : "");
    const startFormatted = formatTimeHHmm(s.start_time, "17:00");
    const endFormatted = formatTimeHHmm(s.end_time, "19:00");

    const session: TrainingSession = {
      id: s.id || id,
      session_date: datePart,
      start_time: startFormatted,
      end_time: endFormatted,
      focus: s.focus || "Open Mat & Randori",
      notes: s.notes || null,
      coach: leadCoordinator || "Team Captains",
      attended_count: Number(s.attended_count) || 0,
      coordinators: coordinators as SessionCoordinator[],
      media: media as SessionMedia[],
      created_at: s.created_at ?? undefined,
      updated_at: s.updated_at ?? undefined,
    };

    const otherData = otherSessionsRes.data || [];
    const otherIds = otherData.map((o: any) => o.id).filter(Boolean);
    let otherMediaMap = new Map<string, SessionMedia[]>();
    if (otherIds.length > 0) {
      try {
        const { data: oMedia } = await supabase
          .from("session_media")
          .select("*")
          .in("session_id", otherIds)
          .order("created_at", { ascending: false });
        (oMedia || []).forEach((m) => {
          const list = otherMediaMap.get(m.session_id) || [];
          list.push(m as SessionMedia);
          otherMediaMap.set(m.session_id, list);
        });
      } catch {}
    }

    const others: TrainingSession[] = otherData.map((other: any) => ({
      id: other.id || "",
      session_date: other.session_date || (other.start_time ? other.start_time.split("T")[0] : ""),
      start_time: formatTimeHHmm(other.start_time, "17:00"),
      end_time: formatTimeHHmm(other.end_time, "19:00"),
      focus: other.focus || "Training Session",
      notes: other.notes || null,
      coach: other.coach || "Sensei",
      attended_count: Number(other.attended_count) || 0,
      media: otherMediaMap.get(other.id) || [],
    }));

    return { session, others };
  } catch (err) {
    console.warn("Failed to fetch session detail from Supabase:", err);
    const mock = getMockSessionById(id);
    const allMocks = getMockSessions();
    const others = allMocks.filter((s) => s.id !== id).slice(0, 2);
    return { session: mock ?? null, others };
  }
}

/**
 * Public events data access
 */
export async function listEvents(limit = 100): Promise<ClubEvent[]> {
  const { supabase } = getSupabaseServerClient();
  const { data } = await supabase.from("events").select("*").order("start_date", { ascending: true }).limit(limit);
  return (data || []) as ClubEvent[];
}

export async function getEvent(id: string): Promise<ClubEvent | null> {
  const { supabase } = getSupabaseServerClient();
  const { data } = await supabase.from("events").select("*").eq("id", id).maybeSingle();
  return (data || null) as ClubEvent | null;
}

export async function getPublicStats(request?: Request): Promise<PublicStats | null> {
  try {
    const { supabase } = getSupabaseServerClient(request);
    const [rpcRes, sessionsRes] = await Promise.all([
      supabase.rpc("get_public_stats"),
      supabase
        .from("sessions_with_turnout")
        .select("start_time, attended_count")
        .order("start_time", { ascending: false }),
    ]);

    const base = (rpcRes.data as PublicStats | null) ?? null;
    const sessionRows = sessionsRes.data || [];

    const turnoutSeries: TurnoutPoint[] = sessionRows
      .slice(0, 6)
      .reverse()
      .map((row: any) => {
        let label = "—";
        if (row.start_time) {
          try {
            label = new Date(row.start_time).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "short",
              timeZone: "Africa/Douala",
            });
          } catch {
            label = String(row.start_time).slice(0, 10);
          }
        }
        return {
          label,
          value: Number(row.attended_count) || 0,
        };
      });

    const attendedSessions = sessionRows.filter(
      (row: any) => (Number(row.attended_count) || 0) > 0,
    );
    const totalAttended = attendedSessions.reduce(
      (sum: number, row: any) => sum + (Number(row.attended_count) || 0),
      0,
    );
    const computedAverage =
      attendedSessions.length > 0
        ? Math.round(totalAttended / attendedSessions.length)
        : 0;

    if (!base) {
      if (sessionRows.length === 0) return null;
      return {
        active_athletes: 0,
        sessions_logged: sessionRows.length,
        average_turnout: computedAverage,
        promotions_this_term: 0,
        turnout_series: turnoutSeries,
        belt_distribution: [],
      };
    }

    return {
      ...base,
      average_turnout:
        base.average_turnout > 0 ? base.average_turnout : computedAverage,
      turnout_series:
        turnoutSeries.length > 0 ? turnoutSeries : (base.turnout_series ?? []),
    };
  } catch {
    return null;
  }
}

export interface HeroSessionData {
  /** Whether the displayed session came from a scheduled DB row or the recurring WEEK schedule */
  source: "database" | "schedule";
  /** Session ID when backed by a database row */
  sessionId: string | null;
  /** Eyebrow label, e.g. "Today on the mat" or "Next on the mat" */
  eyebrow: string;
  /** Status pill text, e.g. "Open" or "Today" */
  status: string;
  /** Primary display line, e.g. "Wednesday · 15:30" */
  headline: string;
  /** Secondary line describing focus / group */
  subtitle: string;
  /** Assigned session coordinator names when backed by a database row */
  coordinators: string[];
}

const DAY_TO_INDEX: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

function getNextRecurringWeekSlot(now: Date): {
  day: string;
  startTime: string;
  focus: string;
  group: string;
  isToday: boolean;
} {
  // Compute current weekday and time in Cameroon local time (WAT / UTC+1)
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Douala",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayStr = parts.find((p) => p.type === "weekday")?.value ?? "Monday";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  const currentDayIdx = DAY_TO_INDEX[weekdayStr] ?? 1;
  const currentWeekMinutes = currentDayIdx * 1440 + hour * 60 + minute;

  let bestSlot = WEEK[0];
  let bestDelta = Number.POSITIVE_INFINITY;
  let bestStartTime = "08:00";

  for (const slot of WEEK) {
    const slotDayIdx = DAY_TO_INDEX[slot.day] ?? 1;
    const rawStart = slot.time.split(/[–-]/)[0]?.trim() || "15:30";
    const [hStr, mStr] = rawStart.split(":");
    const slotH = Number(hStr) || 0;
    const slotM = Number(mStr) || 0;
    const formattedStart = `${String(slotH).padStart(2, "0")}:${String(slotM).padStart(2, "0")}`;
    const slotWeekMinutes = slotDayIdx * 1440 + slotH * 60 + slotM;

    const delta = (slotWeekMinutes - currentWeekMinutes + 7 * 1440) % (7 * 1440);
    if (delta < bestDelta) {
      bestDelta = delta;
      bestSlot = slot;
      bestStartTime = formattedStart;
    }
  }

  return {
    day: bestSlot.day,
    startTime: bestStartTime,
    focus: bestSlot.focus,
    group: bestSlot.group,
    isToday: bestSlot.day === weekdayStr && bestDelta < 1440,
  };
}

/**
 * Lightweight SSR fetcher for the home Hero session card.
 * Fetches the nearest upcoming/today training session (if scheduled in Supabase).
 * Falls back to the dynamically computed next recurring WEEK slot when no future DB session exists.
 */
export async function getHeroSessionData(request?: Request): Promise<HeroSessionData> {
  const now = new Date();
  const recurring = getNextRecurringWeekSlot(now);

  const fallbackResult: HeroSessionData = {
    source: "schedule",
    sessionId: null,
    eyebrow: recurring.isToday ? "Today on the mat" : "Next on the mat",
    status: "Open",
    headline: `${recurring.day} · ${recurring.startTime}`,
    subtitle: `${recurring.focus} — ${recurring.group.toLowerCase()}`,
    coordinators: [],
  };

  try {
    const { supabase } = getSupabaseServerClient(request);
    const todayIsoDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Douala",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const startOfTodayIso = `${todayIsoDate}T00:00:00+01:00`;

    const { data: upcomingRows } = await supabase
      .from("sessions_with_turnout")
      .select("id, start_time, end_time, focus, notes")
      .gte("start_time", startOfTodayIso)
      .order("start_time", { ascending: true })
      .limit(1);

    const upcoming = upcomingRows?.[0];
    if (upcoming && upcoming.start_time) {
      let coordinators: string[] = [];
      if (upcoming.id) {
        const { data: coordRows } = await supabase
          .from("session_coordinators")
          .select("member_id, members(full_name)")
          .eq("session_id", upcoming.id);
        coordinators = (coordRows || [])
          .map((row: any) => row.members?.full_name)
          .filter((name: unknown): name is string => typeof name === "string" && name.length > 0);
      }

      const startDateObj = new Date(upcoming.start_time);
      const upcomingDateStr = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Douala",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(startDateObj);
      const isToday = upcomingDateStr === todayIsoDate;

      const weekday = startDateObj.toLocaleDateString("en-GB", {
        weekday: "long",
        timeZone: "Africa/Douala",
      });
      const startTime = startDateObj.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Douala",
      });

      return {
        source: "database",
        sessionId: upcoming.id || null,
        eyebrow: isToday ? "Today on the mat" : "Next on the mat",
        status: "Open",
        headline: `${weekday} · ${startTime}`,
        subtitle: upcoming.focus || "Open Mat & Randori",
        coordinators,
      };
    }

    return fallbackResult;
  } catch (err) {
    console.warn("Failed to fetch hero session data from Supabase:", err);
    return fallbackResult;
  }
}

export interface FeaturedMatPhoto {
  src: string;
  alt: string;
  meta: string;
  sessionId: string;
}

/**
 * Fetches the latest real session cover photo from `session_media` for the homepage MatBand.
 * Returns null if no persisted image exists yet (so MatBand falls back to static artwork).
 */
export async function getFeaturedMatPhoto(
  request?: Request,
): Promise<FeaturedMatPhoto | null> {
  try {
    const { supabase } = getSupabaseServerClient(request);
    const { data } = await supabase
      .from("session_media")
      .select("url, caption, is_cover, session_id, training_sessions(id, focus, start_time)")
      .eq("media_type", "IMAGE")
      .order("is_cover", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1);

    const item = data?.[0] as any;
    if (!item?.url) return null;

    const session = item.training_sessions;
    const focus = session?.focus?.trim();
    const meta = focus
      ? `UBa Campus Amphi 100 · ${focus}`
      : "UBa Campus Amphi 100 · On the mat";

    return {
      src: item.url,
      alt:
        item.caption ||
        (focus
          ? `UBa Judo Club — ${focus}`
          : "UBa Judo Club athletes training on the tatami"),
      meta,
      sessionId: item.session_id || session?.id || "",
    };
  } catch {
    return null;
  }
}

/**
 * Public gallery data access:
 * Fetches all persisted session media enriched with parent training session details.
 * Falls back to curated static gallery items if no media exists.
 */
export async function getPublicGalleryItems(request?: Request): Promise<GalleryItem[]> {
  try {
    const { supabase } = getSupabaseServerClient(request);

    const { data: mediaList, error } = await supabase
      .from("session_media")
      .select("*, training_sessions(id, focus, start_time, coach)")
      .order("created_at", { ascending: false });

    if (error || !mediaList || mediaList.length === 0) {
      if (error) console.warn("Supabase public gallery query error:", error.message);
      return GALLERY;
    }

    return mediaList.map((m: any) => {
      const session = m.training_sessions;
      const sessionDate = session?.start_time ? session.start_time.split("T")[0] : "";
      const year = sessionDate
        ? sessionDate.split("-")[0]
        : new Date(m.created_at).getFullYear().toString();
      const isVideo = m.media_type === "VIDEO";

      const focusLower = (session?.focus || "").toLowerCase();
      let category = isVideo ? "Videos" : "Mat work";
      if (
        focusLower.includes("competition") ||
        focusLower.includes("tournament") ||
        focusLower.includes("shiai")
      ) {
        category = "Competition";
      } else if (
        focusLower.includes("grading") ||
        focusLower.includes("kata") ||
        focusLower.includes("belt")
      ) {
        category = "Community";
      } else if (
        focusLower.includes("randori") ||
        focusLower.includes("drill") ||
        focusLower.includes("throw") ||
        focusLower.includes("tachi")
      ) {
        category = "Training";
      }

      return {
        id: m.id,
        src: m.url,
        thumbnailUrl: m.url,
        alt: m.caption || session?.focus || "UBa Judo Tatami Capture",
        caption: m.caption || session?.focus || "Mat practice at UBa Campus Amphi 100",
        category,
        year,
        sessionId: m.session_id,
        sessionFocus: session?.focus || "Mat Session",
        sessionDate,
        coach: session?.coach || "Club Coach",
        mediaType: isVideo ? "VIDEO" : "IMAGE",
      };
    });
  } catch (err) {
    console.warn("Failed to fetch gallery items from Supabase:", err);
    return GALLERY;
  }
}
