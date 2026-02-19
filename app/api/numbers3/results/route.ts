import { NextResponse } from "next/server";

const GAS_URL =
  "https://script.google.com/macros/s/AKfycbxpL3ObOhPxOXpnM-4hXVo-isdU1Hl9eGyT2V81gR7AFB0Bbk8u_1U6o114IwSSdAya/exec";

type Numbers3Row = {
  date: string;   // "yyyy-mm-dd"
  draw: number;   // 抽せん回
  number: string; // "905" など（3桁）
};

type GasLatestResponse = {
  ok: boolean;
  count?: number;
  data?: Numbers3Row[];
  error?: string;
};

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);

    // /api/numbers3/results?limit=30 みたいに叩ける
    const limit = searchParams.get("limit") ?? "30";

    const url = new URL(GAS_URL);
    url.searchParams.set("type", "numbers3_latest");
    url.searchParams.set("limit", limit);

    const res = await fetch(url.toString(), {
      method: "GET",
      // 開発中は毎回最新を取りたいので no-store 推奨
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `Upstream(GAS) HTTP ${res.status}` },
        { status: 502 }
      );
    }

    const json = (await res.json()) as GasLatestResponse;

    // GAS側が ok:false を返してた場合
    if (!json.ok) {
      return NextResponse.json(
        { ok: false, error: json.error ?? "GAS returned ok:false" },
        { status: 502 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        count: json.count ?? (json.data?.length ?? 0),
        data: json.data ?? [],
      },
      { status: 200 }
    );
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: String(e) },
      { status: 500 }
    );
  }
}
