import { memo } from 'react'

import type { ObjectFieldTemplatePropertyType } from '@rjsf/utils'

import styles from './styles.module.css'

interface PropertyFieldsProps {
  properties: ObjectFieldTemplatePropertyType[]
}

function PropertyFieldsComponent({ properties }: PropertyFieldsProps) {
  return (
    <div className={styles['fields']}>
      {properties.map((prop) => (
        <div
          key={prop.name}
          className={prop.hidden ? styles['hidden'] : styles['field']}
        >
          {prop.content}
        </div>
      ))}
    </div>
  )
}

export const PropertyFields = memo(PropertyFieldsComponent)
