-- Whose each row is, from the shop's short name (migrations/registry/0002_shops.sql).
select registry.mark('service.wants', 'shop'), registry.mark('service.requests', 'shop'), registry.mark('service.request_messages', 'shop'), registry.mark('service.want_lines', 'shop'), registry.mark('service.history', 'shop');
