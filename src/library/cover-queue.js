// Loads a few images at a time so covers never compete with the room's first paint;
// an urgent request (a box being looked at) jumps to the front of the line.
export function createLoadQueue(load, concurrency = 3) {
  const requested = new Map(), waiting = [];
  let active = 0;
  function pump() {
    while (active < concurrency && waiting.length) {
      const job = waiting.shift(); active++;
      Promise.resolve().then(() => load(job.url)).then(job.resolve, job.reject).finally(() => { active--; pump(); });
    }
  }
  return {
    request(url, urgent = false) {
      if (requested.has(url)) {
        const index = waiting.findIndex(job => job.url === url);
        if (urgent && index > 0) waiting.unshift(...waiting.splice(index, 1));
        return requested.get(url);
      }
      let job;
      const promise = new Promise((resolve, reject) => { job = { url, resolve, reject }; });
      requested.set(url, promise);
      if (urgent) waiting.unshift(job); else waiting.push(job);
      pump();
      return promise;
    },
    get waiting() { return waiting.length; },
    get active() { return active; }
  };
}

// Keeps full-resolution faces only for the boxes looked at most recently.
export function createDetailCache(limit, setDetail) {
  const order = [];
  return {
    touch(id) {
      const index = order.indexOf(id);
      if (index >= 0) order.splice(index, 1); else setDetail(id, true);
      order.push(id);
      while (order.length > limit) setDetail(order.shift(), false);
    },
    has: id => order.includes(id)
  };
}
