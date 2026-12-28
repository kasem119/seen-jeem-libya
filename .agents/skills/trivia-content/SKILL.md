---
name: trivia-content
description: Create, structure, fact-check and calibrate Seen Jeem Libya trivia questions. Use whenever generating, editing, verifying, importing or reviewing categories and questions.
---

# Trivia Content & Fact-Checking Skill

Supporting files:

- JSON Schema: [`references/question.schema.json`](./references/question.schema.json)
- Launch Category Guide: [`references/category-guide.md`](./references/category-guide.md)
- Example Template (fake drafts only): [`templates/questions.example.json`](./templates/questions.example.json)

## Zero-Hallucination Policy

- **Never write a fact from memory alone.**
- Every question requires **≥2 independent reliable sources** from **distinct publishers/domains**.
  - Wikipedia may count as **at most 1** of the 2 sources — never both.
  - Prefer official/government portals, UNESCO, Britannica, academic papers/books, FIFA/CAF/club official sites, museum archives, and reputable major news outlets.
- Record for each source: `url`, `title`, `publisher`, `accessedAt` (ISO date), and a short supporting `quote`/snippet.
- If fewer than 2 reliable sources exist or credible sources disagree, **do not create the question** — record the discarded idea and reason in `content/rejected-ideas.md`.

## Mandatory 5-Step Workflow

1. **Research:** Gather primary/secondary references using `search_web` or a `research` subagent.
2. **Draft:** Write questions in `content/questions/<categoryId>.json` conforming to `references/question.schema.json`, with `status: "pending_review"`.
3. **Independent Verification:** A **different agent/model** than the drafter re-opens the cited sources, confirms exact factual match, checks ambiguity/sensitivity, and records `verification.verifiedBy`, `verification.verifiedAt`, and `verification.notes`.
4. **Automated Validation:** Run `pnpm content:validate` (schema check, unique IDs, ≥2 distinct source domains, tier counts, near-duplicate prompt detection).
5. **Owner Approval:** **Only the owner** (via the Admin Dashboard) may change `status` from `pending_review` to `approved`.

## Question Schema Reference

| Field                                    | Rules                                                                               |
| ---------------------------------------- | ----------------------------------------------------------------------------------- |
| `id`                                     | Unique slug `<categorySlug>-<4digit>`, e.g. `lib-history-0001`                      |
| `categoryId`                             | Must match one of the catalog slugs in `category-guide.md`                          |
| `tier`                                   | `200`, `400`, or `600`                                                              |
| `type`                                   | `"open"` (Phase 1 default) or `"mcq"` (reserved for future modes)                   |
| `prompt.text`                            | Clear question, `<= 140` characters, single unambiguous answer                      |
| `prompt.media`                           | Optional `{ kind: "image", r2Key \| localPath, alt, credit, license }`              |
| `answer.text`                            | Canonical short answer                                                              |
| `answer.acceptable`                      | Optional array of alternate spellings/forms accepted by the host                    |
| `answer.explanation`                     | Optional 1–2 lines displayed on reveal                                              |
| `options`                                | Required **only** when `type === "mcq"` (4 options, exactly 1 correct)              |
| `language`                               | `"msa"` or `"ly-dialect"`                                                           |
| `difficultyRationale`                    | Brief reason explaining why it fits tier `200`, `400`, or `600`                     |
| `tags`                                   | Optional keywords (region, era, subtopic)                                           |
| `timeSensitive` + `asOf`                 | Boolean flag + ISO date for facts that could change over time (prefer stable facts) |
| `sources`                                | Array of **≥2** source objects from distinct domains                                |
| `verification`                           | `{ verifiedBy, verifiedAt, notes }` filled by the independent verifier              |
| `status`                                 | `draft` \| `pending_review` \| `approved` \| `rejected` \| `retired`                |
| `createdBy` / `reviewedBy` / `createdAt` | Provenance and timestamps                                                           |

## Difficulty Calibration

- **200 points (Easy):** Most Libyan adults know this immediately.
  - _Illustrative only — not verified, do not import:_ "ما هي عاصمة ليبيا؟" / "كم عدد أيام الأسبوع؟"
- **400 points (Medium):** An engaged fan, reader, or educated adult knows this.
  - _Illustrative only — not verified, do not import:_ "في أي مدينة أثرية توجد بوابة... [placeholder]؟" / "أي منتخب فاز بكأس... في سنة [placeholder]؟"
- **600 points (Hard):** Specialist or deep knowledge — challenging yet fair and answerable without guessing obscure trivia.
  - _Illustrative only — not verified, do not import:_ "ما الاسم التاريخي القديم لـ... [placeholder]؟" / "في أي عام أُدرج موقع... على قائمة... [placeholder]؟"

## Writing Quality Rules

- Exactly **one** unambiguous correct answer.
- Avoid trick wording, double negatives, and "which of the following" phrasing in `open` questions.
- Do not demand arbitrary decimal precision; if numeric tolerance makes sense, document acceptable range in `answer.acceptable`.
- Maintain consistent Arabic spelling (hamzas `أ/إ/آ`, `تاء مربوطة` vs `هاء`).
- Zero answer leakage inside `prompt.text` or `prompt.media.alt`.

## Sensitivity Policy

- **Politics:** Exclude divisive politics — **no post-2011 conflict**, armed factions, or controversies involving living politicians. Gaddafi-era history is permitted **only** as neutral, verifiable dates/facts if relevant at all.
- **Unity & Respect:** No tribal or regional mockery. Treat all regions (Tripolitania, Cyrenaica, Fezzan) and Amazigh, Tebu, and Tuareg heritage with equal respect.
- **Religion:** No sectarian debates or disputed _fiqh_ questions. Stick to consensus knowledge (Quran, Seerah, Prophets, pillars, major Islamic history).
- **Safety:** No graphic violence or questions about victims of violence.

## Picture Trivia (`landmarks-pictures`)

- Only use images with clear, documented licenses: own photography, `CC0`, `CC-BY` (with attribution), or verified Wikimedia Commons files with license URL/name recorded.
- No identifiable photographs of private individuals.
- Descriptive Arabic `alt` text is required (written so it does not leak the answer).

## Batch Production Targets

- **Minimum per launch category:** **18** verified questions (`6` per tier: `200`, `400`, `600`).
- **Target per launch category:** **24** verified questions (`8` per tier).
- Balance subtopics evenly within each category.
- Parallelize drafting across categories using `run-workflow`, keeping verification in a separate cross-model pass.

## Automated Validation (`pnpm content:validate`)

Must verify:

1. Full JSON Schema compliance (`references/question.schema.json`).
2. Globally unique `id` across all category files.
3. Minimum 2 `sources` per question with **distinct normalized domains**.
4. Tier distribution counts (warn if `< 6` per tier for a launch category).
5. Near-duplicate prompt detection (normalized Arabic text similarity check).
6. Media license & `alt` presence for any question with `prompt.media`.
