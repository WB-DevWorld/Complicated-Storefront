"""Proves that the public-safety check stops what it should. Values are assembled at run time,
so this file holds nothing that looks like a key."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from check_public_safe import problems_in, unreadable  # noqa: E402


class PublicSafety(unittest.TestCase):
    def test_stops_keys_and_addresses(self):
        bad = {
            "payment key": "sk" + "_live_" + "a1B2" * 8,
            "Medusa secret key": "sk" + "_" + "0f" * 32,
            "GitHub token": "ghp" + "_" + "a1B2" * 9,
            "private key": "-----BEGIN " + "PRIVATE KEY-----",
            "server address": ".".join(["8", "9", "10", "11"]),
            "private email": "someone" + "@" + "gmail.com",
        }
        for name, text in bad.items():
            with self.subTest(name):
                self.assertTrue(problems_in(f"first line\n{text}\n"))

    def test_lets_ordinary_text_through(self):
        text = "Medusa 2.24.0 answers at https://medusastaging.cetechbpa.com\nExample host 192.0.2.10\n"
        self.assertEqual(problems_in(text), [])

    def test_lets_only_cloudflares_whole_networks_through(self):
        self.assertEqual(problems_in('"104.16.0.0/13", "172.64.0.0/13"'), [])
        for own in (".".join(["104", "16", "0", "9"]), ".".join(["104", "16", "0", "0"]), ".".join(["104", "16", "0", "0"]) + "/32"):
            with self.subTest(own):
                self.assertTrue(problems_in(own))

    def test_stops_files_nobody_can_read(self):
        self.assertTrue(unreadable("dump.rdb"))
        self.assertEqual(unreadable("public/icon.png"), [])

    def test_names_the_line(self):
        self.assertEqual(problems_in("ok\nok\n" + ".".join(["8", "9", "10", "11"]))[0][0], 3)


if __name__ == "__main__":
    unittest.main()
