// Try the monitor's filters before choosing board slugs or setting up a workflow.
import { parseArgs } from 'node:util';
import { filterJobs } from '../src/monitor.mjs';

const { values } = parseArgs({
  options: {
    company: { type: 'string' },
    keywords: { type: 'string' },
    'remote-only': { type: 'boolean' },
  },
});

const company = values.company?.trim().toLowerCase();
const url = new URL('https://api.thejobsapi.com/v1/demo/jobs?limit=100');
const jobs = new Map();
while (true) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Sample request failed: HTTP ${response.status}`);
  const page = await response.json();
  const before = jobs.size;
  for (const job of page.jobs) {
    jobs.set(job.id, {
      company: job.organization || '',
      title: job.title,
      location: job.locations.map((p) => p.label).join(', '),
      department: '',
      isRemote: job.remote === true,
      url: job.url,
    });
  }
  if (!page.next_cursor || jobs.size >= page.sample.size) break;
  if (before === jobs.size) throw new Error('No new jobs on the next sample page');
  url.searchParams.set('cursor', page.next_cursor);
}

const candidates = [...jobs.values()].filter((j) => !company || j.company.trim().toLowerCase() === company);
const result = filterJobs(candidates, {
  keywords: values.keywords?.split(','),
  remoteOnly: values['remote-only'],
  limit: 10,
});
console.log(`US sample: ${jobs.size} sampled, ${result.totalCount} considered, ${result.matchedCount} matched.`);
for (const job of result.jobs) {
  console.log(`  - ${job.company}: ${job.title} [${job.location}]\n    ${job.url}`);
}
