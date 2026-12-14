"use client"

import { createContext, useContext, useState, useEffect, useMemo } from "react"
import { ThemeProvider as NextThemesProvider, useTheme as useNextTheme } from "next-themes"

const ThemeContext = createContext({
  layout: "vertical",
  setLayout: () => {},
})

export const useThemeContext = () => useContext(ThemeContext)

export const useTheme = () => {
  const nextTheme = useNextTheme()
  const themeContext = useThemeContext()
  return { ...nextTheme, ...themeContext }
}

export function ThemeProvider({ children }) {
  const [layout, setLayout] = useState("vertical")
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  const contextValue = useMemo(() => ({
    layout,
    setLayout,
  }), [layout])

  if (!mounted) return null

  return (
    <ThemeContext.Provider value={contextValue}>
      <NextThemesProvider
        attribute="class"
        defaultTheme="dark"
        forcedTheme="dark"
        disableTransitionOnChange={false}
      >
        {children}
      </NextThemesProvider>
    </ThemeContext.Provider>
  )
}
