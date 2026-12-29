import { Suspense } from 'react'
import ChangeWorkspace from '@/components/change/ChangeWorkspace'

export default function TransformationPage() {
  return <Suspense fallback={null}><ChangeWorkspace /></Suspense>
}
