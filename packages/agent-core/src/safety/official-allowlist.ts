/**
 * Server-side allowlist for official URLs and phone numbers.
 * A URL or number extracted from a model result or an uploaded image is never
 * turned into an action button unless it matches this list exactly.
 */

export interface OfficialEntry {
  /** Canonical URL (exact origin match, https only). */
  url: string
  labelKey: string
  phone?: string
}

export const SCAMSHIELD_PHONE = '1799'

const DEFAULT_OFFICIAL_ENTRIES: OfficialEntry[] = [
  {
    url: 'https://www.scamshield.gov.sg',
    labelKey: 'scamshield',
    phone: SCAMSHIELD_PHONE
  },
  {
    url: 'https://www.police.gov.sg',
    labelKey: 'police',
    phone: '999'
  },
  {
    url: 'https://www.mas.gov.sg',
    labelKey: 'mas'
  },
  {
    url: 'https://www.singpass.gov.sg',
    labelKey: 'singpass'
  },
  {
    url: 'https://www.moh.gov.sg',
    labelKey: 'moh'
  },
  {
    url: 'https://www.cpf.gov.sg',
    labelKey: 'cpf'
  },
  {
    url: 'https://www.iras.gov.sg',
    labelKey: 'iras'
  },
  {
    url: 'https://www.hdb.gov.sg',
    labelKey: 'hdb'
  }
]

export class OfficialAllowlist {
  private readonly entries: OfficialEntry[]

  constructor(entries: OfficialEntry[] = DEFAULT_OFFICIAL_ENTRIES) {
    this.entries = entries
  }

  /**
   * Resolve a raw URL (from a model result or image) to an allowlisted
   * official entry. Returns null unless the origin matches an allowlisted
   * https URL exactly.
   */
  resolve(url: string | null | undefined): OfficialEntry | null {
    if (!url) return null
    let parsed: URL
    try {
      parsed = new URL(url)
    } catch {
      return null
    }
    if (parsed.protocol !== 'https:') return null
    const origin = parsed.origin
    return this.entries.find((e) => {
      const eUrl = new URL(e.url)
      return eUrl.origin === origin
    }) ?? null
  }

  /**
   * Resolve an official destination from deterministic organisation names in
   * the source material. URLs found in the material are ignored; only this
   * server-owned mapping can create an action destination.
   */
  resolveCandidateFromText(text: string): OfficialEntry | null {
    const value = text.toLowerCase()
    const label =
      /scamshield|scam shield|otp|paynow|phishing|scam/.test(value)
        ? 'scamshield'
        : /singpass/.test(value)
          ? 'singpass'
          : /monetary authority|\bmas\b/.test(value)
            ? 'mas'
            : /ministry of health|\bmoh\b|polyclinic/.test(value)
              ? 'moh'
              : /central provident fund|\bcpf\b/.test(value)
                ? 'cpf'
                : /inland revenue|\biras\b/.test(value)
                  ? 'iras'
                  : /housing development board|\bhdb\b/.test(value)
                    ? 'hdb'
                    : /singapore police|police force/.test(value)
                      ? 'police'
                      : null
    return label ? (this.entries.find((entry) => entry.labelKey === label) ?? null) : null
  }

  /** The fixed ScamShield entry (used for the call_1799 action). */
  get scamshield(): OfficialEntry {
    const e = this.entries.find((x) => x.phone === SCAMSHIELD_PHONE)
    if (!e) throw new Error('scamshield entry not configured')
    return e
  }
}

/** Build an action analysis result with an allowlist-verified officialUrl. */
export function applyOfficialAllowlist(
  result: { officialUrl?: string | null },
  allowlist: OfficialAllowlist
): { officialUrl: string | null } {
  const entry = allowlist.resolve(result.officialUrl)
  if (!entry) return { officialUrl: null }
  return { officialUrl: entry.url }
}
