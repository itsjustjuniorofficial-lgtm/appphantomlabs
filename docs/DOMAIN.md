# Giving the website its own domain

Right now the site is at `itsjustjuniorofficial-lgtm.github.io/appphantomlabs`.
With a domain it can be something like `phantomlabs.app`. The website build
already handles it: once the domain is set in GitHub, the next build serves
the site from the root of the domain. No code change is needed.

The old github.io link keeps working; GitHub forwards it to the new domain.

## 1. Buy the domain (about $10–20 a year)

- **Where:** Cloudflare Registrar, Porkbun or Namecheap are all fine and
  cheap. Turn on the free **WHOIS privacy** so your home address and phone
  stay private (most include it).
- **Who:** registrars require the account holder to be 18+, so a parent buys
  it.
- **Which name:** some ideas to search are `phantomlabs.app`,
  `getphantomlabs.com`, `phantomlabs.fit` and `phantomlabsapp.com`.
  - `.app` domains only work over HTTPS. That's fine here, but the site can
    take up to an hour after setup before it opens (while GitHub makes the
    certificate).

## 2. Point the domain at GitHub (DNS records, about 5 minutes)

In the registrar's **DNS** settings for the domain:

1. Delete any "parking" records the registrar added for the bare domain
   (`@`) and for `www`.
2. Add these records:

| Type | Name | Value |
| --- | --- | --- |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `itsjustjuniorofficial-lgtm.github.io` |

**On Cloudflare:** set each record's proxy to "DNS only" (grey cloud) at
first, so GitHub can make the certificate.

## 3. Tell GitHub (2 minutes)

1. Repo → **Settings** → **Pages** → **Custom domain**: type the domain
   (like `phantomlabs.app`, without `www`) and click **Save**.
2. Wait for "DNS check successful". It can take from a few minutes to a few
   hours while the DNS change spreads.
3. Tick **Enforce HTTPS** once it lets you.
4. Rebuild the site: repo → **Actions** → **Website** → **Run workflow**, or
   just push any change.
5. Recommended: your GitHub profile → **Settings** → **Pages** → **Add a
   domain**, then follow its steps (one more TXT record). This stops anyone
   else from claiming your domain on GitHub.

## 4. Tell Supabase (1 minute)

Sign-up confirmation emails link to the website, so update the address:

1. Supabase dashboard → **Authentication** → **URL Configuration**.
2. **Site URL**: `https://your-domain` (for example `https://phantomlabs.app`).
3. **Redirect URLs**: add `https://your-domain/**`. Keep the old github.io
   one for now too.
4. **Authentication** → **OAuth Server** (the Claude/ChatGPT connector): change
   the **authorization path / consent page** to `https://your-domain/oauth/consent`.
   Old links still work because GitHub forwards them, but this keeps the login
   page on your domain.

## 5. Tell people who use reminders

Phones tie the Home Screen app and its reminders to the web address. After a
domain change, everyone has to add the new address to their Home Screen and turn
reminders on again. So it's best to pick the domain **before** lots of people
do that.

## Check it

- Open `https://your-domain`: the app loads.
- Open `https://your-domain/gym` directly: it loads too (deep links work).
- Sign up with a test email: the confirmation link lands on the new domain.
- In Claude, disconnect and reconnect Phantom Labs: the login page opens on
  the new domain.
