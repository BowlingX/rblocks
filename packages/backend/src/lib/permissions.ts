import { createAccessControl } from 'better-auth/plugins/access'
import {
  defaultStatements,
  adminAc,
  userAc,
} from 'better-auth/plugins/admin/access'

const statement = {
  ...defaultStatements,
  document: ['publish'],
} as const

export const ac = createAccessControl(statement)

export const user = ac.newRole({
  ...userAc.statements,
  document: [],
})

export const publisher = ac.newRole({
  ...userAc.statements,
  document: ['publish'],
})

export const admin = ac.newRole({
  ...adminAc.statements,
  document: ['publish'],
})

export const roles = {
  user,
  publisher,
  admin,
}
