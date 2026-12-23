# Website Contact Finder

Give it a list of company websites. It reads the home page and the contact, imprint and about pages, and returns the **business contact details each company publishes**: shared email addresses, phone numbers, social profiles and the contact page.

You pay only for websites where at least one email or phone number was found. The others are listed for free, with the reason.

## Input

```json
{ "websites": ["basecamp.com", "https://thoughtbot.com"], "maxPagesPerWebsite": 5 }
```

## Output

One row per website:

```json
{
  "website": "https://example-company.com/",
  "domain": "example-company.com",
  "companyName": "Example Company",
  "status": "ok",
  "found": true,
  "emails": ["info@example-company.com", "sales@example-company.com"],
  "emailSources": [{ "email": "info@example-company.com", "foundOn": "https://example-company.com/contact" }],
  "phones": ["+14155550100"],
  "social": { "linkedin": "https://www.linkedin.com/company/example-company" },
  "contactPage": "https://example-company.com/contact",
  "personalEmailsSkipped": 2,
  "pagesRead": 3
}
```

## What it does not do

- **No personal emails.** It returns shared addresses such as info@, sales@ and support@. Addresses that look like a person's are counted in `personalEmailsSkipped`, not returned.
- **It does not guess or verify addresses.** Every email was on the page in `foundOn`.
- **It follows robots.txt** and does not get around sites that refuse automated visits. Those rows say so and are free.
- It reads plain HTML. Contacts that appear only after JavaScript runs can be missed. Phone numbers come from clickable phone links.

Before you email anyone, check the rules that apply to you, such as GDPR and CAN-SPAM.

Found a problem? Open an issue on this page and we will look into it.
