import { fn } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { JsonForm } from '#ui/form/json-form'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

const meta = preview.meta({
  title: 'I18n/RTL/Forms',
  component: JsonForm,
  parameters: {
    layout: 'padded',
  },
  globals: {
    direction: 'rtl',
  },
})

const profileForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'rtlProfile',
    props: field.object({
      firstName: field.string({
        label: 'الاسم الأول',
        description: 'الاسم الذي يظهر في ملفك الشخصي',
      }),
      lastName: field.string({
        label: 'اسم العائلة',
      }),
      email: field.email({
        label: 'البريد الإلكتروني',
        description: 'نرسل التنبيهات إلى هذا العنوان',
      }),
      age: field.number({
        label: 'العمر',
      }),
      country: field.enum({
        label: 'البلد',
        placeholder: 'اختر بلدًا…',
        options: [
          { value: 'sa', label: 'المملكة العربية السعودية' },
          { value: 'eg', label: 'مصر' },
          { value: 'ae', label: 'الإمارات العربية المتحدة' },
          { value: 'ma', label: 'المغرب' },
          { value: 'jo', label: 'الأردن' },
        ],
      }),
      newsletter: field.boolean({
        label: 'اشترك في النشرة الإخبارية',
        description: 'تلقي رسائل شهرية عن الميزات الجديدة',
      }),
      marketing: field.boolean({
        label: 'استلام العروض التسويقية',
      }),
      bio: field.richtext({
        label: 'نبذة عنك',
        description: 'اكتب وصفًا قصيرًا عن نفسك',
      }),
      tags: field.array(field.string(), {
        label: 'الوسوم',
        description: 'أضف وسومًا لوصف اهتماماتك',
      }),
    }),
  }),
)

/**
 * A JSON form rendered inside a `dir="rtl"` wrapper.
 *
 * Verifies that the following flip correctly:
 * - Input padding (clear-button side, adornments)
 * - Select / combobox trigger icon position
 * - Switch thumb slides toward the inline-end side
 * - Collapsible panel trigger text aligns to the inline-start
 * - Field error badge renders on the inline-end edge
 * - Array item dividers and action buttons
 */
export const ProfileForm = meta.story({
  args: {
    schema: profileForm.jsonSchema,
    uiSchema: profileForm.uiSchema,
    validator: profileForm.validator,
    formData: {
      firstName: 'سارة',
      lastName: 'المنصوري',
      email: '',
      age: 28,
      country: 'ae',
      newsletter: true,
      marketing: false,
      bio: { type: 'doc' },
      tags: ['تصميم', 'واجهات'],
    },
    onChange: fn(),
    onError: fn(),
  },
})

/**
 * Same form rendered against a deliberately strict schema to surface
 * validation errors. Useful for inspecting the RTL placement of the
 * error icon in `Field.error` (should sit on the inline-end edge).
 */
export const WithValidationErrors = meta.story({
  args: {
    schema: profileForm.jsonSchema,
    uiSchema: profileForm.uiSchema,
    validator: profileForm.validator,
    formData: {
      firstName: '',
      lastName: '',
      email: 'not-an-email',
      age: 10,
      country: undefined,
      newsletter: false,
      marketing: false,
      bio: { type: 'doc' },
      tags: [],
    },
    onChange: fn(),
    onError: fn(),
  },
})
