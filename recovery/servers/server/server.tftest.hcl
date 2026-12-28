# tofu test: plans with made-up providers, so nothing is rented and no key is needed.
mock_provider "openstack" {}
mock_provider "cloudflare" {}

variables {
  # A test always runs in the workspace "default", and a server is named like its workspace.
  name         = "default"
  size         = "small"
  managed_from = ["192.0.2.7/32"]
  dokploy_key  = "ssh-ed25519 AAAAdokploy dokploy"
  owner_key    = "ssh-ed25519 AAAAowner"
  passphrase   = "only-for-this-test-1234"
}

run "only_the_web_is_open_to_everybody" {
  command = plan
  assert {
    condition     = toset([for d in openstack_networking_secgroup_rule_v2.door : d.port_range_min if !strcontains(d.remote_ip_prefix, "192.0.2.7")]) == toset([80, 443])
    error_message = "Something else than 80 and 443 is open to everybody"
  }
  assert {
    condition     = [for d in openstack_networking_secgroup_rule_v2.door : d.remote_ip_prefix if d.port_range_min == 22] == ["192.0.2.7/32"]
    error_message = "ssh is not only for the addresses given"
  }
  assert {
    condition     = strcontains(openstack_compute_instance_v2.server.user_data, "ssh-ed25519 AAAAdokploy dokploy")
    error_message = "Dokploy can't get in"
  }
  assert {
    condition     = length(cloudflare_dns_record.address) == 0
    error_message = "An address points to a server that nobody has looked at"
  }
}

run "addresses_go_through_cloudflare" {
  command = plan
  variables {
    zone      = "zone"
    addresses = ["shops.example.com"]
  }
  assert {
    condition     = cloudflare_dns_record.address["shops.example.com"].proxied
    error_message = "The server's own address would be public"
  }
}

run "ssh_for_everybody_is_refused" {
  command = plan
  variables {
    managed_from = ["0.0.0.0/0"]
  }
  expect_failures = [var.managed_from]
}

run "a_private_key_is_refused" {
  command = plan
  variables {
    dokploy_key = "-----BEGIN OPENSSH PRIVATE KEY-----"
  }
  expect_failures = [var.dokploy_key]
}

run "values_of_another_server_are_refused" {
  command = plan
  variables {
    name = "another-server"
  }
  expect_failures = [openstack_compute_instance_v2.server]
}
