import presets from "../backend/penalties.json";
const colab =
  "https://colab.research.google.com/github/amirhosein3000/modellens/blob/main/ModelLens.ipynb";
import { spaceURL, hosted } from "./hosted";
import { Risk } from "./Risk";
import { useState, useRef } from "react";
import { Download, FlaskConical } from "lucide-react";
import saved from "../backend/evolution.json";
import { check, measures, test, validation, type Run } from "./evolution";
import { format } from "./format";
import { download } from "./arenaData";
import "./evolution.css";

const pages = import.meta.env.MODE === "pages";
export function Evolution({ fa }: { fa: boolean }) {
  const { t, num } = format(fa, { unit: "USD" });
  const [run, setRun] = useState<Run>(saved),
    [active, view] = useState(saved.winner),
    [idx, pick] = useState(1);
  const [origin, source] = useState<"sample" | "file" | "local" | "space">(
    "sample",
  );
  const [baseline, write] = useState(saved.candidates[0].prompt),
    [penalty, change] = useState(saved.penalty);
  const [busy, working] = useState(false),
    [error, fail] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const selected = run.candidates[active],
    base = run.candidates[0],
    winner = run.candidates[run.winner];
  const m = measures(selected.validation, validation, run.penalty);
  const stats = [base, winner].map((c) => measures(c.test!, test, run.penalty));
  const label = (x: string) =>
    x === "match"
      ? t("یکسان", "Match")
      : x === "different"
        ? t("متفاوت", "Different")
        : t("بررسی", "Review");
  const names = [
    t("مبنا", "Baseline"),
    t("مثال‌های برچسب‌دار", "Labeled examples"),
    t("مثال‌های تأییدشده", "Bootstrapped"),
    t("جست‌وجوی تصادفی ۱", "Random search 1"),
    t("جست‌وجوی تصادفی ۲", "Random search 2"),
  ];
  function accept(data: Run, kind: typeof origin) {
    setRun(check(data));
    source(kind);
    view(data.winner);
    pick(1);
    fail(false);
  }
  async function start() {
    working(true);
    fail(false);
    try {
      const res = await fetch("/api/arena/evolve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-ModelLens": "arena-v1",
        },
        body: JSON.stringify({ baseline, penalty }),
      });
      if (!res.ok) throw Error();
      accept(await res.json(), "local");
    } catch {
      fail(true);
    } finally {
      working(false);
    }
  }
  return (
    <main className="arena wrap evolution">
      <div className="labHead spread">
        <h1>
          <FlaskConical />
          {t("تکامل پرامپت", "Prompt Evolution")} · DSPy
        </h1>
        <a href="#matching" className="line">
          {t("تطبیق کالا", "Product matching")}
        </a>
      </div>
      <p>
        {origin === "space"
          ? t("اجرای فضای عمومی", "Hugging Face CPU run")
          : origin === "sample"
            ? t("بازپخش اجرای ثبت‌شده روی پردازندهٔ محلی", "Recorded CPU run")
            : origin === "file"
              ? t("گزارش واردشده توسط شما", "Your imported report")
              : t("اجرای تازه روی این دستگاه", "New run on this device")}{" "}
        ·{" "}
        <button
          className="line"
          onClick={() =>
            document.querySelector(".risk")?.scrollIntoView({ block: "center" })
          }
        >
          {t("هزینهٔ اشتباه را بسنجید", "Explore error costs")}
        </button>{" "}
        · <bdi>{run.model}</bdi> · {num(run.calls)} {t("فراخوانی", "calls")}
      </p>
      <section className="labPanel presets">
        <div className="spread">
          <h2>
            {t(
              "جریمهٔ ادغام اشتباه را مقایسه کنید",
              "Compare false merge penalties",
            )}
          </h2>
          <a className="line" href={colab} target="_blank" rel="noreferrer">
            {t("اجرای تازه در Colab", "Run in Colab")} ↗
          </a>
        </div>
        <p>
          {t(
            "چهار اجرای ثبت‌شده با پرامپت یکسان. ممکن است نتیجه روی دستگاه دیگر تغییر کند. برای اجرای تازه در محیط CPU رایگان، در Colab گزینهٔ Run all را بزنید و نتیجه را پایین صفحه باز کنید.",
            "Four recorded searches with the same starting prompt. Results can vary across machines. For a fresh run, choose a free CPU in Colab, select Run all, then import the downloaded report below.",
          )}
        </p>
        <div className="evoActions">
          {[presets[0], presets[1], saved, presets[2]].map((r) => (
            <button
              key={r.penalty}
              className="line"
              disabled={busy}
              aria-pressed={origin === "sample" && run.penalty === r.penalty}
              onClick={() => {
                accept(r, "sample");
                change(r.penalty);
              }}
            >
              {t("جریمه", "Penalty")} {num(r.penalty)}
            </button>
          ))}
        </div>
        <p role="status">
          {t("جریمهٔ گزارش فعلی", "Current report penalty")} · {num(run.penalty)}
          　{t("نسخهٔ منتخب", "Selected candidate")} · {num(run.winner + 1)}
        </p>
      </section>
      {pages && spaceURL && (
        <section className="labPanel">
          <h2>{t("آزمایش آنلاین با Qwen", "Run Qwen online")}</h2>
          <p>
            {t(
              "فقط جریمه به فضای عمومی ارسال می‌شود. پرامپت و نمونه‌ها ثابت‌اند. نتیجه تا ده دقیقه بازاستفاده می‌شود.",
              "Only the penalty goes to the public Space. It uses a fixed prompt and synthetic examples. Results may be reused for ten minutes.",
            )}
          </p>
          <label>
            {t("جریمهٔ ادغام اشتباه", "False merge penalty")}{" "}
            <select
              disabled={busy}
              value={penalty}
              onChange={(e) => change(+e.target.value)}
            >
              {[0, 1, 2, 3].map((x) => (
                <option key={x} value={x}>
                  {num(x)}
                </option>
              ))}
            </select>
          </label>
          <button
            className="line"
            disabled={busy}
            onClick={async () => {
              working(true);
              fail(false);
              try {
                accept(
                  await hosted(penalty, AbortSignal.timeout(600000)),
                  "space",
                );
              } catch {
                fail(true);
              } finally {
                working(false);
              }
            }}
          >
            {busy
              ? t("در حال اجرا…", "Running…")
              : t("اجرای آنلاین", "Run online")}
          </button>
          {error && (
            <p role="alert">
              {t(
                "فضا مشغول است یا در دسترس نیست. گزارش قبلی حفظ شد.",
                "Space busy or unavailable. Previous results retained.",
              )}
            </p>
          )}
        </section>
      )}
      <div className="evoGrid">
        <section className="labPanel">
          <h2>{t("انتخاب از میان ۵ پرامپت", "Choosing among 5 prompts")}</h2>
          <p>
            {t(
              "هر پاسخ درست یک امتیاز دارد. جریمهٔ ادغام اشتباه",
              "One point per correct label. False merge penalty",
            )}{" "}
            · {num(run.penalty)}
            <br />
            {t(
              "امتیاز روی ۱۲ جفت اعتبارسنجی محاسبه شده است.",
              "Scored on 12 validation pairs.",
            )}
          </p>
          <div className="trials">
            {run.candidates.map((c, i) => (
              <button
                key={i}
                aria-pressed={i === active}
                onClick={() => view(i)}
              >
                <span>
                  {num(i + 1)} · {names[i]}{" "}
                  {i === run.winner && <small>{t("منتخب", "Selected")}</small>}
                </span>
                <bdi>{num(c.points)}</bdi>
                <i>
                  <em
                    style={{
                      width:
                        (Math.abs(c.points) /
                          Math.max(
                            1,
                            ...run.candidates.map((x) => Math.abs(x.points)),
                          )) *
                          50 +
                        "%",
                      left: c.points >= 0 ? "50%" : undefined,
                      right: c.points < 0 ? "50%" : undefined,
                      background:
                        c.points < 0 ? "var(--warn)" : "var(--accent)",
                    }}
                  />
                </i>
              </button>
            ))}
          </div>
        </section>
        <section className="labPanel" aria-live="polite">
          <div className="spread">
            <h2>
              {t("نسخهٔ", "Variant")} {num(active + 1)}
            </h2>
            <bdi>
              {selected.demoIds.join(" · ") || t("بدون مثال", "Zero-shot")}
            </bdi>
          </div>
          <p>
            {num(m.correct)} {t("درست", "correct")} · {num(m.merges)}{" "}
            {t("ادغام اشتباه", "false merges")} · {num(m.tokens)}{" "}
            {t("توکن", "tokens")}
          </p>
          <pre
            dir="ltr"
            tabIndex={0}
            aria-label={t("متن پرامپت", "Prompt text")}
          >
            {selected.prompt.startsWith(base.prompt) ? (
              <>
                {base.prompt}
                <mark>{selected.prompt.slice(base.prompt.length)}</mark>
              </>
            ) : (
              selected.prompt
            )}
          </pre>
          <button
            className="line"
            onClick={() =>
              download(
                {
                  prompt: selected.prompt,
                  demoIds: selected.demoIds,
                  points: selected.points,
                },
                "prompt-" + (active + 1),
              )
            }
          >
            <Download />
            {t("دریافت این نسخه", "Export this variant")}
          </button>
        </section>
      </div>
      <section className="labPanel finalTest">
        <div className="spread">
          <h2>
            {t("آزمون نهایی روی ۱۵ جفت تازه", "Final test on 15 fresh pairs")}
          </h2>
          <button
            className="primary"
            onClick={() =>
              download(
                {
                  prompt: winner.prompt,
                  metric: "correct - penalty × false merges",
                  penalty: run.penalty,
                  seed: winner.seed,
                  demoIds: winner.demoIds,
                },
                "selected-prompt",
              )
            }
          >
            <Download />
            {t("دریافت پرامپت منتخب", "Export selected prompt")}
          </button>
        </div>
        <p>
          {t(
            "انتخاب نسخه قبل از آزمون نهایی انجام شد. انتخاب ردیف بالا نتیجهٔ این مقایسه را تغییر نمی‌دهد.",
            "Selection was frozen before this test. Browsing variants above leaves this comparison unchanged.",
          )}
        </p>
        <div className="evoGrid">
          <div className="scoreTable">
            <div>
              <span></span>
              <b>{t("مبنا", "Baseline")}</b>
              <b>
                {t("منتخب", "Selected")} · {num(run.winner + 1)}
              </b>
            </div>
            {(
              ["correct", "merges", "reviews", "tokens", "points"] as const
            ).map((key, i) => (
              <div key={key}>
                <span>
                  {
                    [
                      t("پاسخ درست", "Correct"),
                      t("ادغام اشتباه", "False merges"),
                      t("نیاز به بررسی", "For review"),
                      t("کل توکن‌ها", "Total tokens"),
                      t("امتیاز", "Score"),
                    ][i]
                  }
                </span>
                {stats.map((s, j) => (
                  <bdi key={j}>{num(s[key])}</bdi>
                ))}
              </div>
            ))}
          </div>
          <div className="exampleDetail">
            <label>
              {t("مقایسهٔ پاسخ‌ها", "Inspect predictions")}
              <select value={idx} onChange={(e) => pick(+e.target.value)}>
                {test.map((row, i) => (
                  <option value={i} key={row.id}>
                    {row.id} · {label(row.expected)}
                  </option>
                ))}
              </select>
            </label>
            <div dir="auto">{test[idx].left}</div>
            <div dir="auto">{test[idx].right}</div>
            <p>
              {t("مرجع", "Reference")} · {label(test[idx].expected)}
            </p>
            <div>
              {t("مبنا", "Baseline")} · {label(base.test![idx].output)}　
              {t("منتخب", "Selected")} · {label(winner.test![idx].output)}
            </div>
          </div>
        </div>
        <div className="takeaway">
          {stats[1].points < stats[0].points
            ? t(
                "امتیاز نسخهٔ منتخب در آزمون نهایی کمتر شد. فعلاً مبنا را حفظ می‌کنیم.",
                "The selected prompt scored lower on the final test. Keep the baseline for now.",
              )
            : stats[1].points === stats[0].points
              ? t(
                  "در آزمون نهایی امتیاز دو نسخه برابر است.",
                  "The final scores are tied.",
                )
              : t(
                  "نسخهٔ منتخب روی این نمونه‌ها امتیاز بالاتری گرفت. پیش از استفاده روی داده‌های واقعی بررسی کنید.",
                  "The selected prompt scored higher on this sample. Verify on real data before deployment.",
                )}
        </div>
        <p>
          <bdi>
            DSPy {run.dspy} · {run.optimizer}
          </bdi>
        </p>
        <p>
          {t(
            "۱۲ جفت آموزشی، ۱۲ جفت اعتبارسنجی و ۱۵ جفت آزمون، همگی ساختگی‌اند. در تساوی، نسخهٔ زودتر انتخاب می‌شود. اجرای دوباره روی همین آزمون، شواهد مستقل جدیدی نمی‌سازد.",
            "12 training, 12 validation and 15 test pairs, all synthetic. Earlier trials win ties. Reusing the test set does not provide new independent evidence.",
          )}
        </p>
        <button
          className="line"
          onClick={() =>
            download(
              { ...run, validationCases: validation, testCases: test },
              "evolution",
            )
          }
        >
          <Download />
          {t("دریافت نتایج کامل", "Export full results")}
        </button>
      </section>
      <Risk
        key={JSON.stringify([run.created, run.penalty])}
        run={run}
        fa={fa}
        inspect={(i) => {
          pick(i);
          const el = document.querySelector<HTMLSelectElement>(
            ".exampleDetail select",
          );
          el?.focus({ preventScroll: true });
          el?.scrollIntoView({ block: "center" });
        }}
      />
      <section className="labPanel customRun">
        <h2>{t("آزمایش با پرامپت شما", "Try your own prompt")}</h2>
        <p>
          {t(
            "خروجی به سه برچسب match، different و review محدود است. امتیاز سایر خطاها صفر است.",
            "Outputs are constrained to match, different and review. Other errors score zero.",
          )}
        </p>
        <label>
          {t("پرامپت مبنا", "Baseline prompt")}
          <textarea
            dir="auto"
            rows={4}
            maxLength={800}
            value={baseline}
            disabled={busy}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label>
          {t("جریمهٔ هر ادغام اشتباه", "Penalty per false merge")}
          <select
            value={penalty}
            disabled={busy}
            onChange={(e) => change(+e.target.value)}
          >
            {[0, 1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {num(n)}
              </option>
            ))}
          </select>
        </label>
        {pages ? (
          <>
            <p>
              {t(
                "تنظیمات را دریافت کنید. در Colab گزینهٔ upload_settings را فعال کنید و Run all را بزنید. فقط تنظیمات غیرمحرمانه را به گوگل بدهید. اجرای محلی با فرمان زیر هم ممکن است.",
                "Export settings, enable upload_settings in Colab and choose Run all. Only upload non-sensitive settings to Google. Alternatively run the command below on a local Qwen setup.",
              )}
            </p>
            <a href={colab} target="_blank" rel="noreferrer">
              Google Colab ↗
            </a>{" "}
            ·{" "}
            <a
              href="https://github.com/amirhosein3000/modellens#prompt-evolution"
              target="_blank"
              rel="noreferrer"
            >
              {t("راهنمای اجرای محلی", "Local setup guide")}
            </a>
            <pre dir="ltr">
              python -m backend.evolve --config modellens-settings.json
            </pre>
          </>
        ) : (
          <p>
            {t(
              "اجرای محلی به DSPy و Qwen و فعال بودن ML_LOCAL_DSPY نیاز دارد. حداکثر ۱۲۶ پیش‌بینی روی پردازنده انجام می‌شود.",
              "Requires DSPy, Qwen and ML_LOCAL_DSPY enabled. Up to 126 CPU predictions.",
            )}
          </p>
        )}
        <div className="evoActions">
          {!pages && (
            <button
              className="primary"
              disabled={!baseline.trim() || busy}
              onClick={start}
            >
              {busy
                ? t("در حال اجرا…", "Running…")
                : t("اجرای محلی DSPy", "Run DSPy locally")}
            </button>
          )}
          <button
            className="line"
            disabled={!baseline.trim() || busy}
            onClick={() => download({ baseline, penalty }, "settings")}
          >
            {t("دریافت تنظیمات", "Export settings")}
          </button>
          <button
            className="line"
            disabled={busy}
            onClick={() => file.current?.click()}
          >
            {t("باز کردن نتیجه", "Import result")}
          </button>
          <input
            hidden
            style={{ display: "none" }}
            aria-label={t("فایل نتیجهٔ آزمایش", "Experiment report file")}
            ref={file}
            type="file"
            accept=".json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              try {
                if (f.size > 262144) throw Error();
                accept(JSON.parse(await f.text()), "file");
              } catch {
                fail(true);
              }
            }}
          />
          <button
            className="line"
            disabled={busy}
            onClick={() => {
              accept(saved, "sample");
              write(saved.candidates[0].prompt);
              change(saved.penalty);
            }}
          >
            {t("بازنشانی", "Reset")}
          </button>
        </div>
        {error && (
          <p role="alert">
            {t(
              "فایل گزارش یا تنظیمات اجرای محلی را بررسی کنید.",
              "Check the report file or your local runtime settings.",
            )}
          </p>
        )}
        <p role="status">
          {busy
            ? t(
                "اجرا ممکن است چند دقیقه طول بکشد.",
                "This can take a few minutes.",
              )
            : origin !== "sample" &&
              t(
                "گزارش جدید بالای صفحه آماده است.",
                "New results are ready above.",
              )}
        </p>
      </section>
    </main>
  );
}

