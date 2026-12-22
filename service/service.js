/*
 * TV Home — TizenBrew helper service.
 *
 * TizenBrew runs this file in its own (privileged) Node context, where the
 * `tizen` object IS available. The module's PAGE (index.html), served by
 * TizenBrew over http, has NO tizen object — so the page talks to this service
 * over a tiny loopback HTTP API to list and launch the TV's apps.
 *
 * Endpoints (127.0.0.1 only, TizenBrew origin + token required):
 *   GET  /session          -> { ok, version, token, tizen, node }
 *   GET  /apps             -> { ok, apps:[{id,name,show}], error }   (token)
 *   POST /launch  {id}     -> { ok, error? }   launch an app by id    (token)
 *   POST /input   {source} -> { ok, error? }   switch TV input         (token)
 *
 * Written in ES5: TizenBrew's bundled Node is old on some Tizen releases.
 */
(function () {
  'use strict';

  var http = require('http');
  var crypto = require('crypto');
  var urlLib = require('url');

  var VERSION = '5.0.0';
  var PORT = 8099;
  var ORIGINS = ['http://127.0.0.1:8081', 'http://localhost:8081'];
  var APPS_MAX_AGE = 5 * 60 * 1000;

  var token = crypto.randomBytes(16).toString('hex');
  var hasTizen = typeof tizen !== 'undefined' && !!tizen && !!tizen.application;

  var apps = { list: null, at: 0, err: null };
  var waiting = [];

  function describe(e) { return (e && (e.message || e.name)) ? ((e.name ? e.name + ': ' : '') + (e.message || '')) : String(e); }

  function loadApps(force, done) {
    if (!force && apps.list && Date.now() - apps.at < APPS_MAX_AGE) { return done(); }
    waiting.push(done);
    if (waiting.length > 1) { return; }
    function finish(list, err) {
      apps.at = Date.now();
      if (list) { apps.list = list; apps.err = null; } else { apps.err = err; }
      var cbs = waiting; waiting = [];
      cbs.forEach(function (c) { c(); });
    }
    if (!hasTizen) { return finish(null, 'tizen object absent in service'); }
    try {
      tizen.application.getAppsInfo(function (infos) {
        var list = [];
        for (var i = 0; i < infos.length; i++) {
          try { list.push({ id: String(infos[i].id || ''), name: String(infos[i].name || ''), show: infos[i].show !== false }); } catch (e) { }
        }
        finish(list, null);
      }, function (e) { finish(null, describe(e)); });
    } catch (e) { finish(null, describe(e)); }
  }

  function launchApp(id, done) {
    if (!hasTizen) { return done({ ok: false, error: 'tizen object absent in service' }); }
    try {
      tizen.application.launch(id, function () { done({ ok: true }); }, function (e) { done({ ok: false, error: describe(e) }); });
    } catch (e) { done({ ok: false, error: describe(e) }); }
  }

  function switchInput(source, done) {
    if (!hasTizen) { return done({ ok: false, error: 'tizen object absent in service' }); }
    try {
      var D = tizen.ApplicationControlData;
      var c = new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/default', null, null, null,
        [new D('change_source', [String(source)]), new D('sourceType', [String(source)]), new D('mbrIndex', ['-2'])]);
      tizen.application.launchAppControl(c, 'org.tizen.tv-viewer',
        function () { done({ ok: true }); },
        function (e) { done({ ok: false, error: describe(e) }); }, null);
    } catch (e) { done({ ok: false, error: describe(e) }); }
  }

  /* ---------- http ---------- */
  function isLoopback(a) { a = String(a || ''); if (a.indexOf('::ffff:') === 0) { a = a.slice(7); } return a === '::1' || /^127\./.test(a); }

  function headers(origin) {
    var h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
    if (ORIGINS.indexOf(origin) !== -1) {
      h['Access-Control-Allow-Origin'] = origin;
      h['Vary'] = 'Origin';
      h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
      h['Access-Control-Allow-Headers'] = 'Content-Type, X-TVH-Token';
    }
    return h;
  }
  function send(res, code, obj, origin) { res.writeHead(code, headers(origin)); res.end(JSON.stringify(obj)); }

  function readJson(req, done) {
    var body = '', big = false;
    req.on('data', function (c) { body += c; if (body.length > 2048) { big = true; req.destroy(); } });
    req.on('end', function () { if (big) { return; } var d = null; try { d = body ? JSON.parse(body) : {}; } catch (e) { d = null; } done(d); });
  }

  var server = http.createServer(function (req, res) {
    var parsed = urlLib.parse(req.url, true);
    var path = parsed.pathname;
    var origin = req.headers.origin;

    if (!isLoopback(req.socket.remoteAddress)) { res.writeHead(403); return res.end(); }
    if (req.method === 'OPTIONS') { res.writeHead(204, headers(origin)); return res.end(); }
    if (ORIGINS.indexOf(origin) === -1) { return send(res, 403, { ok: false, error: 'origin not allowed' }, origin); }

    if (req.method === 'GET' && path === '/session') {
      return send(res, 200, { ok: true, version: VERSION, token: token, tizen: hasTizen, node: process.version }, origin);
    }
    if (req.headers['x-tvh-token'] !== token) { return send(res, 403, { ok: false, error: 'bad token' }, origin); }

    if (req.method === 'GET' && path === '/apps') {
      return loadApps(parsed.query.reload === '1', function () { send(res, 200, { ok: true, apps: apps.list || [], error: apps.err }, origin); });
    }
    if (req.method === 'POST' && path === '/launch') {
      return readJson(req, function (d) {
        if (!d || typeof d.id !== 'string') { return send(res, 400, { ok: false, error: 'bad request' }, origin); }
        launchApp(d.id, function (r) { send(res, 200, r, origin); });
      });
    }
    if (req.method === 'POST' && path === '/input') {
      return readJson(req, function (d) {
        if (!d || (typeof d.source !== 'string' && typeof d.source !== 'number')) { return send(res, 400, { ok: false, error: 'bad request' }, origin); }
        switchInput(d.source, function (r) { send(res, 200, r, origin); });
      });
    }
    send(res, 404, { ok: false, error: 'not found' }, origin);
  });

  server.on('error', function (e) { try { console.log('[tv-home-service] ' + (e.code || e.message)); } catch (x) { } });
  server.listen(PORT, '127.0.0.1', function () { loadApps(false, function () { }); });

  if (typeof module !== 'undefined' && module) { module.exports = { version: VERSION, stop: function () { server.close(); } }; }
})();
