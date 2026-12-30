import { PROFILE } from '../data/portfolio.js';

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function timeAgo(iso) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return `${Math.max(1, diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function buildMatrix(container, events = []) {
  if (!container) return;
  const DAYS = 56;
  const counts = new Array(DAYS).fill(0);
  const now = Date.now();

  events.forEach((ev) => {
    const t = new Date(ev.timestamp).getTime();
    if (!Number.isFinite(t)) return;
    const daysAgo = Math.floor((now - t) / 86400000);
    if (daysAgo >= 0 && daysAgo < DAYS) {
      counts[DAYS - 1 - daysAgo]++;
    }
  });

  const max = Math.max(1, ...counts);
  container.innerHTML = counts
    .map((c, idx) => {
      const level = c === 0 ? 0 : Math.min(4, Math.ceil((c / max) * 4));
      const daysBack = DAYS - 1 - idx;
      return `<span class="gh-cell" data-level="${level}" title="${c} event${c === 1 ? '' : 's'} · ${daysBack}d ago"></span>`;
    })
    .join('');
}

async function fetchData() {
  const cacheKey = 'gh_telemetry_v2';
  // Prefer local/serverless proxy (/api/github)
  try {
    const res = await fetch('/api/github?scope=full');
    if (res.ok) {
      const json = await res.json();
      try { sessionStorage.setItem(cacheKey, JSON.stringify(json)); } catch {}
      return json;
    }
  } catch {
    // Fall back to direct public API
  }

  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {}

  const user = PROFILE.githubUser;
  const since = new Date(Date.now() - 90 * 86400000).toISOString();
  const reposRes = await fetch(`https://api.github.com/users/${user}/repos?per_page=100&sort=pushed`);
  if (!reposRes.ok) throw new Error(`GitHub API HTTP ${reposRes.status}`);
  const repos = await reposRes.json();

  const langMap = {};
  repos.forEach((r) => {
    if (r.language) langMap[r.language] = (langMap[r.language] || 0) + 1;
  });
  const totalLang = Object.values(langMap).reduce((a, b) => a + b, 0) || 1;
  const languages = Object.entries(langMap)
    .map(([name, count]) => ({ name, count, pct: Math.round((count / totalLang) * 100) }))
    .sort((a, b) => b.count - a.count);

  const topRepos = repos
    .filter((r) => !r.fork)
    .sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0))
    .slice(0, 5)
    .map((r) => ({
      name: r.name,
      stars: r.stargazers_count || 0,
      language: r.language,
      url: r.html_url,
    }));

  const commitRepos = repos.filter((r) => !r.fork && !r.archived).slice(0, 3);
  const commitLists = await Promise.all(
    commitRepos.map((r) =>
      fetch(`https://api.github.com/repos/${r.full_name}/commits?author=${user}&per_page=8&since=${since}`)
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => [])
    )
  );

  const events = [];
  commitLists.forEach((list, i) => {
    const repoName = commitRepos[i].full_name;
    (Array.isArray(list) ? list : []).forEach((c) => {
      if (c?.commit?.author?.date) {
        events.push({
          type: 'CommitEvent',
          repo: repoName,
          timestamp: c.commit.author.date,
          payload: {
            message: (c.commit.message || '').split('\n')[0],
            url: c.html_url,
            sha: (c.sha || '').slice(0, 7),
          },
        });
      }
    });
  });

  events.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  const payload = {
    stats: {
      totalRepos: repos.length,
      totalStars: repos.reduce((s, r) => s + (r.stargazers_count || 0), 0),
      totalForks: repos.reduce((s, r) => s + (r.forks_count || 0), 0),
      languageCount: languages.length,
    },
    languages,
    topRepos,
    events: events.slice(0, 10),
  };
  try { sessionStorage.setItem(cacheKey, JSON.stringify(payload)); } catch {}
  return payload;
}

function renderEventLabel(ev) {
  switch (ev.type) {
    case 'PullRequestEvent': return ev.payload?.merged ? 'MERGED' : 'PR';
    case 'IssuesEvent': return 'ISSUE';
    case 'CommitEvent': return 'COMMIT';
    default: return (ev.type || 'EVENT').replace('Event', '').toUpperCase();
  }
}

function renderEventText(ev) {
  if (ev.type === 'CommitEvent') {
    const url = esc(ev.payload?.url || '#');
    const msg = esc(ev.payload?.message || ev.payload?.sha || 'commit');
    return `<a class="inline-link" href="${url}" target="_blank" rel="noopener noreferrer">${msg}</a>`;
  }
  if (ev.type === 'PullRequestEvent' || ev.type === 'IssuesEvent') {
    const url = esc(ev.payload?.url || '#');
    const title = esc(ev.payload?.title || `#${ev.payload?.number || ''}`);
    return `<a class="inline-link" href="${url}" target="_blank" rel="noopener noreferrer">${title}</a>`;
  }
  return esc(ev.payload?.message || ev.type);
}

