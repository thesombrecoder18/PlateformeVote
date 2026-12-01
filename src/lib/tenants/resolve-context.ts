import "server-only"
import { createAdminSupabaseClient } from "@/lib/supabase/admin"

export type TenantContext = {
  tenantId: string
  slug: string
}

type TenantLookup =
  | { source: "verified-host"; hostname: string }
  | { source: "local-demo"; configuredSlug: string }

const dnsLabel = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
const slugPattern = new RegExp(`^${dnsLabel}$`)
const hostnamePattern = new RegExp(`^${dnsLabel}(?:\\.${dnsLabel})+$`)

/** Resolves routing context. Callers must separately verify membership and permissions. */
export async function resolveTenantContext(lookup: TenantLookup): Promise<TenantContext | null> {
  if (lookup.source === "local-demo") {
    if (process.env.NODE_ENV !== "development" || !slugPattern.test(lookup.configuredSlug)) {
      return null
    }

    const { data, error } = await createAdminSupabaseClient()
      .from("organizations")
      .select("tenant_id, slug")
      .eq("slug", lookup.configuredSlug)
      .eq("status", "active")
      .maybeSingle()

    if (error) throw new Error("Impossible de resoudre le contexte tenant")
    return data ? { tenantId: data.tenant_id, slug: data.slug } : null
  }

  const hostname = lookup.hostname.toLowerCase().replace(/\.$/, "")
  if (hostname.length > 253 || !hostnamePattern.test(hostname)) return null

  const { data, error } = await createAdminSupabaseClient()
    .from("domains")
    .select("organizations!inner(tenant_id, slug)")
    .eq("hostname", hostname)
    .eq("verified", true)
    .eq("organizations.status", "active")
    .maybeSingle()

  if (error) throw new Error("Impossible de resoudre le contexte tenant")
  const organization = data?.organizations
  return organization ? { tenantId: organization.tenant_id, slug: organization.slug } : null
}
