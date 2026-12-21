// One entry per public endpoint. Only use for responses independent of the request.
let revision = 0;
module.exports = function publicRead(load, ttl = 3000) {
  let entry;
  return async (_req, res) => {
    if (!entry || entry.revision !== revision || Date.now() >= entry.expires) {
      const current = { revision, expires: Infinity };
      entry = current;
      current.pending = Promise.resolve().then(load).then(value => {
        current.expires = Date.now() + ttl;
        return value;
      }).catch(error => {
        current.expires = 0;
        throw error;
      });
    }
    res.json(await entry.pending);
  };
};
module.exports.invalidateAfterWrite = (req,res,next) => {
  if (['POST','PUT','PATCH','DELETE'].includes(req.method)) {
    res.once('finish', () => {
      if (res.statusCode < 300) revision++;
    });
  }
  next();
};
