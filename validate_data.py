#!/usr/bin/env python3
"""
Kontrola a sloučení dat z DataPipe – hlavní studie (pilot).

Použití:
    python3 validate_data.py <složka_nebo_zip_s_daty> [--version pilot-2026-12-10-v1] [--out data_wide.csv]

Co dělá:
  * načte všechny .csv soubory (každý = jeden dokončený respondent),
  * ověří, že každý soubor má právě jeden souhrnný řádek (trial_kind = final_summary),
    správnou verzi, platný stimul, shodu stimulu s podmínkou DataPipe
    a všechny odpovědi v povoleném rozsahu,
  * upozorní na duplicitní participant_id, testovací záznamy a jiné verze,
  * vypíše počty respondentů v 6 podmínkách,
  * uloží jednu tabulku „jeden řádek = jeden respondent“ (data_wide.csv) – jen platné záznamy.
Soubory .partial.json (nedokončené) jen spočítá, do tabulky je nezahrnuje.
Potřebuje jen standardní Python 3 (žádné balíčky).
"""
import argparse, csv, io, sys, zipfile
from collections import Counter
from pathlib import Path

STIMULI = ["A_O", "A_C", "A_N", "B_O", "B_C", "B_N"]
AGES = ["18-24", "25-34", "35-44", "45-54", "55-64", "65+"]
PARTIES = ["ANO", "KDU_CSL", "KSCM", "MOTORISTE", "ODS", "PIRATI", "PRISAHA", "SOCDEM", "SPD", "STAN",
           "ZELENI", "TOP09", "TRIKOLORA", "JINA", "ZADNA"]
BFI = [f"bfi{i:02d}" for i in range(1, 19)]

def int_range(lo, hi):
    def check(v):
        try:
            n = int(v)
        except (TypeError, ValueError):
            return False
        return str(n) == str(v).strip() and lo <= n <= hi
    return check

RULES = {
    "age": lambda v: v in AGES,
    "gender": lambda v: v in ("zena", "muz"),
    "edu": int_range(1, 4),
    "pol_interest": int_range(1, 4),
    "pol_orient": int_range(1, 5),
    "party": lambda v: v in PARTIES,
    "party_attach": int_range(0, 10),
    **{b: int_range(1, 5) for b in BFI},
    "therm": int_range(0, 100),
    "q2_trust": int_range(1, 7),
    "q2_comp": int_range(1, 7),
    "vote": int_range(1, 7),
    "persuasive": int_range(1, 7),
    "effective": int_range(1, 7),
    "suspicion": lambda v: len((v or "").strip()) >= 2,
    "mc_open": int_range(1, 7),
    "mc_consc": int_range(1, 7),
    "mc_neuro": int_range(1, 7),
    "realism": int_range(1, 7),
}

WIDE_COLUMNS = (["participant_id", "study_version", "started_at", "completed_at", "reload_count",
                 "datapipe_condition", "stim", "topic", "topic_name", "frame"]
                + list(RULES.keys())
                + ["rt_demographics", "rt_bfi", "rt_instructions", "rt_stimulus", "rt_suspicion", "rt_check",
                   "zoom_opens_stimulus", "zoom_opens_check", "viewport_w", "viewport_h", "coarse_pointer",
                   "user_agent", "source_file"])

def read_sources(path):
    p = Path(path)
    if p.is_file() and p.suffix == ".zip":
        with zipfile.ZipFile(p) as z:
            for name in sorted(z.namelist()):
                yield name, z.read(name).decode("utf-8-sig")
    elif p.is_dir():
        for f in sorted(p.rglob("*")):
            if f.is_file():
                yield str(f.relative_to(p)), f.read_text(encoding="utf-8-sig")
    else:
        sys.exit(f"Nenalezeno: {path}")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("data")
    ap.add_argument("--version", default=None, help="očekávaná study_version (jinak se jen vypíšou nalezené verze)")
    ap.add_argument("--out", default="data_wide.csv")
    args = ap.parse_args()

    wide, problems, partials, versions = [], [], 0, Counter()
    for name, text in read_sources(args.data):
        base = Path(name).name
        if base.endswith(".partial.json"):
            partials += 1
            continue
        if not base.endswith(".csv") or base.startswith("._") or base == Path(args.out).name:
            continue
        rows = list(csv.DictReader(io.StringIO(text)))
        summary = [r for r in rows if r.get("trial_kind") == "final_summary"]
        if len(summary) != 1:
            problems.append((base, f"{len(summary)} souhrnných řádků (očekáván 1)"))
            continue
        s = summary[0]
        versions[s.get("study_version", "")] += 1
        issues = []
        if args.version and s.get("study_version") != args.version:
            issues.append(f"jiná verze: {s.get('study_version')}")
        if s.get("test_mode", "").lower() == "true":
            issues.append("testovací záznam (test_mode)")
        stim = s.get("stim")
        if stim not in STIMULI:
            issues.append(f"neplatný stim: {stim}")
        else:
            cond = s.get("datapipe_condition", "")
            if cond != "" and (not cond.isdigit() or STIMULI[int(cond)] != stim):
                issues.append(f"stim {stim} neodpovídá podmínce {cond}")
            if s.get("topic") != stim[0] or s.get("frame") != stim[2]:
                issues.append("topic/frame neodpovídá stimu")
        bad = [k for k, ok in RULES.items() if not ok(s.get(k))]
        if bad:
            issues.append("chybí/mimo rozsah: " + ", ".join(bad))
        if s.get("integrity_ok", "").lower() != "true":
            issues.append(f"integrity_ok = {s.get('integrity_ok')} ({s.get('missing_fields')})")
        # stránkové řádky musí souhlasit se souhrnem (kontrola, že se nic neztratilo)
        for r in rows:
            if r.get("trial_kind") in ("demographics", "bfi", "stimulus_dv", "suspicion"):
                for k in RULES:
                    if k in r and r[k] != "" and r[k] != s.get(k):
                        issues.append(f"{k}: stránka {r[k]} × souhrn {s.get(k)}")
        if issues:
            problems.append((base, "; ".join(issues)))
            continue
        out = {c: s.get(c, "") for c in WIDE_COLUMNS}
        out["source_file"] = base
        wide.append(out)

    dup = [pid for pid, n in Counter(r["participant_id"] for r in wide).items() if n > 1]
    if dup:
        for pid in dup:
            problems.append((pid, "duplicitní participant_id – ponechán jen první záznam"))
        seen, kept = set(), []
        for r in sorted(wide, key=lambda r: r["completed_at"]):
            if r["participant_id"] not in seen:
                seen.add(r["participant_id"]); kept.append(r)
        wide = kept

    with open(args.out, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=WIDE_COLUMNS)
        w.writeheader(); w.writerows(wide)

    print(f"Platní dokončení respondenti: {len(wide)}")
    print(f"Nedokončené (.partial.json, nezahrnuto): {partials}")
    print("Nalezené verze: " + ", ".join(f"{v or '(prázdná)'}: {n}" for v, n in versions.items()))
    counts = Counter(r["stim"] for r in wide)
    print("Počty v podmínkách: " + "  ".join(f"{s}={counts.get(s, 0)}" for s in STIMULI))
    if problems:
        print(f"\nProblémy ({len(problems)}):")
        for name, msg in problems:
            print(f"  {name}: {msg}")
    else:
        print("Žádné problémy.")
    print(f"\nUloženo: {args.out}")

if __name__ == "__main__":
    main()
