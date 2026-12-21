import { CodeBlock, Pre } from 'fumadocs-ui/components/codeblock'
import { Tab, Tabs } from 'fumadocs-ui/components/tabs'

const commands = {
  pnpm: 'pnpm create @rblocks my-site',
  npm: 'npm create @rblocks@latest my-site',
  yarn: 'yarn create @rblocks my-site',
}

const managers = Object.keys(commands)

export function CreateCommand() {
  return (
    <Tabs items={managers}>
      {Object.entries(commands).map(([manager, command]) => (
        <Tab key={manager} value={manager}>
          <CodeBlock>
            <Pre className="px-4">
              <code>{command}</code>
            </Pre>
          </CodeBlock>
        </Tab>
      ))}
    </Tabs>
  )
}
