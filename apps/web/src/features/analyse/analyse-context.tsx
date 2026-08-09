import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import type { AnalysisOutcome, DemoFixture } from '@kakisteps/domain'

export type AnalyseInput =
  | { kind: 'text'; text: string; demoLabel: string | null }
  | {
      kind: 'image'
      file: File | null
      imageDataUrl: string | null
      previewUrl: string
      fileName: string
      size: number
      caption: string
      demoLabel: string | null
    }
  | null

interface AnalyseValue {
  input: AnalyseInput
  outcome: AnalysisOutcome | null
  setText(text: string, demoLabel?: string | null): void
  setImage(input: Omit<Exclude<AnalyseInput, null | { kind: 'text' }>, 'kind'>): void
  useDemo(fixture: DemoFixture): void
  setOutcome(outcome: AnalysisOutcome): void
  clearOutcome(): void
  reset(): void
}

const AnalyseContext = createContext<AnalyseValue | null>(null)

export function AnalyseProvider({ children }: { children: ReactNode }) {
  const [input, setInput] = useState<AnalyseInput>(null)
  const [outcome, setOutcomeState] = useState<AnalysisOutcome | null>(null)
  const latestInputRef = useRef<AnalyseInput>(null)

  const releasePreview = useCallback((current: AnalyseInput) => {
    if (current?.kind === 'image' && current.file && current.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(current.previewUrl)
    }
  }, [])

  const replaceInput = useCallback(
    (next: AnalyseInput) => {
      setInput((current) => {
        releasePreview(current)
        return next
      })
      setOutcomeState(null)
    },
    [releasePreview]
  )

  const setText = useCallback(
    (text: string, demoLabel: string | null = null) =>
      replaceInput({ kind: 'text', text, demoLabel }),
    [replaceInput]
  )

  const setImage = useCallback(
    (image: Omit<Exclude<AnalyseInput, null | { kind: 'text' }>, 'kind'>) =>
      replaceInput({ kind: 'image', ...image }),
    [replaceInput]
  )

  const useDemo = useCallback(
    (fixture: DemoFixture) => {
      if (fixture.imageDataUrl) {
        setImage({
          file: null,
          imageDataUrl: fixture.imageDataUrl,
          previewUrl: fixture.imageDataUrl,
          fileName: `${fixture.id}.svg`,
          size: 0,
          caption: fixture.text ?? '',
          demoLabel: fixture.label
        })
      } else {
        setText(fixture.text ?? fixture.description, fixture.label)
      }
    },
    [setImage, setText]
  )

  const reset = useCallback(() => {
    setInput((current) => {
      releasePreview(current)
      return null
    })
    setOutcomeState(null)
  }, [releasePreview])

  useEffect(() => {
    latestInputRef.current = input
  }, [input])

  useEffect(
    () => () => {
      releasePreview(latestInputRef.current)
    },
    [releasePreview]
  )

  const value = useMemo<AnalyseValue>(
    () => ({
      input,
      outcome,
      setText,
      setImage,
      useDemo,
      setOutcome: setOutcomeState,
      clearOutcome: () => setOutcomeState(null),
      reset
    }),
    [input, outcome, setText, setImage, useDemo, reset]
  )

  return <AnalyseContext.Provider value={value}>{children}</AnalyseContext.Provider>
}

export function useAnalyse(): AnalyseValue {
  const value = useContext(AnalyseContext)
  if (!value) throw new Error('useAnalyse must be used inside AnalyseProvider')
  return value
}
