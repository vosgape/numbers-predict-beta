// app/api/numbers3/predict/route.ts
import { NextResponse } from "next/server";

const GAS_EXEC_URL =
  process.env.N3_GAS_EXEC_URL ??
  "https://script.google.com/macros/s/AKfycbyNVlFFvZQfbiwFBnsjeWQnBjulEynbneRONjlbloAQSM5qpelUn6uDoY1zAxqleFax/exec";

type Digit = "0"|"1"|"2"|"3"|"4"|"5"|"6"|"7"|"8"|"9";
type MostLeast = { digit: Digit; count: number };

type DigitStatsBlock = {
  n: number;
  most: { hundreds: MostLeast; tens: MostLeast; ones: MostLeast };
  least:{ hundreds: MostLeast; tens: MostLeast; ones: MostLeast };
};

type NextDigitStatsBlock = DigitStatsBlock & {
  condition: { hundreds: Digit; tens: Digit; ones: Digit };
  nByPos?: { hundreds: number; tens: number; ones: number };
};

export type Payload = {
  ok: boolean;
  generatedAt: string;

  latest: null | {
    number: string;
    digits: { hundreds: Digit; tens: Digit; ones: Digit };
    raw: null | { drawDate: string; number: string; aNo: string; file: string };
  };

  frequentTop5: { number: string; count: number }[];

  digitStats: null | DigitStatsBlock;
  nextDigitStats: null | NextDigitStatsBlock;

  error?: string;
  raw?: string; // デバッグ用（GASがJSON返さない時に先頭だけ載せる）
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function toDigit(x: unknown): Digit | null {
  if (typeof x !== "string") return null;
  return /^[0-9]$/.test(x) ? (x as Digit) : null;
}

function to3Digits(x: unknown): string | null {
  if (typeof x !== "string") return null;
  const m = x.match(/\d+/);
  if (!m) return null;
  return m[0].padStart(3, "0").slice(-3);
}

function toNumberSafe(x: unknown): number | null {
  if (typeof x === "number" && Number.isFinite(x)) return x;
  if (typeof x === "string") {
    const n = Number(x.replace(/[^\d.-]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function normalizeMostLeast(x: unknown): MostLeast | null {
  if (!isRecord(x)) return null;
  const d = toDigit(x.digit);
  const c = toNumberSafe(x.count);
  if (!d || c === null) return null;
  return { digit: d, count: c };
}

function normalizeDigitStatsBlock(x: unknown): DigitStatsBlock | null {
  if (!isRecord(x)) return null;

  const n = toNumberSafe(x.n) ?? 0;

  const most = isRecord(x.most) ? x.most : null;
  const least = isRecord(x.least) ? x.least : null;
  if (!most || !least) return null;

  const mostH = normalizeMostLeast(most.hundreds);
  const mostT = normalizeMostLeast(most.tens);
  const mostO = normalizeMostLeast(most.ones);

  const leastH = normalizeMostLeast(least.hundreds);
  const leastT = normalizeMostLeast(least.tens);
  const leastO = normalizeMostLeast(least.ones);

  if (!mostH || !mostT || !mostO || !leastH || !leastT || !leastO) return null;

  return {
    n,
    most: { hundreds: mostH, tens: mostT, ones: mostO },
    least:{ hundreds: leastH, tens: leastT, ones: leastO },
  };
}

function normalizeNextDigitStats(x: unknown): NextDigitStatsBlock | null {
  if (!isRecord(x)) return null;

  // ✅ condition / basis どちらでも受ける
  const condSrc =
    (isRecord(x.condition) ? x.condition : null) ??
    (isRecord(x.basis) ? x.basis : null);

  const ch = condSrc ? toDigit(condSrc.hundreds) : null;
  const ct = condSrc ? toDigit(condSrc.tens) : null;
  const co = condSrc ? toDigit(condSrc.ones) : null;
  if (!ch || !ct || !co) return null;

  const base = normalizeDigitStatsBlock(x);
  if (!base) return null;

  // n補完（GASがn=0/未設定の時）
  let n = base.n;
  let nByPos: NextDigitStatsBlock["nByPos"] | undefined;

  if (isRecord(x.nByPos)) {
    const nh = toNumberSafe(x.nByPos.hundreds) ?? 0;
    const nt = toNumberSafe(x.nByPos.tens) ?? 0;
    const no = toNumberSafe(x.nByPos.ones) ?? 0;
    nByPos = { hundreds: nh, tens: nt, ones: no };
    if (!n || n <= 0) n = Math.min(nh, nt, no);
  }

  return {
    ...base,
    n,
    condition: { hundreds: ch, tens: ct, ones: co },
    ...(nByPos ? { nByPos } : {}),
  };
}

function normalizeLatest(x: unknown): Payload["latest"] {
  if (!isRecord(x)) return null;

  const number = to3Digits(x.number);
  if (!number) return null;

  // digits が無い場合は number から作る
  let digits: { hundreds: Digit; tens: Digit; ones: Digit } | null = null;
  if (isRecord(x.digits)) {
    const h = toDigit(x.digits.hundreds);
    const t = toDigit(x.digits.tens);
    const o = toDigit(x.digits.ones);
    if (h && t && o) digits = { hundreds: h, tens: t, ones: o };
  }
  if (!digits) {
    digits = { hundreds: number[0] as Digit, tens: number[1] as Digit, ones: number[2] as Digit };
  }

  const raw = isRecord(x.raw) ? x.raw : null;
  const rawObj =
    raw && typeof raw.drawDate === "string"
      ? {
          drawDate: raw.drawDate,
          number: to3Digits(raw.number) ?? (typeof raw.number === "string" ? raw.number : number),
          aNo: typeof raw.aNo === "string" ? raw.aNo : "",
          file: typeof raw.file === "string" ? raw.file : "",
        }
      : null;

  return { number, digits, raw: rawObj };
}

export async function GET() {
  try {
    const res = await fetch(GAS_EXEC_URL, { cache: "no-store" });
    const text = await res.text();

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      const payload: Payload = {
        ok: false,
        generatedAt: new Date().toISOString(),
        latest: null,
        frequentTop5: [],
        digitStats: null,
        nextDigitStats: null,
        error: "GAS returned non-JSON (permission / not deployed / wrong URL)",
        raw: text.slice(0, 400),
      };
      return NextResponse.json(payload, { status: 502 });
    }

    const ok = isRecord(parsed) && parsed.ok === true;

    const generatedAt =
      isRecord(parsed) && typeof parsed.generatedAt === "string"
        ? parsed.generatedAt
        : new Date().toISOString();

    const latest =
      isRecord(parsed) && "latest" in parsed
        ? normalizeLatest(parsed.latest)
        : null;

    const frequentTop5 =
      isRecord(parsed) && Array.isArray(parsed.frequentTop5)
        ? parsed.frequentTop5
            .map((x) => {
              if (!isRecord(x)) return null;
              const n = to3Digits(x.number) ?? (typeof x.number === "string" ? x.number : "");
              const c = toNumberSafe(x.count) ?? 0;
              if (!n) return null;
              return { number: n, count: c };
            })
            .filter((v): v is { number: string; count: number } => !!v)
        : [];

    const digitStats =
      isRecord(parsed) && "digitStats" in parsed
        ? normalizeDigitStatsBlock(parsed.digitStats)
        : null;

    const nextDigitStats =
      isRecord(parsed) && "nextDigitStats" in parsed
        ? normalizeNextDigitStats(parsed.nextDigitStats)
        : null;

    const safe: Payload = {
      ok,
      generatedAt,
      latest,
      frequentTop5,
      digitStats,
      nextDigitStats,
    };

    if (!ok && isRecord(parsed) && typeof parsed.error === "string") {
      safe.error = parsed.error;
    }

    return NextResponse.json(safe, { status: 200 });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Unknown error";
    const payload: Payload = {
      ok: false,
      generatedAt: new Date().toISOString(),
      latest: null,
      frequentTop5: [],
      digitStats: null,
      nextDigitStats: null,
      error: msg,
    };
    return NextResponse.json(payload, { status: 500 });
  }
}
