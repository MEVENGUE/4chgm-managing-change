'use client'

import { useTheme } from '@/providers/ThemeProvider'

export type ChartColors = {
  primary: string
  secondary: string
  success: string
  warning: string
  danger: string
  info: string
  grid: string
  axis: string
  text: string
}

const DARK: ChartColors = {
  primary: '#7297ff',
  secondary: '#ae99ff',
  success: '#35c5a5',
  warning: '#eeba59',
  danger: '#fe827e',
  info: '#b2a1ff',
  grid: 'rgba(207,222,255,0.14)',
  axis: 'rgba(207,222,255,0.3)',
  text: '#a3b2cc',
}

const LIGHT: ChartColors = {
  primary: '#2455ee',
  secondary: '#7957db',
  success: '#029d81',
  warning: '#d99024',
  danger: '#f16c66',
  info: '#9b8bea',
  grid: 'rgba(30,58,98,0.13)',
  axis: 'rgba(30,58,98,0.34)',
  text: '#54647c',
}

export function useChartColors(): ChartColors {
  const { theme } = useTheme()
  return theme === 'light' ? LIGHT : DARK
}
