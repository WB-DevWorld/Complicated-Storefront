# The bucket that keeps the locked copies, at a provider that is not the servers' (Backblaze B2), and its two keys.
# docs/operations/RECOVERY.md, "Servers in code".
terraform {
  required_version = ">= 1.10"
  required_providers {
    b2 = {
      source  = "Backblaze/b2"
      version = "~> 0.15"
    }
  }
}

# Reads the account's key from the environment: B2_APPLICATION_KEY_ID and B2_APPLICATION_KEY.
provider "b2" {}

variable "name" {
  description = "The bucket's name. It is unique in the whole world, so it is not written here"
  type        = string
}

variable "undo_days" {
  description = "How long something that was hidden or written over can still be brought back"
  type        = number
  default     = 14
  validation {
    condition     = var.undo_days >= 7
    error_message = "A server's key can write over a copy. A week is the least time to notice it."
  }
}

locals {
  # Days that copies stay in each folder. recovery/copies/plan.mjs decides what goes where.
  kept = { recent = 3, daily = 35, monthly = 180 }
}

resource "b2_bucket" "copies" {
  bucket_name = var.name
  bucket_type = "allPrivate"

  default_server_side_encryption {
    mode      = "SSE-B2"
    algorithm = "AES256"
  }

  dynamic "lifecycle_rules" {
    for_each = local.kept
    content {
      file_name_prefix              = "${lifecycle_rules.key}/"
      days_from_uploading_to_hiding = lifecycle_rules.value
      days_from_hiding_to_deleting  = var.undo_days
    }
  }

  lifecycle {
    prevent_destroy = true
  }
}

# For the servers: it adds, and can't look, read or remove a version.
resource "b2_application_key" "write" {
  key_name     = "${var.name}-write"
  bucket_ids   = [b2_bucket.copies.bucket_id]
  capabilities = ["writeFiles"]
}

# For the day a copy is needed. It stays in the password manager and is never typed on a server that runs.
resource "b2_application_key" "read" {
  key_name     = "${var.name}-read"
  bucket_ids   = [b2_bucket.copies.bucket_id]
  capabilities = ["listFiles", "readFiles"]
}

output "write" {
  description = "COPIES_KEY_ID and COPIES_KEY for the servers"
  sensitive   = true
  value       = { id = b2_application_key.write.application_key_id, key = b2_application_key.write.application_key }
}

output "read" {
  description = "COPIES_KEY_ID and COPIES_KEY for bringing a copy back"
  sensitive   = true
  value       = { id = b2_application_key.read.application_key_id, key = b2_application_key.read.application_key }
}
