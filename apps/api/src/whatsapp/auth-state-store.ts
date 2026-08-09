// Adapted from shakehandco/WhatsGuard at
// cc2eb89ced7ab4e813417548b3760730bb5e77c1.
// Copyright 2026 ShakeHand. Modified for KakiSteps SG.
// Licensed under the Apache License, Version 2.0.

import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Persistence for Baileys auth state — a long-lived private credential.
 * The auth-state directory must be gitignored, private, never logged, and
 * never returned to the frontend.
 */
export interface AuthStateStore {
  /** Directory on the private persistent volume holding this account's state. */
  directory(): string
  /** True only when usable linked-device credentials (or a fake marker) exist. */
  hasState(): Promise<boolean>
  /** Fake-mode persistence marker; real Baileys credentials use creds.json. */
  markLinked?(): Promise<void>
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

  constructor(
    baseDir: string,
    accountId: string,
    private readonly allowFakeMarker = false
  ) {
    this.dir = join(baseDir, accountId)
  }

  directory(): string {
    mkdirSync(this.dir, { recursive: true, mode: 0o700 })
    // Restrictive permissions: owner read/write only.
    // (chmod is best-effort; on some platforms the mode is already applied at mkdir.)
    try {
      chmodSync(this.dir, 0o700)
    } catch {
      /* non-fatal */
    }
    return this.dir
  }

  async hasState(): Promise<boolean> {
    const marker = join(this.dir, '.fake-linked')
    if (this.allowFakeMarker && existsSync(marker)) return true
    const credentials = join(this.dir, 'creds.json')
    if (!existsSync(credentials)) return false
    try {
      const parsed = JSON.parse(readFileSync(credentials, 'utf8')) as {
        registered?: boolean
        me?: unknown
      }
      return parsed.registered === true || parsed.me !== undefined
    } catch {
      return false
    }
  }

  async markLinked(): Promise<void> {
    if (!this.allowFakeMarker) return
    const dir = this.directory()
    writeFileSync(join(dir, '.fake-linked'), 'linked\n', { mode: 0o600 })
  }

  async wipe(): Promise<void> {
    const { rm } = await import('node:fs/promises')
    await rm(this.dir, { recursive: true, force: true })
  }
}

/** In-memory no-op store for the fake adapter (tests / mock demo). */
export class FakeAuthStateStore implements AuthStateStore {
  private linked = false

  constructor(private readonly baseDir: string, private readonly accountId: string) {}

  directory(): string {
    return join(this.baseDir, this.accountId)
  }

  async hasState(): Promise<boolean> {
    return this.linked
  }

  async markLinked(): Promise<void> {
    this.linked = true
  }

  async wipe(): Promise<void> {
    this.linked = false
  }
}
