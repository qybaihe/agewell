// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Persistence for Baileys auth state — a long-lived private credential.
 * The auth-state directory must be gitignored, private, never logged, and
 * never returned to the frontend.
 */
export interface AuthStateStore {
  /** Directory on the private persistent volume holding this account's state. */
  directory(): string
  /** Wipe all stored auth state (used by Disconnect / Erase). */
  wipe(): Promise<void>
}

/** Factory for the first working vertical slice: Baileys' own multi-file store. */
export interface MultiFileAuthStateAdapter {
  useMultiFileAuthState(
    dir: string
  ): Promise<{
    state: unknown
    saveCreds: () => Promise<void>
  }>
}

export class MultiFileAuthStateStore implements AuthStateStore {
  private readonly dir: string

  constructor(baseDir: string, accountId: string) {
    this.dir = join(baseDir, accountId)
    mkdirSync(this.dir, { recursive: true })
    // Restrictive permissions: owner read/write only.
    // (chmod is best-effort; on some platforms the mode is already applied at mkdir.)
    try {
      // eslint-disable-next-line no-console
      void import('node:fs').then((fs) => fs.chmodSync(this.dir, 0o700))
    } catch {
      /* non-fatal */
    }
  }

  directory(): string {
    return this.dir
  }

  async wipe(): Promise<void> {
    const { rm } = await import('node:fs/promises')
    await rm(this.dir, { recursive: true, force: true })
  }
}

/** In-memory no-op store for the fake adapter (tests / mock demo). */
export class FakeAuthStateStore implements AuthStateStore {
  constructor(private readonly baseDir: string, private readonly accountId: string) {}

  directory(): string {
    return join(this.baseDir, this.accountId)
  }

  async wipe(): Promise<void> {
    /* nothing persisted */
  }
}
