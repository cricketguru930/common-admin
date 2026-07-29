'use client'

import { useAuth } from '@/context/UserAuthContext'
import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { SIDEBAR_TABS } from '@/lib/sidebarTabs'

/**
 * Wrap a page to enforce auth + (optionally) a tab permission for subadmins.
 *
 * Props:
 *  - requireTab?: string         // tab key required to view this page (subadmins only)
 *  - adminOnly?: boolean         // if true, page is restricted to main admin
 */
export default function ProtectedRoute({ children, requireTab, adminOnly = false }) {
  const { user, loading, refreshFromStorage, isAdmin, isSubadmin, allowedTabs, canAccessTab } = useAuth()
  const router = useRouter()
  const didRedirect = useRef(false)

  // Pick the first sidebar tab the subadmin is allowed to see; fall back to
  // the subadmins management page only for admins (subadmins should never see it).
  const fallbackHrefForSubadmin = (() => {
    const allowed = SIDEBAR_TABS.find((t) => allowedTabs?.includes(t.key))
    return allowed?.href || null
  })()

  useEffect(() => {
    if (loading) return

    let current = user
    if (!current) {
      current = refreshFromStorage?.()
    }

    if (!current) {
      if (!didRedirect.current) {
        didRedirect.current = true
        router.push('/sign-in')
      }
      return
    }

    didRedirect.current = false

    if (adminOnly && !isAdmin) {
      router.replace('/')
      return
    }

    if (requireTab && isSubadmin && !canAccessTab(requireTab)) {
      // Subadmin doesn't have permission for this page. Send them to the
      // first tab they DO have access to (avoids loops when they lack '/').
      if (fallbackHrefForSubadmin) {
        router.replace(fallbackHrefForSubadmin)
      }
      // If they have no tabs at all, stay here and render the no-access view.
    }
  }, [user, loading, router, refreshFromStorage, isAdmin, isSubadmin, canAccessTab, requireTab, adminOnly, fallbackHrefForSubadmin])

  if (loading) return null
  if (!user) return null
  if (adminOnly && !isAdmin) return null

  if (requireTab && isSubadmin && !canAccessTab(requireTab)) {
    if (fallbackHrefForSubadmin) return null
    return <NoAccessFallback />
  }

  return children
}

/** Shown to subadmins who have zero tab permissions. */
function NoAccessFallback() {
  return (
    <div className="d-flex flex-column align-items-center justify-content-center text-center p-5" style={{ minHeight: '70vh' }}>
      <div className="display-4 fw-bold text-secondary-light mb-2">No access</div>
      <p className="text-secondary-light mb-0">
        You don't have permission to view any pages yet. Please contact your administrator.
      </p>
    </div>
  )
}
