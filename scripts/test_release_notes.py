"""Run with python3 scripts/test_release_notes.py."""
import unittest

from check_release_notes import check


class ReleaseNotes(unittest.TestCase):
    pending = b"## [Unreleased]\n\n"
    released = b"## [0.2.0] - 2027-01-02\n\n### Added\n\n- One\n\n## [0.1.0] - 2027-01-01\n\n- Older\n"
    base = pending + released

    def test_unreleased_entry(self):
        check(self.base, self.pending + b"### Added\n\n- New\n\n" + self.released, b"0.2.0")

    def test_release(self):
        check(self.base, self.pending + b"## [0.3.0] - 2027-02-01\n\n- New\n\n" + self.released, b"0.3.0")

    def test_missing_unreleased_or_unexpected_release(self):
        with self.assertRaises(ValueError):
            check(self.base, self.released, b"0.2.0")
        with self.assertRaises(ValueError):
            check(self.base, self.pending + b"## [0.3.0] - 2027-02-01\n" + self.released, b"0.2.0")

    def test_silent_merge_and_edits_to_older_notes(self):
        for change in [self.base.replace(b"- One", b"- One\n- New"), self.base.replace(b"- Older", b"- Changed"),
                       self.pending, self.base + b"- New\n", self.base + self.released]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                check(self.base, change, b"0.2.0")


if __name__ == "__main__":
    unittest.main()
