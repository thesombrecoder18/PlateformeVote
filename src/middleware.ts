import { createServerClient } from "@supabase/ssr"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import createMiddleware from "next-intl/middleware"
import { routing } from "@/lib/i18n/routing"
import { readPublicSupabaseEnv } from "@/lib/supabase/env"
import { backofficeEnabled } from "@/lib/backoffice/config"
import { onboardingEnabled } from "@/lib/onboarding/config"
import type { Database } from "@/types/database"

const handleI18n = createMiddleware(routing)

export async function middleware(request: NextRequest) {
  const isBackoffice = /^\/(?:fr\/|en\/)?backoffice(?:\/|$)/.test(request.nextUrl.pathname)
  if (isBackoffice && !backofficeEnabled()) return handleI18n(request)
  const isOnboarding = onboardingEnabled() && /^\/(?:fr\/|en\/)?(?:administration|demander-un-espace|invitation|activation|confirmer-demande|completer-demande|mot-de-passe|securite)(?:\/|$)/.test(request.nextUrl.pathname)
  if (/^\/(?:fr|en)(?:\/design)?\/?$/.test(request.nextUrl.pathname) || request.nextUrl.pathname === "/") {
    return handleI18n(request)
  }

  const { url, anonKey, configured } = readPublicSupabaseEnv()
  const pendingCookies: Array<{
    name: string
    value: string
    options?: Parameters<NextResponse["cookies"]["set"]>[2]
  }> = []
  const sessionHeaders = new Headers()

  if (configured) {
    const supabase = createServerClient<Database>(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          pendingCookies.push(...cookiesToSet.map((cookie) => isBackoffice || isOnboarding
            ? { ...cookie, options: { ...cookie.options, httpOnly: true } }
            : cookie))
          Object.entries(headers).forEach(([name, value]) => sessionHeaders.set(name, value))
        },
      },
    })

    try {
      await supabase.auth.getUser()
    } catch {
      // La page publique reste servie. Le detail reseau n est pas renvoye au navigateur.
    }
  }

  const response = handleI18n(request)
  pendingCookies.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options)
  })
  sessionHeaders.forEach((value, name) => response.headers.set(name, value))
  if (isOnboarding || isBackoffice) {
    response.headers.set('Cache-Control', 'private, no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')
  }
  return response
}

export const config = {
  matcher: ["/((?!_next|_vercel|.*\\..*).*)"],
}
