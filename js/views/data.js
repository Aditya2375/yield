// Your data: download it, load it, wipe it.

import { h } from '../dom.js';

export function renderData({ state, actions }) {
  const section = h('section', { class: 'prose' });
  section.appendChild(
    h(
      'div',
      { class: 'view-head' },
      h(
        'div',
        {},
        h('p', { class: 'eyebrow' }, 'Data'),
        h('h1', { class: 'view-title' }, 'Yours, on this device.'),
        h(
          'p',
          { class: 'view-sub' },
          'No account, no server, no sync. The term lives in this browser’s local storage. Download it before you clear your browser, or to move it to another laptop.',
        ),
      ),
    ),
  );

  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', id: 'import-file' });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      actions.importText('');
      return;
    }
    const text = await file.text();
    actions.importText(text);
    fileInput.value = '';
  });

  section.appendChild(
    h(
      'div',
      { class: 'data-grid' },
      h(
        'div',
        { class: 'data-card' },
        h('h2', { class: 'data-title' }, 'Take it with you'),
        h('p', { class: 'data-text' }, 'A single JSON file with every course, topic and setting.'),
        h('button', { class: 'button button-primary', type: 'button', onClick: () => actions.exportFile() }, 'Download term'),
      ),
      h(
        'div',
        { class: 'data-card' },
        h('h2', { class: 'data-title' }, 'Bring one back'),
        h('p', { class: 'data-text' }, 'Load a term file you exported earlier. It replaces what is here now.'),
        h('label', { class: 'button', for: 'import-file' }, 'Choose a file'),
        fileInput,
      ),
      h(
        'div',
        { class: 'data-card' },
        h('h2', { class: 'data-title' }, 'Start over'),
        h('p', { class: 'data-text' }, 'Load the worked example, start from one blank course, or clear the device.'),
        h(
          'div',
          { class: 'button-row' },
          h('button', { class: 'button', type: 'button', onClick: () => actions.resetToExample() }, 'Load example'),
          h('button', { class: 'button', type: 'button', onClick: () => actions.resetToBlank() }, 'Blank term'),
          h('button', { class: 'button button-danger', type: 'button', onClick: () => actions.clearAll() }, 'Clear everything'),
        ),
      ),
    ),
  );

  section.appendChild(
    h(
      'div',
      { class: 'limits' },
      h('p', { class: 'eyebrow' }, 'Privacy'),
      h('ul', {},
        h('li', {}, 'Nothing is uploaded. The page makes no network requests after it loads.'),
        h('li', {}, 'Import is validated field by field: sizes, ranges, dates and lengths are all bounded before anything reaches the model.'),
        h('li', {}, 'Imported text is rendered as text, never as HTML.'),
      ),
    ),
  );

  return section;
}
