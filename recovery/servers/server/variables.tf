variable "name" {
  description = "The server's name, and the name of its workspace"
  type        = string
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{2,40}$", var.name))
    error_message = "Small letters, digits and dashes."
  }
}

variable "size" {
  description = "The provider's name for the machine's size"
  type        = string
}

variable "image" {
  description = "The provider's name for the system. The first start is written for Ubuntu"
  type        = string
  default     = "Ubuntu 24.04"
}

variable "network" {
  description = "The provider's public network"
  type        = string
  default     = "Ext-Net"
}

variable "managed_from" {
  description = "Who may reach ssh: Dokploy's server, and the owner's own address for the day that Dokploy is away. Such as 192.0.2.7/32"
  type        = set(string)
  validation {
    condition     = length(var.managed_from) > 0 && alltrue([for a in var.managed_from : can(cidrhost(a, 0)) && try(tonumber(split("/", a)[1]) >= (strcontains(a, ":") ? 64 : 32), false)])
    error_message = "Single addresses only: /32, or /64 and smaller for IPv6."
  }
}

variable "dokploy_key" {
  description = "The public half of Dokploy's ssh key"
  type        = string
  validation {
    condition     = can(regex("^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+( [^\"\\\\\n]*)?$", trimspace(var.dokploy_key)))
    error_message = "One public key, in one line. Never a private one."
  }
}

variable "owner_key" {
  description = "The public half of the owner's own ssh key"
  type        = string
  validation {
    condition     = can(regex("^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+( [^\"\\\\\n]*)?$", trimspace(var.owner_key)))
    error_message = "One public key, in one line. Never a private one."
  }
}

variable "zone" {
  description = "The id of the domain at Cloudflare"
  type        = string
  default     = null
}

variable "addresses" {
  description = "Full names that point here, such as shops.example.com. Empty until the server is ready to answer"
  type        = set(string)
  default     = []
  validation {
    condition     = length(var.addresses) == 0 || var.zone != null
    error_message = "Addresses need the zone they are in."
  }
}
