// app/numbers3/predict/page.tsx

type Digit = "0"|"1"|"2"|"3"|"4"|"5"|"6"|"7"|"8"|"9";

type MostLeast = { digit: Digit; count: number };

type DigitStatsBlock = {
  n: number; // 母数
  most: { hundreds: MostLeast; tens: MostLeast; ones: MostLeast };
  least:{ hundreds: MostLeast; tens: MostLeast; ones: MostLeast };
};

type NextDigitStatsBlock = DigitStatsBlock & {
  // route.ts 側で condition に統一している想定（basisでも吸収してくれてOK）
  condition: { hundreds: Digit; tens: Digit; ones: Digit };
};

type Payload = {
  ok: boolean;
  generatedAt: string;

  latest: null | {
    number: string; // "388"
    digits: { hundreds: Digit; tens: Digit; ones: Digit };
    raw: null | { drawDate: string; number: string; aNo: string; file: string };
  };

  frequentTop5: { number: string; count: number }[];

  // 全期間
  digitStats: null | DigitStatsBlock;

  // 条件付き：最新の位の値の回だけ見た「次回の位」最多/最小
  nextDigitStats: null | NextDigitStatsBlock;

  // route.ts が返すかもしれない（任意）
  error?: string;
};

async function getData(): Promise<Payload | null> {
  try {
    const res = await fetch("http://localhost:3000/api/numbers3/predict", { cache: "no-store" });
    if (!res.ok) return null;

    const json = (await res.json()) as Payload;
    if (!json?.ok) return null;

    return {
      ...json,
      frequentTop5: Array.isArray(json.frequentTop5) ? json.frequentTop5 : [],
      digitStats: json.digitStats ?? null,
      nextDigitStats: json.nextDigitStats ?? null,
    };
  } catch {
    return null;
  }
}

/** 10% を平均値として、平均との差を ±pt 表示（色分け用のclassも返す） */
function deltaPtInfo(count: number, n: number, base = 10): { text: string; cls: string } {
  if (!n || n <= 0) return { text: "—", cls: "pt-zero" };

  const pct = (count / n) * 100;
  const d = pct - base;

  if (Math.abs(d) < 1e-9) return { text: "±0.0pt", cls: "pt-zero" };

  const sign = d > 0 ? "+" : ""; // マイナスは d.toFixed が "-" を含む
  const text = `${sign}${d.toFixed(1)}pt`;
  const cls = d > 0 ? "pt-plus" : "pt-minus";

  return { text, cls };
}

function fmtPt(x?: MostLeast, n?: number) {
  if (!x || !n || n <= 0) return <>—</>;

  const info = deltaPtInfo(x.count, n);
  return (
    <>
      {x.digit}（{x.count}回 / <span className={info.cls}>{info.text}</span>）
    </>
  );
}

export default async function Page() {
  const data = await getData();

  const latestDigits = data?.latest?.digits ?? { hundreds:"0", tens:"0", ones:"0" };
  const latestRaw = data?.latest?.raw ?? null;

  return (
    <main className="container-sacred">
      <div className="kicker">Sacred Tech / Numbers3</div>
      <div className="h1">Numbers3 予想</div>

      {!data && (
        <p className="sub">
          データを取得できません（/api が落ちてる or GAS URL違い or GASが未デプロイ/権限）
        </p>
      )}

      {data && (
        <>
          <p className="sub">生成時刻：{new Date(data.generatedAt).toLocaleString("ja-JP")}</p>

          <div className="grid">
            {/* 左：最新当選 */}
            <section className="card">
              <h2>最新当選</h2>

              {latestRaw ? (
                <>
                  <div className="sub mono" style={{ marginBottom: 6 }}>
                    {latestRaw.drawDate} / {latestRaw.number}
                  </div>

                  <div className="bigNumber mono">{latestRaw.number}</div>

                  <div className="pillRow">
                    <div className="pill mono">百：{latestDigits.hundreds}</div>
                    <div className="pill mono">十：{latestDigits.tens}</div>
                    <div className="pill mono">一：{latestDigits.ones}</div>
                  </div>
                </>
              ) : (
                <p className="sub">最新当選がまだありません</p>
              )}
            </section>

            {/* 右：位ごとの最多/最小（全期間） */}
            <section className="card">
              <h2>位ごとの最多 / 最小（全期間）</h2>

              {!data.digitStats ? (
                <p className="sub">digitStats がまだ返っていません（GAS doGetの更新を確認）</p>
              ) : (
                <div className="sub mono" style={{ lineHeight: 2 }}>
                  <div className="pillRow" style={{ marginTop: 0 }}>
                    <div className="pill mono">母数 n={data.digitStats.n}</div>
                  </div>

                  <div>
                    百：最多 {fmtPt(data.digitStats.most.hundreds, data.digitStats.n)} ／ 最小{" "}
                    {fmtPt(data.digitStats.least.hundreds, data.digitStats.n)}
                  </div>
                  <div>
                    十：最多 {fmtPt(data.digitStats.most.tens, data.digitStats.n)} ／ 最小{" "}
                    {fmtPt(data.digitStats.least.tens, data.digitStats.n)}
                  </div>
                  <div>
                    一：最多 {fmtPt(data.digitStats.most.ones, data.digitStats.n)} ／ 最小{" "}
                    {fmtPt(data.digitStats.least.ones, data.digitStats.n)}
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* 条件付き：次回の最多/最小 */}
          <section className="card" style={{ marginTop: 16 }}>
            <h2>条件付き：次回の最多 / 最小</h2>

            {!data.nextDigitStats ? (
              <p className="sub">
                nextDigitStats がありません（GAS doGet が nextDigitStats を返しているか / route の吸収を確認）
              </p>
            ) : (
              <>
                <div className="pillRow" style={{ marginTop: 6 }}>
                  <div className="pill mono">条件：百={data.nextDigitStats.condition?.hundreds ?? "—"}</div>
                  <div className="pill mono">十={data.nextDigitStats.condition?.tens ?? "—"}</div>
                  <div className="pill mono">一={data.nextDigitStats.condition?.ones ?? "—"}</div>
                  <div className="pill mono">母数 n={data.nextDigitStats.n ?? "—"}</div>
                </div>

                <div className="sub mono" style={{ marginTop: 10, lineHeight: 2 }}>
                  <div>
                    百（次回百）：最多 {fmtPt(data.nextDigitStats.most.hundreds, data.nextDigitStats.n)} ／ 最小{" "}
                    {fmtPt(data.nextDigitStats.least.hundreds, data.nextDigitStats.n)}
                  </div>
                  <div>
                    十（次回十）：最多 {fmtPt(data.nextDigitStats.most.tens, data.nextDigitStats.n)} ／ 最小{" "}
                    {fmtPt(data.nextDigitStats.least.tens, data.nextDigitStats.n)}
                  </div>
                  <div>
                    一（次回一）：最多 {fmtPt(data.nextDigitStats.most.ones, data.nextDigitStats.n)} ／ 最小{" "}
                    {fmtPt(data.nextDigitStats.least.ones, data.nextDigitStats.n)}
                  </div>
                </div>
              </>
            )}
          </section>

          {/* 頻出TOP5 */}
          <section className="card" style={{ marginTop: 16 }}>
            <h2>頻出TOP5</h2>

            {data.frequentTop5.length === 0 ? (
              <p className="sub">まだありません</p>
            ) : (
              <ul className="list mono">
                {data.frequentTop5.map((x) => (
                  <li key={x.number}>
                    {x.number}（{x.count}回）
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
