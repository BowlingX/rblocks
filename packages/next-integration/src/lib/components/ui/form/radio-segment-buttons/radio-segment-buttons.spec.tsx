import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/lib/components/ui/theme';
import { RadioSegmentButtons } from './radio-segment-buttons';

// Cleanup after each test
afterEach(() => {
  cleanup();
});

function renderWithTheme(ui: ReactElement) {
  return render(ui, {
    wrapper: ({ children }) => <ThemeProvider>{children}</ThemeProvider>,
  });
}

const options = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
] as const;

describe('RadioSegmentButtons', () => {
  describe('Uncontrolled mode', () => {
    it('should render all options', () => {
      renderWithTheme(<RadioSegmentButtons options={options} />);

      expect(screen.getByRole('radiogroup')).toBeInTheDocument();
      expect(screen.getAllByRole('radio')).toHaveLength(3);
    });

    it('should show defaultValue as checked', () => {
      renderWithTheme(
        <RadioSegmentButtons options={options} defaultValue="medium" />,
      );

      const radios = screen.getAllByRole('radio');
      expect(radios[0]).toHaveAttribute('data-unchecked');
      expect(radios[1]).toHaveAttribute('data-checked');
      expect(radios[2]).toHaveAttribute('data-unchecked');
    });

    it('should have correct aria-checked for defaultValue', () => {
      renderWithTheme(
        <RadioSegmentButtons options={options} defaultValue="medium" />,
      );

      const radios = screen.getAllByRole('radio');
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(radios[2]).toHaveAttribute('aria-checked', 'false');
    });

    it('should update selection when clicking an option', async () => {
      const onValueChange = vi.fn();
      render(
        <RadioSegmentButtons
          options={options}
          defaultValue="small"
          onValueChange={onValueChange}
        />,
      );

      // Click on the label containing "Large" text - this is more reliable than clicking the radio span
      const largeLabel = screen.getByText('Large').closest('label');
      expect(largeLabel).toBeInTheDocument();
      await userEvent.click(largeLabel as HTMLElement);

      expect(onValueChange).toHaveBeenCalledWith('large');

      const radios = screen.getAllByRole('radio');
      await waitFor(() => {
        expect(radios[2]).toHaveAttribute('data-checked');
      });
    });
  });

  describe('Controlled mode', () => {
    it('should reflect controlled value on initial render', () => {
      renderWithTheme(<RadioSegmentButtons options={options} value="medium" />);

      const radios = screen.getAllByRole('radio');
      expect(radios[0]).toHaveAttribute('data-unchecked');
      expect(radios[1]).toHaveAttribute('data-checked');
      expect(radios[2]).toHaveAttribute('data-unchecked');
    });

    it('should have correct aria-checked for controlled value', () => {
      renderWithTheme(<RadioSegmentButtons options={options} value="medium" />);

      const radios = screen.getAllByRole('radio');
      expect(radios[0]).toHaveAttribute('aria-checked', 'false');
      expect(radios[1]).toHaveAttribute('aria-checked', 'true');
      expect(radios[2]).toHaveAttribute('aria-checked', 'false');
    });

    it('should work with controlled state updates via click', async () => {
      function ControlledWrapper() {
        const [value, setValue] = useState<'small' | 'medium' | 'large'>(
          'small',
        );
        return (
          <>
            <RadioSegmentButtons
              options={options}
              value={value}
              onValueChange={setValue}
            />
            <div data-testid="current-value">{value}</div>
          </>
        );
      }

      renderWithTheme(<ControlledWrapper />);

      expect(screen.getByTestId('current-value')).toHaveTextContent('small');

      // Click on the label containing "Medium" text
      const mediumLabel = screen.getByText('Medium').closest('label');
      expect(mediumLabel).toBeInTheDocument();
      await userEvent.click(mediumLabel as HTMLElement);

      await waitFor(() => {
        expect(screen.getByTestId('current-value')).toHaveTextContent('medium');
      });

      const radios = screen.getAllByRole('radio');
      await waitFor(() => {
        expect(radios[1]).toHaveAttribute('data-checked');
      });
    });

    it('should update when controlled value changes externally', async () => {
      function ControlledWrapper() {
        const [value, setValue] = useState<'small' | 'medium' | 'large'>(
          'small',
        );
        return (
          <>
            <RadioSegmentButtons options={options} value={value} />
            <button type="button" onClick={() => setValue('large')}>
              Set Large
            </button>
          </>
        );
      }

      renderWithTheme(<ControlledWrapper />);

      const radios = screen.getAllByRole('radio');
      expect(radios[0]).toHaveAttribute('data-checked');

      // Click the external button to change value
      await userEvent.click(screen.getByRole('button', { name: 'Set Large' }));

      await waitFor(() => {
        expect(radios[2]).toHaveAttribute('data-checked');
      });
    });
  });

  describe('Disabled state', () => {
    it('should disable all options when disabled prop is true', () => {
      renderWithTheme(<RadioSegmentButtons options={options} disabled />);

      // Base UI uses data-disabled on the radiogroup, and aria-disabled on radios
      const radiogroup = screen.getByRole('radiogroup');
      expect(radiogroup).toHaveAttribute('data-disabled');

      const radios = screen.getAllByRole('radio');
      for (const radio of radios) {
        expect(radio).toHaveAttribute('data-disabled');
      }
    });

    it('should disable individual options', () => {
      const optionsWithDisabled = [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B', disabled: true },
        { value: 'c', label: 'C' },
      ] as const;

      renderWithTheme(<RadioSegmentButtons options={optionsWithDisabled} />);

      const radios = screen.getAllByRole('radio');
      expect(radios[0]).not.toHaveAttribute('data-disabled');
      expect(radios[1]).toHaveAttribute('data-disabled');
      expect(radios[2]).not.toHaveAttribute('data-disabled');
    });
  });

  // Note: SegmentIndicator tests are in radio-segment-buttons.stories.tsx (IndicatorTest story)
  // The indicator relies on getBoundingClientRect for layout calculations which doesn't
  // work reliably in jsdom. The Storybook interaction test runs in a real browser and
  // verifies: indicator rendering, positioning, and movement on selection changes.
});
