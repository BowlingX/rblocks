'use client'

import { useEffect } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { AdminDialogContent } from '@rblocks/core/internal/app/admin/admin-dialog-content.jsx'
import { InviteUserDialog } from '@rblocks/core/internal/app/admin/users/invite-user-dialog.jsx'

import {
  administrationOperations,
  INVITED_EMAIL,
} from './administration-content'
import { EventApp } from './event-app'
import { ScenePane } from './scene-app'
import { readFramePosition, useFramePosition } from './scene-frame'
import { typedText, useTypedInput } from './use-typed-input'

const INVITING = 0.05
const TYPED_FROM = 0.1
const TYPED_TO = 0.27
const INVITED = 0.32
const AUDIT = 0.5
const CLIENTS = 0.77

function noop() {}

const noQueries: [] = []

const isInviting = (position: number) =>
  position >= INVITING && position < INVITED
const isInvited = (position: number) => position >= INVITED
const typedEmail = (position: number) =>
  typedText(INVITED_EMAIL, position, TYPED_FROM, TYPED_TO)

function shownTab(position: number) {
  if (position < AUDIT) return 'users'
  return position < CLIENTS ? 'audit' : 'clients'
}

const operations = administrationOperations(() =>
  isInvited(readFramePosition()),
)

/** Fills in and sends the invitation next to the dialog, which does not render again for each letter. */
function InvitationEdits() {
  const client = useApolloClient()
  const invited = useFramePosition(isInvited)
  useTypedInput(
    'email',
    useFramePosition(typedEmail),
    useFramePosition(isInviting),
  )
  useEffect(() => {
    void client.refetchQueries({ include: 'active' })
  }, [client, invited])
  return null
}

function AdministrationScene() {
  return (
    <ScenePane>
      <AdminDialogContent tab={useFramePosition(shownTab)} />
      <InviteUserDialog
        open={useFramePosition(isInviting)}
        onClose={noop}
        refetchQueries={noQueries}
      />
    </ScenePane>
  )
}

/** The administration of the event's site; a user is invited, then the audit log and the OAuth clients are shown up to the position the homepage asks for. */
export function SceneAdministration() {
  return (
    <EventApp operations={operations}>
      <AdministrationScene />
      <InvitationEdits />
    </EventApp>
  )
}
