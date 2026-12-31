"""No provider, database or API key needed."""
import unittest

from app.services.ai_copilot import EngineContext, PortfolioContext, mock_answer, system_prompt


class CopilotGroundingTests(unittest.TestCase):
    def test_no_provider_never_makes_claims_or_repeats_user_text(self):
        replies = set()
        for code in ("fr", "en", "de", "zh", "ja", "ru"):
            ctx = EngineContext(locale=code)
            notice = mock_answer("cloud cost risk PRIVATE", ctx)
            self.assertNotRegex(notice, r"\d|PRIVATE|%")
            self.assertEqual(notice, mock_answer("anything else", ctx))
            replies.add(notice)
        self.assertEqual(len(replies), 6)
        self.assertIn("pas configurée", mock_answer("budget"))

    def test_unknown_budget_is_not_zero_variance(self):
        empty = system_prompt(EngineContext(portfolio=PortfolioContext(total=0, avgHealth=0)))
        self.assertNotIn("0%", empty)
        self.assertIn("out of 100: unavailable", empty)
        for overrun, expected in ((None, "unavailable"), (0, "+0%"), (-2, "-2%"), (4, "+4%")):
            ctx = EngineContext(portfolio=PortfolioContext(total=2, avgHealth=0, overrunPct=overrun))
            text = system_prompt(ctx)
            self.assertIn("out of 100: 0", text)
            self.assertIn("nearest percent: " + expected, text)
