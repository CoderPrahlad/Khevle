// Host closes idle connections after 20s and counts new logins per hour.
// Ping only released sessions. Never replay application queries or transactions.
module.exports = function connectionReuse(pool) {
  const idle = new Map();
  function cancel(connection) {
    clearTimeout(idle.get(connection));
    idle.delete(connection);
  }
  pool.on('connection', connection => {
    connection.once('end', () => cancel(connection));
    connection.once('error', () => cancel(connection));
  });
  pool.on('acquire', cancel);
  pool.on('release', connection => {
    cancel(connection);
    function schedule() {
      const timer = setTimeout(() => {
        connection.ping(error => {
          if (idle.get(connection) !== timer) return;
          if (error) {
            cancel(connection);
            connection.destroy();
          } else schedule();
        });
      }, 10000);
      timer.unref();
      idle.set(connection, timer);
    }
    schedule();
  });

  // mysql2 routes query, execute and explicit checkouts through this method.
  const acquire = pool.getConnection.bind(pool);
  let retryAt = 0;
  let blocked;
  pool.getConnection = function getConnection(callback) {
    if (Date.now() < retryAt && !idle.size) {
      return process.nextTick(callback, blocked);
    }
    return acquire((error, connection) => {
      if (error?.code === 'ER_USER_LIMIT_REACHED') {
        blocked = error;
        retryAt = Date.now() + 30000;
      }
      callback(error, connection);
    });
  };
};
