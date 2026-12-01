// Cola de ensayos previos (Arcadia).
type Prepare = (controller: AbortController) => Promise<boolean>;
type Job = {
  key: string;
  revision: number;
  priority: number;
  prepare: Prepare;
};
export function createWarmupQueue(options: {
  frame: () => Promise<void>;
  available: () => boolean;
  reduced: () => boolean;
}) {
  const completed = new Set<string>();
  const pending = new Map<string, Job>();
  const jobs: Job[] = [];
  const idle = new Set<() => void>();
  let revision = 0,
    running = false;
  let current: AbortController | null = null;
  const notify = () => {
    if (!pending.size) for (const done of [...idle]) done();
  };
  async function drain() {
    if (running) return;
    running = true;
    try {
      while (jobs.length && options.available()) {
        await options.frame();
        await options.frame();
        if (!options.available() || !jobs.length) break;
        jobs.sort((a, b) => b.priority - a.priority);
        const job = jobs.shift()!;
        if (job.revision !== revision || options.reduced()) {
          if (pending.get(job.key) === job) pending.delete(job.key);
          continue;
        }
        const controller = new AbortController();
        current = controller;
        try {
          if (
            (await job.prepare(controller)) &&
            !controller.signal.aborted &&
            job.revision === revision
          )
            completed.add(job.key);
        } catch {
        } finally {
          if (pending.get(job.key) === job) pending.delete(job.key);
          if (current === controller) current = null;
          notify();
        }
      }
    } finally {
      running = false;
      notify();
    }
  }
  function interrupt() {
    revision += 1;
    current?.abort();
    jobs.length = 0;
    pending.clear();
    notify();
  }
  return {
    schedule(key: string, prepare: Prepare, priority = 0) {
      if (completed.has(key) || pending.has(key) || options.reduced()) return;
      const job = { key, prepare, priority, revision };
      pending.set(key, job);
      jobs.push(job);
      void drain();
    },
    resume: () => {
      void drain();
    },
    interrupt,
    reset() {
      interrupt();
      completed.clear();
    },
    whenIdle(signal: AbortSignal): Promise<void> {
      if (signal.aborted || !pending.size) return Promise.resolve();
      return new Promise((resolve) => {
        const done = () => {
          idle.delete(done);
          signal.removeEventListener('abort', done);
          resolve();
        };
        idle.add(done);
        signal.addEventListener('abort', done, { once: true });
      });
    },
  };
}
