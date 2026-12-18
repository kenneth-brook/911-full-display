import test from 'node:test';
import assert from 'node:assert/strict';
import {ViewManager} from '../ens/assets/js/core/view-manager.js';

function setup() {
  const events = [];
  const sharedMap = {};
  const manager = new ViewManager({
    'active-incidents': {label: 'Active Incidents'},
    'road-closures': {label: 'Road Closures'},
    'road-temperatures': {label: 'Road Temperatures', parent: 'road-closures'},
    weather: {label: 'Weather'}
  }, {
    render: (id, definition, signal) => {
      events.push('render:' + id);
      return {id, definition, signal, sharedMap};
    },
    changed: id => events.push('changed:' + id),
    failed: id => events.push('failed:' + id)
  });
  return {manager, events, sharedMap};
}

test('switching runs outgoing cleanup before incoming activation, retaining shared map', async () => {
  const {manager, events, sharedMap} = setup();
  manager.register('active-incidents', {
    activate: ctx => { assert.equal(ctx.sharedMap, sharedMap); events.push('activate:incidents'); },
    deactivate: ctx => { assert.equal(ctx.signal.aborted, true); events.push('cleanup:incidents'); }
  });
  manager.register('road-closures', {
    activate: ctx => { assert.equal(ctx.sharedMap, sharedMap); events.push('activate:closures'); }
  });
  assert.equal(await manager.select('active-incidents'), true);
  assert.equal(await manager.select('road-closures'), true);
  assert.deepEqual(events, [
    'render:active-incidents','activate:incidents','changed:active-incidents',
    'cleanup:incidents','render:road-closures','activate:closures','changed:road-closures'
  ]);
});
test('unconnected view renders, duplicate selection is a no-op', async () => {
  const {manager, events} = setup();
  await manager.select('road-temperatures');
  await manager.select('road-temperatures');
  assert.equal(manager.current.id, 'road-temperatures');
  assert.deepEqual(events, ['render:road-temperatures','changed:road-temperatures']);
  await assert.rejects(manager.select('unknown'), /Unknown view/);
});
test('rapid switching skips intermediate requests and aborts running view work', async () => {
  const {manager, events} = setup();
  let started;
  const ready = new Promise(resolve => { started = resolve; });
  manager.register('active-incidents', {
    activate: ({signal}) => new Promise(resolve => {
      signal.addEventListener('abort', resolve, {once: true});
      started();
    }),
    deactivate: () => events.push('cleanup:incidents')
  });
  const first = manager.select('active-incidents');
  await ready;
  const second = manager.select('road-closures');
  const third = manager.select('weather');
  assert.equal(await first, false);
  assert.equal(await second, false);
  assert.equal(await third, true);
  assert.deepEqual(events, ['render:active-incidents','cleanup:incidents','render:weather','changed:weather']);
});
test('failed activation is reported and cleaned before another view runs', async () => {
  const {manager, events} = setup();
  manager.register('weather', {
    activate() {throw new Error('provider failure');},
    deactivate() {events.push('cleanup:weather');}
  });
  assert.equal(await manager.select('weather'), false);
  await manager.select('road-closures');
  assert.deepEqual(events, ['render:weather','failed:weather','cleanup:weather','render:road-closures','changed:road-closures']);
});
test('cleanup failure prevents next view from displaying and is retryable', async () => {
  const {manager, events} = setup();
  let failures = 1;
  manager.register('weather', {
    activate(){},
    deactivate(){if (failures--) throw new Error('cleanup failed');}
  });
  await manager.select('weather');
  assert.equal(await manager.select('road-closures'), false);
  assert.equal(manager.current.id, 'weather');
  assert.equal(await manager.select('road-closures'), true);
  assert.equal(manager.current.id, 'road-closures');
  assert.deepEqual(events, ['render:weather','changed:weather','failed:weather','render:road-closures','changed:road-closures']);
});
