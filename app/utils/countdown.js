export const DEFAULT_COUNTDOWN = {
  templateId: "custom",
  endsAt: "",
  recurrence: "none",
  tzOffsetMinutes: 0,
  hideWhenExpired: true,
  expiredText: "This offer has ended.",
  showDays: true,
  showLabels: true,
  timerStyle: "boxes",
  timerBgColor: "#ffffff",
  timerTextColor: "#111827",
};

export const RECURRENCE_OPTIONS = [
  { label: "Does not repeat (fixed end date)", value: "none" },
  { label: "Every year on the same date", value: "yearly" },
  { label: "Black Friday (4th Friday of November)", value: "black_friday" },
  { label: "Cyber Monday (Monday after Black Friday)", value: "cyber_monday" },
];

export const TIMER_STYLE_OPTIONS = [
  { label: "Boxed digits", value: "boxes" },
  { label: "Inline digits", value: "inline" },
  { label: "Pill badge", value: "pill" },
];

export const COUNTDOWN_TEMPLATES = [
  {
    id: "black_friday",
    label: "Black Friday",
    description: "4th Friday of November",
    message: "Black Friday is here — up to 50% off sitewide!",
    ctaText: "Shop Black Friday",
    linkType: "custom",
    linkUrl: "/collections/all",
    colors: {
      bgColor: "#0a0a0a",
      textColor: "#ffffff",
      btnBgColor: "#facc15",
      btnTextColor: "#111827",
    },
    countdown: {
      recurrence: "black_friday",
      timerStyle: "boxes",
      timerBgColor: "#1f1f1f",
      timerTextColor: "#facc15",
      hideWhenExpired: false,
      expiredText: "Black Friday has ended — see you next year!",
    },
  },
  {
    id: "cyber_monday",
    label: "Cyber Monday",
    description: "Monday after Black Friday",
    message: "Cyber Monday deals are live — don't miss out!",
    ctaText: "Shop Cyber Monday",
    linkType: "custom",
    linkUrl: "/collections/all",
    colors: {
      bgColor: "#1e1b4b",
      textColor: "#ffffff",
      btnBgColor: "#38bdf8",
      btnTextColor: "#082f49",
    },
    countdown: {
      recurrence: "cyber_monday",
      timerStyle: "pill",
      timerBgColor: "#312e81",
      timerTextColor: "#7dd3fc",
      hideWhenExpired: false,
      expiredText: "Cyber Monday has ended — see you next year!",
    },
  },
  {
    id: "christmas",
    label: "Christmas",
    description: "December 25",
    message: "Merry Christmas! Enjoy our holiday savings.",
    ctaText: "Shop gifts",
    linkType: "custom",
    linkUrl: "/collections/all",
    colors: {
      bgColor: "#991b1b",
      textColor: "#ffffff",
      btnBgColor: "#fef3c7",
      btnTextColor: "#991b1b",
    },
    countdown: {
      recurrence: "yearly",
      timerStyle: "boxes",
      timerBgColor: "#7f1d1d",
      timerTextColor: "#fde68a",
      hideWhenExpired: false,
      expiredText: "Our Christmas sale has ended. Happy holidays!",
    },
  },
  {
    id: "new_year",
    label: "New Year",
    description: "January 1",
    message: "New Year sale — start the year with savings!",
    ctaText: "Shop the sale",
    linkType: "custom",
    linkUrl: "/collections/all",
    colors: {
      bgColor: "#0f172a",
      textColor: "#ffffff",
      btnBgColor: "#fbbf24",
      btnTextColor: "#0f172a",
    },
    countdown: {
      recurrence: "yearly",
      timerStyle: "inline",
      timerBgColor: "#1e293b",
      timerTextColor: "#fbbf24",
      hideWhenExpired: false,
      expiredText: "The New Year sale has ended.",
    },
  },
  {
    id: "valentine",
    label: "Valentine's Day",
    description: "February 14",
    message: "Valentine's Day sale — love is in the air!",
    ctaText: "Shop gifts",
    linkType: "custom",
    linkUrl: "/collections/all",
    colors: {
      bgColor: "#9d174d",
      textColor: "#ffffff",
      btnBgColor: "#fce7f3",
      btnTextColor: "#9d174d",
    },
    countdown: {
      recurrence: "yearly",
      timerStyle: "pill",
      timerBgColor: "#831843",
      timerTextColor: "#fbcfe8",
      hideWhenExpired: false,
      expiredText: "Our Valentine's Day sale has ended.",
    },
  },
  {
    id: "halloween",
    label: "Halloween",
    description: "October 31",
    message: "Halloween flash sale — spooky savings inside!",
    ctaText: "Shop now",
    linkType: "custom",
    linkUrl: "/collections/all",
    colors: {
      bgColor: "#1c1917",
      textColor: "#ffffff",
      btnBgColor: "#f97316",
      btnTextColor: "#1c1917",
    },
    countdown: {
      recurrence: "yearly",
      timerStyle: "boxes",
      timerBgColor: "#292524",
      timerTextColor: "#fb923c",
      hideWhenExpired: false,
      expiredText: "The Halloween sale has ended.",
    },
  },
  {
    id: "custom",
    label: "Custom timer",
    description: "Any date, keep your current style",
  },
];

