import { Meta, type StoryObj } from '@storybook/nextjs-vite'
import InfiniteCanvas from './infinite-canvas'

/**
 * A select component, intended for simple values
 */
const meta: Meta<typeof InfiniteCanvas> = {
  title: 'UI/Canvas',
  component: InfiniteCanvas,
}

export default meta

type Story = StoryObj<typeof InfiniteCanvas>


/**
 * Most basic Example
 */
export const Simple: Story = {
  args: {
    children: (
      <>
        <div
          style={{
            cursor: 'pointer',
            position: 'absolute',
            top: '50px',
            left: '50px',
            backgroundColor: 'lightblue',
            padding: '20px',
            border: '1px solid blue',
            borderRadius: '5px',
          }}
        >
          Item 1 (at 50, 50)
        </div>
        <div
          style={{
            position: 'absolute',
            top: '200px',
            left: '300px',
            backgroundColor: 'lightgreen',
            padding: '15px',
            border: '1px solid green',
            borderRadius: '5px',
            width: '200px',
            height: '100px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          Item 2 (at 200, 300)
        </div>
        <div
          style={{
            position: 'absolute',
            top: '400px', // You can use any valid CSS unit for position
            left: '10%',   // Percentage relative to the canvas space (if it had one, careful here)
            // Better to use px for precise world coordinates
            backgroundColor: 'lightcoral',
            padding: '25px',
            transform: 'rotate(5deg)', // Children can also have their own transforms
          }}
        >
          Item 3 (at 400px, 10%ish)
        </div>
      </>
    )
  },
}
