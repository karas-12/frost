let h, err;
try { h = require('../lib/frost.js'); } catch (e) { err = e; }
module.exports = (req, res) => {
  if (err) { res.statusCode = 500; res.setHeader('Content-Type', 'text/plain'); return res.end('LOAD ERROR: ' + err.message); }
  return h(req, res);
};
