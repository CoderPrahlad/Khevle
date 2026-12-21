
export async function api(path, options = {}) {
  const token = sessionStorage.getItem('khelv-admin');

  const isFile = options.body instanceof File;

  const body =
    options.body == null
      ? options.body
      : isFile || typeof options.body === 'string'
        ? options.body
        : JSON.stringify(options.body);

  const res = await fetch(
    path === '/site'
      ? '/api/games/site'
      : `/api/admin${path}`,
    {
      signal: options.signal ?? AbortSignal.timeout(15000),
      ...options,
      body,
      headers: {
        'Content-Type': isFile
          ? 'application/vnd.android.package-archive'
          : 'application/json',
        ...(path !== '/site' && {
          'X-Admin-Panel': '1'
        }),
        ...(path !== '/site' && token && {
          Authorization: `Bearer ${token}`
        })
      }
    }
  );

  const data = await res.json().catch(() => ({}));

  if (
    res.status === 401 &&
    path !== '/login' &&
    path !== '/site' &&
    path !== '/logout'
  ) {
    sessionStorage.removeItem('khelv-admin');
    localStorage.removeItem('club-remember');
    window.dispatchEvent(new Event('club:expired'));
  }

  if (!res.ok) {
    throw Object.assign(
      new Error(data.error || 'Server se jawab nahi mila'),
      { status: res.status }
    );
  }

  return data;
}
