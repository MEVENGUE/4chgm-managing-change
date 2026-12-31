"""Opt-in qualitative comment. Only a fixed list of numerical totals may leave the API."""

import json
import logging
import re

from app.config import get_settings

logger = logging.getLogger(__name__)

_LANGUAGE = {"fr": "French", "en": "English", "de": "German", "ja": "Japanese", "zh": "Simplified Chinese", "ru": "Russian"}


def indicators(snapshot) -> dict:
    return {
        "initiatives": snapshot.total,
        "completed": snapshot.completed,
        "mean_progress_pct": snapshot.avg_progress,
        "overdue_initiatives": snapshot.late,
        "open_high_risk": snapshot.risk_counts[2],
        "open_with_pending_dependencies": snapshot.blocked,
        "over_budget_initiatives": snapshot.over_budget,
        "budget_usd": str(snapshot.planned),
        "spent_usd": str(snapshot.spent),
        "estimated_final_cost_usd": str(snapshot.projected),
        "groups": snapshot.groups,
        "measured_groups": snapshot.measured,
        "groups_below_usage_target": snapshot.behind,
        "overdue_actions": snapshot.overdue_actions,
    }


def optional_comment(snapshot, locale: str) -> str:
    settings = get_settings()
    if not snapshot.total or not settings.openai_enabled:
        return ""
    try:
        from openai import OpenAI

        # Leave time for the charts and download within the 30 s gateway timeout.
        with OpenAI(api_key=settings.openai_api_key, timeout=9.0, max_retries=0) as client:
            response = client.chat.completions.create(
                model=settings.openai_model,
                messages=[
                    {"role": "system", "content": (
                        f"Write in {_LANGUAGE[locale]} for an executive change committee. "
                        "Interpret the most important contrast between the supplied indicators. "
                        "Propose a practical decision and one question for the next review. "
                        "Use conditional language for inferences. No invented causes, targets, dates, "
                        "names, figures, currency amounts, digits, headings or markdown. "
                        "Two short sentences in plain text, at most 260 characters."
                    )},
                    {"role": "user", "content": json.dumps(indicators(snapshot))},
                ],
                max_completion_tokens=450,
            )
        choice = response.choices[0]
        text = " ".join((choice.message.content or "").split())
        if choice.finish_reason != "stop" or not 8 <= len(text) <= 320:
            return ""
        if re.search(r"[\d%$€£¥#<>*\x00-\x1f]|https?://", text):
            return ""
        return text
    except Exception:
        # Never log the prompt, credentials, response or customer data.
        logger.warning("Executive PDF using the local Copilot analysis only.")
        return ""
