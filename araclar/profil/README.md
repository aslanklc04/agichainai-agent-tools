# Company Profile by Domain

Give it a list of company domains. For each one it returns what the company's **own website, DNS records and job board** say, read live:

- What the company does: name, title and description from its site
- Links: careers, pricing, docs, contact and about pages, and social profiles
- Technologies on the website, such as Next.js, Shopify, HubSpot or Segment
- Email provider, DNS provider and DMARC policy
- Services verified in DNS, such as Atlassian, DocuSign, OpenAI or Stripe
- **Hiring:** open jobs, how many are new in 7 and 30 days, departments and newest jobs

Useful for lead qualification, account research and sorting a list by tech stack or hiring activity. You pay per company profile. Domains that don't exist are free.

## Input

```json
{ "domains": ["ramp.com", "https://linear.app"] }
```

## Output

One row per domain, with `website`, `links`, `social`, `technologies`, `dns` and `hiring`.

`hiring.match` tells you how sure the job board match is:

| Value | Meaning |
|---|---|
| `confirmed` | The company's website links to this job board |
| `likely` | The job board has the same company name as the website |
| `possible` | Only the domain name matches; check it is the same company |
| `none` | No job board found on Greenhouse, Lever, Ashby, SmartRecruiters or Recruitee |

## What it does not do

- No personal data: no employee names, personal emails or phone numbers.
- It does not get around sites that refuse automated visits. `website.readable` is then false, and you still get DNS and hiring data.
- Technologies are the ones visible on the home page and in DNS. A missing one is not proof that the company does not use it.
- Revenue and headcount are not included.

Found a problem? Open an issue on this page and we will look into it.
