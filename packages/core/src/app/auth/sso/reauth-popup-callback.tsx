'use client'

import { useEffect } from 'react'

import { reportReauthPopupResult } from './reauth-popup-contract.js'

let reported = false

/** Stands in for the whole editor when the app boots inside the re-authentication popup. */
export function ReauthPopupCallback() {
  useEffect(() => {
    if (reported) return
    reported = true
    reportReauthPopupResult()
  }, [])
  return null
}
