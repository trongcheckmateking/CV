function serve(create) {
  let run;
  self.onmessage = async ({ data: { id, payload } }) => {
    try {
      if (!run) {
        run = await create(payload);
        self.postMessage({ id });
      } else {
        const result = await run(payload);
        self.postMessage({ id, result }, result.buffer ? [result.buffer] : []);
      }
    } catch {
      self.postMessage({ id, error: true });
    }
  };
}
export async function background(assets, runtime) {
  const url = URL.createObjectURL(
    new Blob(['(' + serve.toString() + ')(' + runtime.toString() + ')'], {
      type: 'application/javascript',
    }),
  );
  let worker;
  try {
    worker = new Worker(url);
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  const pending = new Map();
  let serial = 0,
    failed = false;
  function stop() {
    failed = true;
    worker.terminate();
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(Error('Không chạy được mô hình trong Worker.'));
    }
    pending.clear();
  }
  worker.onerror = (event) => {
    event.preventDefault();
    stop();
  };
  worker.onmessageerror = stop;
  worker.onmessage = ({ data: { id, result, error } }) => {
    if (error) return stop();
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    clearTimeout(p.timer);
    p.resolve(result);
  };
  function request(payload) {
    return new Promise((resolve, reject) => {
      if (failed) return reject(Error('Worker đã dừng.'));
      const id = serial++;
      pending.set(id, { resolve, reject, timer: setTimeout(stop, 30000) });
      try {
        worker.postMessage(
          { id, payload },
          payload.buffer ? [payload.buffer] : payload.data?.buffer ? [payload.data.buffer] : [],
        );
      } catch {
        stop();
      }
    });
  }
  try {
    await request(assets);
  } finally {
    URL.revokeObjectURL(url);
  }
  return request;
}
