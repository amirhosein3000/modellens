import { useState } from "react";
import { riskCurve, type Run, test } from "./evolution";
import { format } from "./format";
export function Risk({
  run,
  fa,
  inspect,
}: {
  run: Run;
  fa: boolean;
  inspect: (i: number) => void;
}) {
  const { t, num } = format(fa, { unit: "USD" });
  const [weight, set] = useState(run.penalty + 1);
  const { rows, delta, tie, ids } = riskCurve(run, weight);
  const names = [t("مبنا", "Baseline"), t("منتخب", "Selected")];
  const max = Math.max(1, ...rows.map((r) => r.other + 12 * r.merges));
  return (
    <section className="labPanel risk">
      <h2>
        {t(
          "اگر دو کالای متفاوت را یکی بگیریم چه می‌شود؟",
          "What if a false merge costs more?",
        )}
      </h2>
      <p>
        {t(
          "روی همان ۱۵ جفت ساختگی، هر پاسخ اشتباه یک واحد زیان دارد. وزن ادغام اشتباه را تغییر دهید. اجرای مدل و انتخاب اولیه ثابت می‌مانند.",
          "Replay the same 15 synthetic pairs. Each wrong answer costs one point unless it is a false merge. Adjust its weight without rerunning the model or changing prompt selection.",
        )}
      </p>
      <div className="evoGrid">
        <div>
          <label>
            {t("زیان هر ادغام اشتباه", "Loss per false merge")} · {num(weight)}×
            <input
              type="range"
              min="1"
              max="12"
              value={weight}
              onChange={(e) => set(+e.target.value)}
            />
          </label>
          <div className="weights">
            {[...new Set([1, run.penalty + 1, ...(tie ? [tie] : []), 12])]
              .sort((a, b) => a - b)
              .map((n) => (
                <button
                  key={n}
                  className="line"
                  aria-pressed={weight === n}
                  onClick={() => set(n)}
                >
                  {num(n)}×{" "}
                  {n === tie
                    ? t("برابری", "Tie")
                    : n === run.penalty + 1
                      ? t("آزمون", "Original")
                      : ""}
                </button>
              ))}
          </div>
        </div>
        <div aria-live="polite">
          {rows.map((r, i) => (
            <div className="loss" key={i}>
              <div className="spread">
                <b>{names[i]}</b>
                <bdi dir="ltr">
                  {num(r.other)} + {num(r.merges)} × {num(weight)} ={" "}
                  <strong>{num(r.loss)}</strong>
                </bdi>
              </div>
              <div className="track">
                <i style={{ width: (r.other / max) * 100 + "%" }} />
                <i style={{ width: ((r.merges * weight) / max) * 100 + "%" }} />
              </div>
            </div>
          ))}
          <strong>
            {delta === 0
              ? t("زیان دو نسخه برابر است.", "Both prompts have equal loss.")
              : names[delta > 0 ? 1 : 0] +
                " · " +
                num(Math.abs(delta)) +
                " " +
                t("واحد زیان کمتر", "fewer loss points")}
          </strong>
        </div>
      </div>
      <p>
        {t(
          "خاکستری برای سایر خطاها و نارنجی برای ادغام اشتباه است. این وزن فرضی است و هزینهٔ توکن را شامل نمی‌شود.",
          "Grey shows other errors. Orange shows weighted false merges. These hypothetical points exclude token costs.",
        )}
      </p>
      <div className="weights">
        {ids.map((i) => (
          <button key={i} className="line" onClick={() => inspect(i)}>
            {t("بررسی ادغام اشتباه", "Inspect false merge")} ·{" "}
            <bdi>{test[i].id}</bdi>
          </button>
        ))}
      </div>
    </section>
  );
}