export function pad2(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Resolve the next/actual end timestamp (ms) for a countdown config.
 * Recurring schedules are evaluated in the timezone offset saved with the config
 * (minutes, same convention as Date#getTimezoneOffset()).
 */
export function computeTarget(countdown, now = Date.now()) {
  const endMs = Date.parse(countdown?.endsAt || "");
  if (Number.isNaN(endMs)) return NaN;

  const recurrence = countdown?.recurrence || "none";
  if (recurrence === "none") return endMs;

  const tzRaw = Number(countdown?.tzOffsetMinutes);
  const tz = Number.isFinite(tzRaw) ? tzRaw : 0;

  // Wall-clock components of endsAt in the saved offset.
  const shifted = new Date(endMs - tz * 60000);
  const hours = shifted.getUTCHours();
  const minutes = shifted.getUTCMinutes();
  const seconds = shifted.getUTCSeconds();

  const localNow = new Date(now - tz * 60000);
  const startYear = localNow.getUTCFullYear();

  for (let i = 0; i < 4; i++) {
    const year = startYear + i;
    let month;
    let day;

    if (recurrence === "black_friday" || recurrence === "cyber_monday") {
      const nov1Dow = new Date(Date.UTC(year, 10, 1)).getUTCDay();
      const firstThursday = 1 + ((4 - nov1Dow + 7) % 7);
      const blackFriday = firstThursday + 22;
      day = recurrence === "black_friday" ? blackFriday : blackFriday + 3;
      month = 10;
    } else {
      month = shifted.getUTCMonth();
      day = shifted.getUTCDate();
    }

    const target = Date.UTC(year, month, day, hours, minutes, seconds) + tz * 60000;
    if (target > now) return target;
  }

  return NaN;
}

export function getRemaining(countdown, now = Date.now()) {
  const target = computeTarget(countdown, now);
  if (Number.isNaN(target)) {
    return { target: NaN, expired: true, total: 0 };
  }
  const remaining = target - now;
  if (remaining <= 0) {
    return { target, expired: true, total: 0 };
  }
  return { target, expired: false, total: remaining };
}

export function getDisplayUnits(rem, showDays = true) {
  if (!rem || rem.expired) {
    return { d: "00", h: "00", m: "00", s: "00" };
  }
  const totalSec = Math.max(0, Math.floor(rem.total / 1000));
  const d = Math.floor(totalSec / 86400);
  const h = showDays ? Math.floor(totalSec / 3600) % 24 : Math.floor(totalSec / 3600);
  const m = Math.floor(totalSec / 60) % 60;
  const s = totalSec % 60;
  return { d: pad2(d), h: pad2(h), m: pad2(m), s: pad2(s) };
}

function endOfLocalDay(year, month, day) {
  return new Date(year, month, day, 23, 59, 59, 0);
}

function nextBlackFridayDate(from) {
  const year = from.getFullYear();
  for (let i = 0; i < 3; i++) {
    const y = year + i;
    const dow = new Date(y, 10, 1).getDay();
    const firstThursday = 1 + ((4 - dow + 7) % 7);
    const friday = firstThursday + 22;
    const d = endOfLocalDay(y, 10, friday);
    if (d.getTime() > from.getTime()) return d;
  }
  return endOfLocalDay(year + 1, 10, 1);
}

/**
 * Next end date (ISO string, local timezone of the admin browser) for a preset.
 */
export function getTemplateEndsAt(templateId, nowMs = Date.now()) {
  const from = new Date(nowMs);

  if (templateId === "black_friday") {
    return nextBlackFridayDate(from).toISOString();
  }
  if (templateId === "cyber_monday") {
    const bf = nextBlackFridayDate(from);
    return endOfLocalDay(bf.getFullYear(), bf.getMonth(), bf.getDate() + 3).toISOString();
  }

  const fixed = {
    christmas: [11, 25],
    new_year: [0, 1],
    valentine: [1, 14],
    halloween: [9, 31],
  };
  if (fixed[templateId]) {
    const [month, day] = fixed[templateId];
    const year = from.getFullYear();
    let d = endOfLocalDay(year, month, day);
    if (d.getTime() <= from.getTime()) d = endOfLocalDay(year + 1, month, day);
    return d.toISOString();
  }

  const custom = new Date(from.getTime());
  custom.setDate(custom.getDate() + 3);
  custom.setHours(23, 59, 59, 0);
  return custom.toISOString();
}

export function isoToLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
}

export function localInputToIso(value) {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

export function formatShortDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
