// Maps brand slug → domains that resolve to it.
// Domain rows are seeded from this map.

export const brandDomains: Record<string, { domain: string; isPrimary: boolean }[]> = {
    etahelp: [
      { domain: "etahelp.com", isPrimary: true },
      { domain: "www.etahelp.com", isPrimary: false },
    ],
    kenyaeta: [
      { domain: "kenyaeta.co.ke", isPrimary: true },
      { domain: "www.kenyaeta.co.ke", isPrimary: false },
    ],
  };