# The same file in both folders (the workflow compares them). The state names every address and holds the bucket's keys, so it
# is never written open. OpenTofu only: Terraform can't lock its state, and doesn't read files that end in .tofu.
variable "passphrase" {
  description = "At least 16 characters, from the owner's password manager: TF_VAR_passphrase"
  type        = string
  sensitive   = true
}

terraform {
  encryption {
    key_provider "pbkdf2" "owner" {
      passphrase = var.passphrase
    }
    method "aes_gcm" "locked" {
      keys = key_provider.pbkdf2.owner
    }
    state {
      method   = method.aes_gcm.locked
      enforced = true
    }
    plan {
      method   = method.aes_gcm.locked
      enforced = true
    }
  }
}