export function initGithubTelemetry(section) {
  if (!section) return;

  const kpiEl = section.querySelector('#gh-kpis');
  const matrixEl = section.querySelector('#gh-matrix');
  const langsEl = section.querySelector('#gh-languages');
  const reposEl = section.querySelector('#gh-repos');
  const feedEl = section.querySelector('#gh-feed');

  async function load() {
    try {
      const data = await fetchData();
      if (!data) throw new Error('Empty response');

      const s = data.stats || {};
      if (kpiEl) {
        kpiEl.innerHTML = `
          <div class="gh-kpi"><span class="gh-kpi-label">Repositories</span><span class="gh-kpi-val">${s.totalRepos ?? '--'}</span></div>
          <div class="gh-kpi"><span class="gh-kpi-label">Total stars</span><span class="gh-kpi-val">${s.totalStars ?? '--'}</span></div>
          <div class="gh-kpi"><span class="gh-kpi-label">Total forks</span><span class="gh-kpi-val">${s.totalForks ?? '--'}</span></div>
          <div class="gh-kpi"><span class="gh-kpi-label">Languages</span><span class="gh-kpi-val">${s.languageCount ?? '--'}</span></div>
        `;
      }

      buildMatrix(matrixEl, data.events || []);

      if (langsEl) {
        const list = (data.languages || []).slice(0, 6);
        langsEl.innerHTML = list.length
          ? list
              .map(
                (l) => `
            <div class="lang-row">
              <span>${esc(l.name)}</span>
              <div class="lang-track"><div class="lang-fill" style="width:${l.pct}%"></div></div>
              <span class="lang-pct">${l.pct}%</span>
            </div>
          `
              )
              .join('')
          : '<div class="gh-state">No language data</div>';
      }

      if (reposEl) {
        const list = data.topRepos || [];
        reposEl.innerHTML = list.length
          ? list
              .map(
                (r, i) => `
            <div class="repo-row">
              <span class="repo-rank">0${i + 1}</span>
              <div>
                <a class="repo-name inline-link" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.name)}</a>
                ${r.language ? `<span class="repo-lang">${esc(r.language)}</span>` : ''}
              </div>
              <span class="repo-stars">★ ${r.stars}</span>
            </div>
          `
              )
              .join('')
          : '<div class="gh-state">No repositories found</div>';
      }

      if (feedEl) {
        const events = (data.events || []).slice(0, 8);
        feedEl.innerHTML = events.length
          ? events
              .map(
                (ev) => `
            <div class="gh-event-row">
              <span class="gh-event-type">${esc(renderEventLabel(ev))}</span>
              <div class="gh-event-msg">
                <span class="gh-event-repo">${esc((ev.repo || '').replace(`${PROFILE.githubUser}/`, ''))}</span>
                ${renderEventText(ev)}
              </div>
              <span class="gh-event-time">${esc(timeAgo(ev.timestamp))}</span>
            </div>
          `
              )
              .join('')
          : '<div class="gh-state">No recent public events</div>';
      }
    } catch (err) {
      buildMatrix(matrixEl, []);
      if (kpiEl) {
        kpiEl.innerHTML = `
          <div class="gh-kpi"><span class="gh-kpi-label">Repositories</span><span class="gh-kpi-val">--</span></div>
          <div class="gh-kpi"><span class="gh-kpi-label">Total stars</span><span class="gh-kpi-val">--</span></div>
          <div class="gh-kpi"><span class="gh-kpi-label">Total forks</span><span class="gh-kpi-val">--</span></div>
          <div class="gh-kpi"><span class="gh-kpi-label">Languages</span><span class="gh-kpi-val">--</span></div>
        `;
      }
      if (feedEl) {
        feedEl.innerHTML = `
          <div class="gh-state">
            <div>Live GitHub feed unavailable (${esc(err.message)}).</div>
            <button type="button" class="btn btn--ghost btn--compact" id="gh-retry-btn">Retry connection</button>
          </div>
        `;
        feedEl.querySelector('#gh-retry-btn')?.addEventListener('click', load);
      }
      if (langsEl) langsEl.innerHTML = '<div class="gh-state">Offline, retry below</div>';
      if (reposEl) reposEl.innerHTML = '<div class="gh-state">Offline, retry below</div>';
    }
  }

  let started = false;
  const io = new IntersectionObserver(
    (entries) => {
      if (!started && entries.some((e) => e.isIntersecting)) {
        started = true;
        load();
        io.disconnect();
      }
    },
    { threshold: 0.1 }
  );
  io.observe(section);
}
