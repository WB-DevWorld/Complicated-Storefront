# Newsletter sign-up

**Built, and hidden in every shop.** It shows once a shop's record has a `newsletter` part and the server has the two settings it names. It has been tested with the real list software and a pretend mail server. Its hosting file has started in GitHub's checks. It has never run on a real server or sent a real email.

## How it works

1. A band above the footer, in every design, asks for an email address. It works without scripts.
2. The shop sends that address one email, with a link that works for three days. The shop stores nothing: the link holds the address, encrypted.
3. The link opens a page with a button. Mail programs open links by themselves, so only the button adds the person.
4. Our own list software, [listmonk](https://listmonk.app), then holds the address in this shop's own list, with the country, the language and the day of confirming. Staff write and send newsletters there. Its emails leave through Forward Email.

**The list software is the only place that holds addresses.** The shop and the dashboard keep no copy. A failure is logged without the address.

## Stopping

Every newsletter carries a link to stop, and the mail program's own "unsubscribe" button works too. Stopping can be for one brand or for everything. Somebody who stopped everything and signs up again comes back to that one brand only.

With `BOUNCE_KEY` set (below), an address that doesn't exist, and a person who calls an email spam, are never written to again.

## Limits against abuse

| What | Limit |
|---|---|
| Emails to one address | 2 a day. The page gives the same answer after that, so it doesn't say who signed up |
| Tries by one visitor | 10 an hour, where the website in front names the visitor |
| Confirming emails for one shop | `dailyLimit`, 100 a day unless the record says otherwise. `newsletter_full` in the log means it was reached |
| Newsletters, all shops together | `EMAILS_PER_DAY`, 200 unless the server says otherwise. The rest goes out the next day |

Each shop server counts in its own memory, and a restart starts again. A hidden box catches simple robots.

The shops' key can add, change, read and remove people and lists, and send the confirming email. It can't read settings or send a newsletter. Keep it as carefully as a password.

## Setting up the list software, once, by the owner

**Wait: its server is not chosen (24 December 2026).** The owner decides that later, together with the shop's production server. Until then, add it nowhere, and not to the earlier production Dokploy.

The passwords and keys are typed by the owner into server settings, never written in GitHub, chat or this repository.

1. **Cloudflare:** an A record for its address, for example `news`, to the server it will run on. That must be a server on which Dokploy's own router (Traefik) answers the internet on ports 80 and 443. Medusa's three production servers are not: a load balancer and Caddy answer there.
2. **Forward Email:** switch on outbound email for the sending domain and add the DNS records it shows (DKIM, Return-Path, DMARC). Make a password for the sender's address. Forward Email reviews a domain's first newsletter by hand, so send it early on the day.
3. **Can the server reach Forward Email?** Some hosting companies block outgoing mail ports. In the server's terminal, `timeout 5 bash -c '</dev/tcp/smtp.forwardemail.net/465' && echo open` must answer `open`. If not, ask the company to open port 465 before you go on.
4. **Dokploy, that server:** a new **Compose** service. This repository, branch `main`, Compose path `./deploy/newsletter/compose.yml`, Autodeploy **off**, nothing under Domains.
5. **Its Environment tab,** then Deploy:

| Name | Value |
|---|---|
| `NEWSLETTER_HOST` | Its address without `https://` |
| `DATABASE_PASSWORD` | A new long password, letters and digits |
| `ADMIN_USER`, `ADMIN_PASSWORD` | The first person who may sign in. Used at the first deployment only |
| `NEWSLETTER_FROM` | The sender, as `Name <address>` |
| `NEWSLETTER_LISTS` | One list for each shop, as `1000=Name,1001=Other name`. Without it: CETECH and CETECH staging |
| `NEWSLETTER_KEY` | A new long password, letters and digits. The shops use the same one |
| `SMTP_USER`, `SMTP_PASSWORD` | From Forward Email, step 2 |
| `BOUNCE_KEY` | Forward Email's webhook signature key. Its webhook address is `https://<NEWSLETTER_HOST>/webhooks/service/forwardemail` |
| `EMAILS_PER_DAY` | Optional. Never more than Forward Email allows the account |

6. Sign in at `https://<NEWSLETTER_HOST>/admin`, and switch on two-step sign-in for that person.

These settings are written again at every deployment, so change them in the Environment tab, not on the software's own settings page. A new shop is one more entry in `NEWSLETTER_LISTS`, then Deploy.

The database is copied every day and kept 14 days and at least the newest 7, on the same server. Losing the server would lose those too, so the service `elsewhere` sends locked copies of the list and its pictures to another provider. It is off until the owner says yes: [copies elsewhere](../operations/RECOVERY.md#switch-it-on).

## Switching it on for a shop

1. Write a privacy page. A shop page called `privacy` or `privacy-policy` gets a link beside the form.
2. In the shop server's Environment tab, add `NEWSLETTER_URL` (`https://<NEWSLETTER_HOST>`) and `NEWSLETTER_KEY`, **before** the record changes: a release refuses to start without a setting its record names.
3. Add this to the shop's record and release, or fill in the same values in the dashboard, under Connections, Newsletter:

```json
"newsletter": { "urlEnv": "NEWSLETTER_URL", "keyEnv": "NEWSLETTER_KEY", "list": 1001, "from": "news@example.com" }
```

4. Try it on staging first, with the staging list and your own address: sign up, confirm, send that list a newsletter, and stop.

A record from the dashboard can switch it on only for the shops in `SETTINGS_MAY_SELL`, as for sign-in. To switch it off, remove the part. The list stays.

## Testing it

`LISTMONK=<the program> TEST_DATABASE_URL=<a Postgres> pnpm test:newsletter` runs the built shop with the real software, version 6.2.0. The checks on GitHub do the same, and start `deploy/newsletter/compose.yml`. Only `src/newsletter/service.ts` and `deploy/newsletter/` know listmonk. When raising its version, change the image, the checks and this line together.
