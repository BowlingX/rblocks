import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Input } from '@/lib/components/ui/form/input/input';
import { Select } from '@/lib/components/ui/form/select/select';
import { Field } from './field';

const meta: Meta<typeof Field> = {
  component: Field,
  title: 'UI/Form/Field',
};

export default meta;

export const Simple: StoryObj<typeof Field> = {
  args: {
    label: 'Field Label',
    controlProps: {
      placeholder: 'Field Placeholder',
    },
  },
};

export const InputWithChildren: StoryObj<typeof Field> = {
  args: {
    name: 'my-name',
    label: 'Field Label',
    children: <Input placeholder="My placeholder" />,
  },
};

export const AsSelect: StoryObj<typeof Field> = {
  args: {
    name: 'my-name',
    label: 'Field Label',
    children: (
      <Select
        required
        options={[
          { value: null, label: 'Please select' },
          { label: 'hello', value: 'world' },
        ]}
        placeholder="My placeholder"
      />
    ),
  },
};
