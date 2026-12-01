import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createAdminSupabaseClient } from "@/lib/supabase/admin"
import { resolveTenantContext } from "@/lib/tenants/resolve-context"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/supabase/admin", () => ({ createAdminSupabaseClient: vi.fn() }))

const organization = { tenant_id: "demo-id", slug: "demo-a" }
const from = vi.fn()
const builder = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() }

beforeEach(() => {
  vi.resetAllMocks()
  from.mockReturnValue(builder)
  builder.select.mockReturnValue(builder)
  builder.eq.mockReturnValue(builder)
  vi.mocked(createAdminSupabaseClient).mockReturnValue({ from } as unknown as ReturnType<
    typeof createAdminSupabaseClient
  >)
})

afterEach(() => vi.unstubAllEnvs())

describe("resolveTenantContext", () => {
  it("resolves an active organization from a verified canonical hostname", async () => {
    builder.maybeSingle.mockResolvedValue({ data: { organizations: organization }, error: null })

    await expect(
      resolveTenantContext({ source: "verified-host", hostname: "A.EXAMPLE.TEST." }),
    ).resolves.toEqual({ tenantId: "demo-id", slug: "demo-a" })

    expect(from).toHaveBeenCalledWith("domains")
    expect(builder.select).toHaveBeenCalledWith("organizations!inner(tenant_id, slug)")
    expect(builder.eq.mock.calls).toEqual([
      ["hostname", "a.example.test"],
      ["verified", true],
      ["organizations.status", "active"],
    ])
  })

  it("returns no context when no verified active match exists", async () => {
    builder.maybeSingle.mockResolvedValue({ data: null, error: null })

    await expect(
      resolveTenantContext({ source: "verified-host", hostname: "a.example.test" }),
    ).resolves.toBeNull()
  })

  it("ignores malformed hostnames and development slugs in production", async () => {
    vi.stubEnv("NODE_ENV", "production")

    await expect(
      resolveTenantContext({ source: "verified-host", hostname: "https://a.example.test" }),
    ).resolves.toBeNull()
    await expect(
      resolveTenantContext({ source: "local-demo", configuredSlug: "demo-a" }),
    ).resolves.toBeNull()
    expect(createAdminSupabaseClient).not.toHaveBeenCalled()
  })

  it("looks up a configured development slug among active organizations", async () => {
    vi.stubEnv("NODE_ENV", "development")
    builder.maybeSingle.mockResolvedValue({ data: organization, error: null })

    await expect(
      resolveTenantContext({ source: "local-demo", configuredSlug: "demo-a" }),
    ).resolves.toEqual({ tenantId: "demo-id", slug: "demo-a" })
    expect(from).toHaveBeenCalledWith("organizations")
    expect(builder.eq.mock.calls).toEqual([["slug", "demo-a"], ["status", "active"]])
  })

  it("handles database failures without exposing diagnostics", async () => {
    builder.maybeSingle.mockResolvedValue({ data: null, error: { message: "internal details" } })

    await expect(
      resolveTenantContext({ source: "verified-host", hostname: "a.example.test" }),
    ).rejects.toThrow(/^Impossible de resoudre le contexte tenant$/)
  })
})
