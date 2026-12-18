const INCIDENT_COLUMNS = ['Type', 'Status', 'Master Incident', 'Time Created', 'Agency', 'Event', 'Location', 'Area'];
const RWIS_COLUMNS = ['Date (Local)', 'Air temperature (°F)', 'Dew point (°F)', 'Relative humidity (%)', 'Wind direction', 'Wind speed (mph)', 'Visibility', 'Road temperature (°F)', 'Subsurface temperature (°F)', 'Road surface', '1 hr precip.', '12 hr precip.', '24 hr precip.'];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function table(columns, message, bodyRole, label) {
  const wrapper = element('div', 'ens-table-wrap');
  wrapper.tabIndex = 0;
  wrapper.setAttribute('role', 'region');
  wrapper.setAttribute('aria-label', label);
  const table = element('table', 'ens-table');
  const head = table.createTHead().insertRow();
  for (const column of columns) {
    const th = element('th', '', column);
    th.scope = 'col'; head.append(th);
  }
  const body = table.createTBody();
  body.setAttribute(bodyRole, '');
  const cell = body.insertRow().insertCell();
  cell.colSpan = columns.length; cell.textContent = message;
  wrapper.append(table);
  return wrapper;
}
export function renderViewContent(container, definition) {
  container.replaceChildren();
  if (definition.content === 'incidents') {
    container.classList.add('ens-record-content');
    container.append(table(INCIDENT_COLUMNS, 'Waiting for data integration.', 'data-incidents', definition.label));
    return;
  }
  container.classList.remove('ens-record-content');
  if (definition.content !== 'rwis') {
    container.append(element('p', 'ens-view-empty', 'No data source has been connected for ' + definition.label + '.'));
    return;
  }
  container.classList.add('ens-record-content');
  const panel = element('section', 'ens-rwis');
  const header = element('div', 'ens-rwis-header');
  header.append(element('h3', '', 'Road Temperatures'));
  const modes = element('div', 'ens-rwis-modes');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Road temperature display');
  header.append(modes);
  const graphics = element('div', 'ens-rwis-graphics');
  const station = element('section', 'ens-rwis-placeholder');
  station.setAttribute('data-rwis-map', '');
  station.append(element('h4', '', 'RWIS data from TDOT'), element('p', '', 'Station map not connected.'));
  const chart = element('section', 'ens-rwis-placeholder');
  chart.setAttribute('data-rwis-chart', '');
  chart.append(element('h4', '', 'Temperatures (Air / Road / Dew Point)'), element('p', '', 'Temperature history not connected.'));
  graphics.append(station, chart);
  const readings = table(RWIS_COLUMNS, 'Waiting for station readings.', 'data-rwis-readings', 'Road temperature readings');
  const buttons = new Map();
  const select = mode => {
    for (const [key,button] of buttons) button.setAttribute('aria-pressed', String(key === mode));
    graphics.hidden = mode === 'list';
    station.hidden = mode === 'graph';
    chart.hidden = false;
    readings.hidden = mode === 'graph';
  };
  for (const [mode,label] of [['road','Road'],['graph','Graph'],['list','List']]) {
    const button = element('button', '', label);
    button.type = 'button'; buttons.set(mode, button);
    button.addEventListener('click', () => select(mode));
    modes.append(button);
  }
  panel.append(header, graphics, readings, element('p', 'ens-source', 'Planned data source: TDOT RWIS (not connected).'));
  container.append(panel);
  select('road');
}
