/* eslint-disable no-console */
import * as dotenv from 'dotenv'

import { ChatBotKit } from '@chatbotkit/sdk/index.js'

dotenv.config()

/**
 * Call an external API using a secret stored in ChatBotKit - without the secret
 * ever touching your code or your environment.
 *
 * You send the request shape (method, url, headers, body); ChatBotKit injects
 * the secret server-side before forwarding it, then returns the upstream
 * response to you verbatim - inspect it like a normal `fetch` response.
 *
 * Header injection:
 *   - If you don't reference the secret anywhere, it is added automatically as
 *     `Authorization: Bearer <secret>`.
 *   - To place it yourself, use the `${SECRET_DEFAULT}` placeholder, e.g.
 *     `headers: { 'x-api-key': '${SECRET_DEFAULT}' }` (not for a platform
 *     connection, which must stay in `Authorization`).
 *
 * Only secrets with a bound destination can be proxied for now: a secret with a
 * resource URL (sent only to that origin) or a platform connection (placed
 * only in the `Authorization` header). Other secrets are refused with 403.
 *
 * Set CHATBOTKIT_SECRET_ID to, for example, a GitHub platform connection.
 */
async function main() {
  const client = new ChatBotKit({
    token: process.env.CHATBOTKIT_API_TOKEN,
  })

  const secretId = process.env.CHATBOTKIT_SECRET_ID

  if (!secretId) {
    throw new Error('Set CHATBOTKIT_SECRET_ID to the id of the secret to use.')
  }

  // the stored secret is injected as the Authorization header automatically
  const response = await client.secret.proxy(secretId, {
    method: 'GET',
    url: 'https://api.github.com/user',
  })

  // the upstream response is passed straight through - handle it as you would
  // any fetch response
  if (!response.ok) {
    console.error(`upstream responded ${response.status}`)
    console.error(await response.text())

    return
  }

  const user = await response.json()

  console.log(`authenticated as ${user.login} (${user.name ?? 'n/a'})`)

  // A write request with a body. Here the secret is placed explicitly with the
  // ${SECRET_DEFAULT} placeholder instead of relying on auto-injection - for a
  // secret with a resource URL the same placeholder works in any header (e.g.
  // 'x-api-key'); a platform connection must stay in Authorization. Note the
  // single quotes: the
  // placeholder is a literal string resolved server-side, not a JS template.
  const created = await client.secret.proxy(secretId, {
    method: 'POST',
    url: 'https://api.github.com/gists',
    headers: {
      authorization: 'Bearer ${SECRET_DEFAULT}',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      description: 'created via the ChatBotKit secret proxy',
      public: false,
      files: { 'hello.txt': { content: 'hi from the proxy' } },
    }),
  })

  console.log(`create gist -> ${created.status}`)
}

main().catch((error) => {
  console.error('Error:', error)
  process.exit(1)
})
