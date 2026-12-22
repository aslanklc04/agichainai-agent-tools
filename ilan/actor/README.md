# Company Career Jobs API

Search open jobs that companies publish on their own career sites, from their public Greenhouse, Ashby, SmartRecruiters and Recruitee boards. The index covers about 190,000 open jobs from about 5,000 companies and is rebuilt once a day.

Give it a title, a company, a location or a date range. You get one row per job with a direct apply link. No login, no cookies.

## What you can do with it

- Find new roles by title and location, straight from the employer.
- See which companies are hiring for a role, as a buying signal for sales.
- Watch one company: paste the link to its job board and it is read live.
- Give an AI agent one small tool: a title in, clean rows out.

## Input

| Field | Example |
| --- | --- |
| `keywords` | `["data engineer", "analytics engineer"]` |
| `anyWordOrder` | `false` |
| `companies` | `["stripe", "https://jobs.lever.co/acme"]` |
| `locations` | `["Berlin", "United States"]` |
| `remoteOnly` | `true` |
| `postedWithinDays` | `7` |
| `withSalaryOnly` | `true` |
| `maxResults` | `100` |

Titles match as a phrase, so `data engineer` finds "Senior Data Engineer". Turn on `anyWordOrder` to also get "Software Engineer, Data Platform". Newest jobs come first.

## Output

```json
{
  "title": "Data Engineer",
  "company": "Example Inc",
  "location": "Remote - US",
  "remote": true,
  "department": "Data",
  "employmentType": "FullTime",
  "salary": "$150K – $180K",
  "postedAt": "2026-12-18",
  "url": "https://jobs.ashbyhq.com/example/123",
  "source": "ashby",
  "jobId": "123",
  "companyBoard": "example"
}
```

## Price

You pay per job saved. A search with no matches saves no jobs, so no jobs are charged. Set `maxResults` or a maximum run cost to cap what you spend.

## Limits

- The index is rebuilt daily, so a job may have closed since then. Boards you link to are read live.
- It does not cover every company, or career sites on Workday, iCIMS or Taleo. Lever is covered for some well-known companies; for others, paste the link to the board.
- `salary` appears only when the employer publishes it in a field we can read, which is a minority of jobs. `remote` relies on what the listing says.
- Job descriptions are not included; follow `url` for the full text.

The data is job adverts that companies publish. It contains no candidate or recruiter details.
