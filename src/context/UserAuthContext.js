'use client'

import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'

const AuthContext = createContext()

function readUserFromStorage() {
  if (typeof window === 'undefined') return null
  try {
    const raw = localStorage.getItem('user')
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && (parsed.token != null || parsed.user != null)) return parsed
    return null
  } catch {
    localStorage.removeItem('user')
    return null
  }
}

/** Pull the inner user document from the auth payload regardless of shape. */
function getInnerUser(stored) {
  if (!stored) return null
  return stored.user || stored
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    setUser(readUserFromStorage())
    setLoading(false)
  }, [])

  const login = useCallback((userInfo) => {
    if (!userInfo || (userInfo.token == null && userInfo.user == null)) return
    setUser(userInfo)
    localStorage.setItem('user', JSON.stringify(userInfo))
    if (userInfo.token) localStorage.setItem('authToken', userInfo.token)
    router.push('/')
  }, [router])

  const logout = useCallback(() => {
    setUser(null)
    localStorage.removeItem('user')
    localStorage.removeItem('authToken')
    router.push('/sign-in')
  }, [router])

  const refreshFromStorage = useCallback(() => {
    const stored = readUserFromStorage()
    if (stored) setUser(stored)
    return stored
  }, [])

  const role = useMemo(() => {
    const inner = getInnerUser(user)
    return inner?.userType || null
  }, [user])

  const isAdmin = role === 'admin'
  const isSubadmin = role === 'subadmin'

  const allowedTabs = useMemo(() => {
    const inner = getInnerUser(user)
    return Array.isArray(inner?.allowedTabs) ? inner.allowedTabs : []
  }, [user])

  const allowedAppIds = useMemo(() => {
    const inner = getInnerUser(user)
    const list = Array.isArray(inner?.allowedApps) ? inner.allowedApps : []
    // allowedApps can be a list of ObjectId strings OR populated objects with _id
    return list.map((a) => (typeof a === 'string' ? a : a?._id)).filter(Boolean)
  }, [user])

  /** True if the current user can see the given sidebar tab key. */
  const canAccessTab = useCallback(
    (key) => {
      if (isAdmin) return true
      if (isSubadmin) return allowedTabs.includes(key)
      return false
    },
    [isAdmin, isSubadmin, allowedTabs],
  )

  /** True if the current user can access the given app id. */
  const canAccessApp = useCallback(
    (appId) => {
      if (!appId) return false
      if (isAdmin) return true
      if (isSubadmin) return allowedAppIds.includes(String(appId))
      return false
    },
    [isAdmin, isSubadmin, allowedAppIds],
  )

  const value = useMemo(
    () => ({
      user,
      login,
      logout,
      loading,
      refreshFromStorage,
      role,
      isAdmin,
      isSubadmin,
      allowedTabs,
      allowedAppIds,
      canAccessTab,
      canAccessApp,
    }),
    [user, login, logout, loading, refreshFromStorage, role, isAdmin, isSubadmin, allowedTabs, allowedAppIds, canAccessTab, canAccessApp],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
