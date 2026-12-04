'use strict';
(() => {
  const $ = (selector) => document.querySelector(selector);
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };
  function axis(className = '') {
    const row = make('div', 'visual-axis ' + className);
    row.setAttribute('aria-hidden', 'true');
    const ticks = make('div', 'visual-axis-ticks');
    [0, 25, 50, 75, 100].forEach((value) => ticks.append(make('span', '', value)));
    row.append(make('span', 'visual-axis-label', 'Overall'), ticks, make('span', 'visual-axis-unit', '/ 100'));
    return row;
  }

  function barRow(label, scoreText, accent = false) {
    const score = Number(scoreText);
    if (!Number.isFinite(score) || score < 0 || score > 100) throw Error('Invalid Overall score');
    const row = make('div', 'visual-bar-row' + (accent ? ' is-accent' : ''));
    row.dataset.score = scoreText;
    row.dataset.label = label;
    const name = make('span', 'visual-bar-label', label);
    const track = make('span', 'visual-bar-track');
    track.setAttribute('aria-hidden', 'true');
    const fill = make('span', 'visual-bar-fill');
    fill.style.width = score + '%';
    track.append(fill);
    const value = make('span', 'visual-bar-value', scoreText);
    row.append(name, track, value);
    return row;
  }

  function renderSkills(data) {
    const mount = $('#skill-score-chart');
    if (!mount) return;
    mount.classList.add('visual-chart', 'skill-visual-chart');
    mount.setAttribute('role', 'group');
    mount.setAttribute('aria-label', 'Overall scores without and with the distilled skill, on a scale from zero to one hundred');
    mount.replaceChildren();
    data.skill_effects.forEach((group) => {
      const baseline = group.rows[0].values;
      const skill = group.rows[1].values;
      const panel = make('div', 'skill-visual-group');
      const heading = make('div', 'skill-visual-heading');
      const identity = make('div', 'skill-visual-identity');
      identity.append(make('h3', '', group.agent), make('span', '', group.harness));
      heading.append(identity, make('span', 'skill-visual-gain', skill.delta_overall + ' points'));
      panel.append(heading, barRow('Without skill', baseline.overall), barRow('+ Skill', skill.overall, true));
      mount.append(panel);
    });
    mount.append(axis());
    mount.dataset.visualReady = 'true';
  }

  function renderBenchmark(data) {
    const mount = $('#benchmark-chart');
    if (!mount) return;
    const group = data.benchmarks.find((item) => item.id === $('#result-group')?.value) || data.benchmarks.find((item) => item.id === 'e');
    if (!group) return;
    mount.classList.add('visual-chart', 'benchmark-visual-chart');
    mount.setAttribute('role', 'group');
    mount.setAttribute('aria-label', group.title + ': Overall scores from zero to one hundred');
    mount.dataset.group = group.id;
    $('#group-context').textContent = group.using;
    mount.replaceChildren();
    group.rows.forEach(({values}) => mount.append(barRow(values.config, values.overall, values.config.includes('(Ours)'))));
    mount.append(axis());
    mount.dataset.visualReady = 'true';
  }

  function renderAblations() {
    const mount = $('#ablation-chart');
    const source = $('#ablation-data');
    if (!mount || !source) return;
    const groups = JSON.parse(source.textContent);
    mount.classList.add('ablation-visual-grid');
    groups.forEach(({title, rows}) => {
      const panel = make('section', 'visual-chart ablation-visual-chart');
      panel.setAttribute('aria-label', title + ': Overall scores from zero to one hundred');
      panel.append(make('h4', '', title));
      rows.forEach(({label, overall, highlight}) => panel.append(barRow(label, overall, highlight)));
      panel.append(axis());
      mount.append(panel);
    });
    mount.dataset.visualReady = 'true';
  }

  renderAblations();
  fetch('assets/report-20261201/paper-data.json')
    .then((response) => {if (!response.ok) throw Error('Results could not be loaded'); return response.json();})
    .then((data) => {
      renderSkills(data);
      renderBenchmark(data);
      $('#result-group')?.addEventListener('change', () => renderBenchmark(data));
      document.documentElement.dataset.visualsReady = 'true';
      document.documentElement.dataset.resultsReady = 'true';
    })
    .catch(() => {
      ['#skill-score-chart', '#benchmark-chart'].forEach((selector) => {
        const mount = $(selector);
        if (mount) mount.replaceChildren(make('p', 'visual-data-note', 'The complete results are available in the technical report.'));
      });
    });
})();
