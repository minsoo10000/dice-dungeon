'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const worker = path.resolve(__dirname, "../sw.js");
const source = fs.readFileSync(worker, 'utf8');
const scope = "https://example.test/dice-dungeon/";
function response(status, type = 'basic', body = String(status), contentType = 'text/html; charset=utf-8') {
  return {status, type, headers: {get(name) {return name.toLowerCase() === 'content-type' ? contentType : null;}}, ok: status >= 200 && status < 300, body,
    clone() { return response(status, type, body, contentType); }};
}
async function request(options = {}) {
  const url = options.url || scope + 'index.html?lang=en';
  const req = {url, method: options.method || 'GET', mode: options.mode || 'navigate'};
  const handlers = {}, matches = [], puts = [], opens = [];
  const cache = {
    async match(key, settings) {
      const keyURL = typeof key === 'string' ? new URL(key, scope).href : key.url;
      matches.push({key: keyURL, settings});
      if (options.cacheThrows) throw new Error('cache unavailable');
      const cachedURL = options.cachedURL || url;
      const exact = keyURL === cachedURL;
      const ignoreSearch = settings && settings.ignoreSearch &&
        new URL(keyURL).origin + new URL(keyURL).pathname === new URL(cachedURL).origin + new URL(cachedURL).pathname;
      return exact || ignoreSearch ? options.cached : undefined;
    },
    async put(key, value) { puts.push({key: key.url, value}); }
  };
  vm.runInNewContext(source, {
    self: {location: new URL(scope + 'sw.js'), addEventListener: (kind, fn) => {handlers[kind] = fn;}},
    URL, Promise, Error, setTimeout: () => 0,
    caches: {async open(name) { opens.push(name); return cache; }},
    fetch: async () => {if (options.networkError) throw new Error('offline'); return options.network;}
  }, {filename: worker});
  let pending;
  handlers.fetch({request: req, respondWith(value) {pending = value;}});
  const result = pending ? await pending : undefined;
  return {result, matches, puts, opens};
}
(async () => {
  let count = 0;
  const healthy = response(200, 'basic', 'cached exact game');
  for (const status of [500, 502, 503, 504, 599]) {
    const out = await request({network: response(status), cached: healthy});
    assert.equal(out.result, healthy); assert.equal(out.matches.length, 1);
    assert.equal(out.matches[0].settings, undefined); assert.equal(out.puts.length, 0);
    count++;
  }
  for (const status of [200, 204, 301, 400, 401, 403, 404, 429]) {
    const network = response(status), out = await request({network, cached: healthy});
    assert.equal(out.result, network); assert.equal(out.matches.length, 0);
    assert.equal(out.puts.length, network.ok ? 1 : 0); count++;
  }
  for (const cached of [undefined, response(503), response(404), response(0, 'opaque'), response(200, 'cors'), response(204), response(206), response(200, 'basic', 'json', 'application/json')]) {
    const network = response(503), out = await request({network, cached});
    assert.equal(out.result, network); assert.equal(out.puts.length, 0); count++;
  }
  for (const cachedURL of [scope + 'index.html?lang=ko', scope + 'other/index.html',
    'https://other.test' + new URL(scope).pathname + 'index.html?lang=en']) {
    const network = response(503), out = await request({network, cached: healthy, cachedURL});
    assert.equal(out.result, network); assert.equal(out.matches.length, 1); count++;
  }
  const network = response(503);
  assert.equal((await request({network, cached: healthy, cacheThrows: true})).result, network); count++;
  const asset = await request({network, cached: healthy, mode: 'cors', url: scope + 'games.js'});
  assert.equal(asset.result, network); assert.equal(asset.matches.length, 0); count++;
  for (const override of [{url:'https://other.test/game/'}, {url:new URL('../outside/',scope).href}, {method:'POST'}]) {
    const out = await request({network, cached: healthy, ...override});
    assert.equal(out.result, undefined); assert.equal(out.opens.length, 0); count++;
  }
  const offline = await request({networkError:true, cached:healthy, cachedURL:scope+'index.html?lang=ko'});
  assert.equal(offline.result, healthy); assert.equal(offline.matches[0].settings.ignoreSearch, true); count++;
  await assert.rejects(request({networkError:true}), /offline/); count++;
  console.log('PASS transient navigation cache', count, 'cases');
})().catch(err => {console.error(err); process.exitCode = 1;});
