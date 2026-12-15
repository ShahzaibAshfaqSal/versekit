"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";

export default function ThemeToggle() {
  useEffect(() => {
    try {
      const saved = localStorage.getItem("versekit-theme");
      if (saved === "light" || saved === "dark") {
        document.documentElement.dataset.theme = saved;
      }
    } catch {
      // Keep the system theme if storage is unavailable.
    }
  }, []);

  function toggleTheme() {
    const root = document.documentElement;
    const theme = getComputedStyle(root).colorScheme === "dark" ? "light" : "dark";
    root.dataset.theme = theme;
    try {
      localStorage.setItem("versekit-theme", theme);
    } catch {
      // The current page can still switch themes.
    }
  }

  return (
    <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label="Switch color theme">
      <Moon size={19} className="moon" aria-hidden />
      <Sun size={20} className="sun" aria-hidden />
    </button>
  );
}
