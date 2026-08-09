import PQueue from 'p-queue'
import { logger } from '../logger.js'

export interface QueuedTask {
  id: string
  run: () => Promise<void>
}

/**
 * Bounded per-account analysis queue. Low concurrency respects model rate
 * limits and avoids burst costs. Overflow beyond maxSize is dropped with a
 * warning log (never unbounded memory growth).
 */
export class AnalysisQueue {
  private readonly queue: PQueue
  private enqueued = 0

  constructor(
    private readonly maxConcurrency: number,
    private readonly maxSize: number,
    private readonly scope: string
  ) {
    this.queue = new PQueue({ concurrency: maxConcurrency })
  }

  /** Enqueue a task; returns false when the queue is full. */
  enqueue(task: QueuedTask): boolean {
    if (this.enqueued >= this.maxSize) {
      logger.warn({ scope: this.scope }, 'analysis queue full — dropping task')
      return false
    }
    this.enqueued++
    this.queue.add(async () => {
      try {
        await task.run()
      } catch (err) {
        logger.error(
          { scope: this.scope, err: err instanceof Error ? err.message : '?' },
          'queued analysis task failed'
        )
      } finally {
        this.enqueued--
      }
    }).catch(() => undefined)
    return true
  }

  get pending(): number {
    return this.enqueued
  }

  get size(): number {
    return this.queue.size + this.queue.pending
  }

  async idle(): Promise<void> {
    await this.queue.onIdle()
  }
}
