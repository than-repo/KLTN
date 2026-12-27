"""Exercise release decisions without GitHub credentials, Docker or production state."""
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch, Mock

with patch.dict(os.environ, SITE_HOST="example.invalid"), patch.dict(sys.modules, jwt=Mock()):
    import receiver


class ReleaseTest(unittest.TestCase):
    revision = "a" * 40
    approved = ["b" * 40, "c" * 40]
    changed = ["b" * 40, "d" * 40]

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.state = Path(directory.name)
        (self.state / "approved-schema").write_text("\n".join(self.approved))
        for group in receiver.GROUPS:
            (self.state / f"gha-42-1.{group}").write_text(self.revision)
        self.head = self.revision
        self.trees = self.changed
        self.settings = {"can_admins_bypass": False, "protection_rules": [
            {"type": "required_reviewers", "reviewers": [{"type": "User", "reviewer": {"id": 150826643}}]}
        ]}
        self.run = Mock(return_value=Mock(returncode=0))
        for item in (patch.object(receiver, "STATE", self.state),
                     patch.object(receiver, "github", self.github),
                     patch.object(receiver.subprocess, "run", self.run)):
            item.start()
            self.addCleanup(item.stop)

    def github(self, path):
        if path == "environments/production-migrations":
            return self.settings
        if path == "git/ref/heads/master":
            return {"object": {"sha": self.head}}
        self.assertEqual(path, "git/trees/" + self.revision + "?recursive=1")
        return {"truncated": False, "tree": [
            {"type": "tree", "path": name, "sha": sha}
            for name, sha in zip(receiver.MIGRATION_DIRS, self.trees)
        ]}

    def request(self, schema, environment=None, plan=False):
        return receiver.release(io.StringIO(json.dumps(schema)), self.revision,
                                (42, 1), "gha-42-1", environment, plan)

    def test_plan_has_no_side_effects(self):
        self.assertEqual(self.request(self.approved, plan=True), (200, "production"))
        self.assertEqual(self.request(self.changed, plan=True), (200, "production-migrations"))
        self.assertFalse((self.state / "last-run").exists())
        self.run.assert_not_called()

    def test_ordinary_deploy(self):
        self.trees = self.approved
        self.assertEqual(self.request(self.approved, "production")[0], 200)
        self.assertEqual(self.run.call_args.args[0][-1], self.revision)

    def test_review_required(self):
        for environment in (None, "production", "other"):
            self.assertEqual(self.request(self.changed, environment)[0], 403)
        self.settings["protection_rules"] = []
        self.assertEqual(self.request(self.changed, "production-migrations")[0], 403)
        self.run.assert_not_called()

    def test_approved_migration(self):
        self.assertEqual(self.request(self.changed, "production-migrations")[0], 200)
        self.assertEqual(self.run.call_args.args[0][-2:], self.changed)

    def test_stale_or_misrepresented_commit(self):
        self.assertEqual(self.request(self.approved, "production")[0], 409)
        self.head = "e" * 40
        self.assertEqual(self.request(self.changed, "production-migrations")[0], 409)
        self.run.assert_not_called()

    def test_incomplete_release(self):
        (self.state / "migration-incomplete").touch()
        self.assertEqual(self.request(self.approved, plan=True)[0], 409)
        (self.state / "migration-incomplete").unlink()
        (self.state / "gha-42-1.apis").unlink()
        self.assertEqual(self.request(self.changed, "production-migrations")[0], 409)
        self.run.assert_not_called()


if __name__ == "__main__":
    unittest.main()
