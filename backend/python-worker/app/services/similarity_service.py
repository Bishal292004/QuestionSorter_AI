from rapidfuzz import fuzz


def find_near_duplicates(candidates: list, existing_questions: list, threshold: float = 82.0) -> list:
    """
    Compare candidate extracted questions against existing subject questions
    using RapidFuzz token_set_ratio and ratio to flag potential near-duplicates.
    """
    matches = []
    for cand in candidates:
        cand_id = cand.get("id")
        cand_norm = (cand.get("normalized_text") or "").strip()
        if not cand_norm:
            continue

        best_match = None
        best_score = 0.0

        for exist in existing_questions:
            exist_norm = (exist.get("normalized_text") or "").strip()
            if not exist_norm or cand_norm == exist_norm:
                continue

            score = (
                0.6 * fuzz.ratio(cand_norm, exist_norm)
                + 0.4 * fuzz.token_set_ratio(cand_norm, exist_norm)
            )
            if score >= threshold and score > best_score:
                best_score = score
                best_match = exist

        if best_match:
            matches.append({
                "candidate_id": cand_id,
                "existing_question_id": best_match.get("id"),
                "similarity_score": round(best_score, 2),
            })

    return matches
