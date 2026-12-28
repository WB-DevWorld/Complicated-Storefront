# tofu test: plans with a made-up provider, so nothing is bought and no key is needed.
mock_provider "b2" {}

variables {
  name       = "copies-test"
  passphrase = "only-for-this-test-1234"
}

run "a_server_can_only_add" {
  command = plan
  assert {
    condition     = b2_application_key.write.capabilities == toset(["writeFiles"])
    error_message = "The servers' key can do more than write"
  }
  assert {
    condition     = b2_application_key.read.capabilities == toset(["listFiles", "readFiles"])
    error_message = "The reading key can do more than read"
  }
  assert {
    condition     = b2_bucket.copies.bucket_type == "allPrivate"
    error_message = "The bucket is public"
  }
}

run "copies_go_at_their_age" {
  command = plan
  assert {
    condition     = { for r in b2_bucket.copies.lifecycle_rules : r.file_name_prefix => r.days_from_uploading_to_hiding } == { "recent/" = 3, "daily/" = 35, "monthly/" = 180 }
    error_message = "docs/operations/RECOVERY.md promises other days"
  }
  assert {
    condition     = alltrue([for r in b2_bucket.copies.lifecycle_rules : r.days_from_hiding_to_deleting == 14])
    error_message = "What was written over can't be brought back for two weeks"
  }
}

run "too_little_time_to_undo_is_refused" {
  command = plan
  variables {
    undo_days = 1
  }
  expect_failures = [var.undo_days]
}
