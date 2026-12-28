# One rented server that Dokploy can take over: its firewall, the machine itself and its public address.
# docs/operations/RECOVERY.md, "Servers in code". Nothing here says which server it is: that is typed, and never committed.
terraform {
  required_version = ">= 1.10"
  required_providers {
    openstack = {
      source  = "terraform-provider-openstack/openstack"
      version = "~> 3.6"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.30"
    }
  }
}

# Both read their keys from the environment: OS_* from the provider's openrc file, and CLOUDFLARE_API_TOKEN.
provider "openstack" {}
provider "cloudflare" {}

locals {
  doors = merge(
    { for from in var.managed_from : "ssh ${from}" => { port = 22, from = from } },
    { for port in [80, 443] : "web ${port}" => { port = port, from = "0.0.0.0/0" } },
    { for port in [80, 443] : "web ${port} v6" => { port = port, from = "::/0" } },
  )
}

resource "openstack_networking_secgroup_v2" "server" {
  name        = var.name
  description = "Web for everybody, ssh for Dokploy and the owner only"
}

resource "openstack_networking_secgroup_rule_v2" "door" {
  for_each          = local.doors
  security_group_id = openstack_networking_secgroup_v2.server.id
  direction         = "ingress"
  ethertype         = strcontains(each.value.from, ":") ? "IPv6" : "IPv4"
  protocol          = "tcp"
  port_range_min    = each.value.port
  port_range_max    = each.value.port
  remote_ip_prefix  = each.value.from
}

resource "openstack_compute_keypair_v2" "owner" {
  name       = var.name
  public_key = var.owner_key
}

resource "openstack_compute_instance_v2" "server" {
  name            = var.name
  image_name      = var.image
  flavor_name     = var.size
  key_pair        = openstack_compute_keypair_v2.owner.name
  security_groups = [openstack_networking_secgroup_v2.server.name]
  user_data       = templatefile("${path.module}/first-start.yml", { dokploy_key = trimspace(var.dokploy_key) })

  network {
    name = var.network
  }

  lifecycle {
    # A server holds databases. Taking one away is done by hand, and never by a plan that somebody read too quickly.
    prevent_destroy = true
    # Another image would wipe the server's disk in place, which "prevent_destroy" doesn't stop. Both count only at birth.
    ignore_changes = [image_name, user_data]

    precondition {
      condition     = terraform.workspace == var.name
      error_message = "These are the values of ${var.name}, and the workspace is ${terraform.workspace}. Each server has a workspace of its own name."
    }
  }
}

resource "cloudflare_dns_record" "address" {
  for_each = var.addresses
  zone_id  = var.zone
  name     = each.value
  type     = "A"
  content  = openstack_compute_instance_v2.server.access_ip_v4
  proxied  = true
  ttl      = 1
}

output "address" {
  description = "What Dokploy is given for this server"
  value       = openstack_compute_instance_v2.server.access_ip_v4
}
