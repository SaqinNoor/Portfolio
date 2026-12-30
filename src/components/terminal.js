import { PROFILE, PROJECTS, LEADERSHIP, SKILLS_LIST, HONORS } from '../data/portfolio.js';

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function initTerminal(outputEl, inputEl, suggestionsEl, { onSetShaderMode } = {}) {
  if (!outputEl || !inputEl) return;

  const history = [];
  let histIdx = -1;

  function appendLine(html, cls = '') {
    const div = document.createElement('div');
    div.className = `term-line ${cls}`.trim();
    div.innerHTML = html;
    outputEl.appendChild(div);
    outputEl.scrollTop = outputEl.scrollHeight;
  }

  function appendKV(key, val) {
    appendLine(`<span class="term-key">${esc(key)}</span><span class="term-val">${val}</span>`, 'term-line--key');
  }

  const COMMANDS = {
    help: () => {
      appendLine('Available commands:', 'term-line--dim');
      appendKV('about', 'Who am I & location');
      appendKV('skills', 'Core technical stack');
      appendKV('projects', 'Featured builds & URLs');
      appendKV('leadership', 'Executive roles & units');
      appendKV('awards', 'Summary of competition honors');
      appendKV('shader <m>', 'Switch hero shader: halftone | matrix | dither');
      appendKV('contact', 'Email & GitHub links');
      appendKV('clear', 'Reset output buffer');
    },
    about: () => {
      appendLine(`${esc(PROFILE.name)} — ${esc(PROFILE.batch)}`);
      appendLine(`Student at ${esc(PROFILE.school)}, ${esc(PROFILE.location)}.`, 'term-line--dim');
      appendLine('Building precision front-end interfaces, WebGL graphics, and interactive tools.');
    },
    skills: () => {
      SKILLS_LIST.forEach((s) => appendKV(s.label, esc(s.items)));
    },
    projects: () => {
      PROJECTS.forEach((p) => {
        const cleanUrl = p.url.replace(/^https?:\/\//, '');
        appendLine(
          `${esc(p.index)}  <a class="term-link" href="${p.url}" target="_blank" rel="noopener noreferrer">${esc(p.title)}</a>  <span class="term-key">${esc(cleanUrl)}</span>`
        );
      });
    },
    leadership: () => {
      LEADERSHIP.forEach((org) => {
        const current = org.roles.find((r) => r.current) || org.roles[0];
        appendKV(org.org, `${esc(current.title)} (${esc(current.period)})`);
      });
    },
    awards: () => {
      const champions = HONORS.filter((h) => /champion|1st place/i.test(h.award)).length;
      appendLine(`${champions} first-place finishes across ${HONORS.length} listed national honors.`);
      HONORS.slice(0, 5).forEach((h) => appendKV(h.award, `${esc(h.badge)} — ${esc(h.event)}`));
      appendLine('Scroll to Honors ledger for the full filterable archive.', 'term-line--dim');
    },
    contact: () => {
      appendKV('Email', `<a class="term-link" href="mailto:${PROFILE.email}">${PROFILE.email}</a>`);
      appendKV('GitHub', `<a class="term-link" href="https://github.com/${PROFILE.githubUser}" target="_blank" rel="noopener noreferrer">github.com/${PROFILE.githubUser}</a>`);
      appendKV('Status', 'Open for collaboration');
    },
    clear: () => {
      outputEl.innerHTML = '';
    },
  };

  function runCommand(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return;

    history.push(trimmed);
    histIdx = history.length;

    appendLine(`saqin@dhk:~$ ${esc(trimmed)}`, 'term-line--cmd');

    const [cmd, ...args] = trimmed.toLowerCase().split(/\s+/);
    if (cmd === 'shader' || cmd === 'mode') {
      const mode = args[0];
      const map = { halftone: 0, matrix: 1, dither: 2 };
      if (mode in map && onSetShaderMode) {
        onSetShaderMode(map[mode], mode);
        appendLine(`Hero shader switched to: ${mode}`);
      } else {
        appendLine('Usage: shader <halftone | matrix | dither>', 'term-line--dim');
      }
      return;
    }

    if (COMMANDS[cmd]) {
      COMMANDS[cmd]();
    } else {
      appendLine(`Unknown command: ${esc(cmd)}. Type "help" for available commands.`, 'term-line--dim');
    }
  }

  // Crisp static initial state — no sluggish blocking typewriter
  appendLine('ctOS // saqin.is-a.dev dossier shell ready', 'term-line--dim');
  appendLine('');
  appendKV('Identity', `${esc(PROFILE.name)} · ${esc(PROFILE.batch)}`);
  appendKV('Location', `${esc(PROFILE.location)} (${esc(PROFILE.coords)})`);
  appendKV('Status', 'Open for collaboration');
  appendLine('Type "help" or pick a command below.', 'term-line--dim');

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      runCommand(inputEl.value);
      inputEl.value = '';
      return;
    }
    if (e.key === 'ArrowUp') {
      if (history.length === 0) return;
      e.preventDefault();
      histIdx = Math.max(0, histIdx - 1);
      inputEl.value = history[histIdx] || '';
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      histIdx = Math.min(history.length, histIdx + 1);
      inputEl.value = history[histIdx] || '';
      return;
    }
    if (e.key === 'Tab') {
      const val = inputEl.value.trim().toLowerCase();
      if (!val) return;
      const matches = [...Object.keys(COMMANDS), 'shader'].filter((k) => k.startsWith(val));
      if (matches.length === 1) {
        e.preventDefault();
        inputEl.value = matches[0];
      }
    }
  });

  if (suggestionsEl) {
    suggestionsEl.querySelectorAll('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runCommand(btn.dataset.cmd);
        inputEl.focus();
      });
    });
  }
}
